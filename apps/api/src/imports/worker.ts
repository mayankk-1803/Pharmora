import { Processor, WorkerHost } from "@nestjs/bullmq";
import type { Job } from "bullmq";
import { createHash } from "node:crypto";
import { Cloud } from "../media/cloud";
import { Store } from "../auth/store";
import {
  audit,
  InputError,
  pharmacy,
  stale,
  type Owner,
} from "../management/scope";
import { inventoryTransaction } from "../inventory/service";
import { extract } from "./extract";
import { detect, modes } from "./mapping";
import { Planner } from "./planner";
import {
  releaseSource,
  active,
  expired,
  key,
  stage,
  queue,
  type Task,
} from "./service";
import type { Mode, Review } from "../../../../packages/types/imports";

type ValidationCounts = {
  validRows: number;
  invalidRows: number;
  skippedRows: number;
};
function evidence(row: Review["rows"][number], field?: string) {
  const value = row.values[field ?? ""] ?? "";
  return {
    sourceRow: row.sourceRow,
    invalidValue:
      field &&
      [
        "quantity",
        "expiry",
        "received",
        "stripSize",
        "boxSize",
        "mrp",
        "purchase",
        "ptr",
        "ptc",
        "strength",
      ].includes(field) &&
      /^-?[\d.,/ -]{1,12}$/.test(value)
        ? value
        : "",
  };
}
const where = (t: Task) => ({ ...key(t, t.id), revision: t.revision });
@Processor(queue, { concurrency: 1 })
export class ImportWorker extends WorkerHost {
  constructor(
    private db: Store,
    private planner: Planner,
    private cloud: Cloud,
  ) {
    super();
  }
  private async authorize(o: Owner) {
    const { tenantId } = o.scope;
    if (
      !(await this.db.users.exists({
        _id: o.userId,
        status: "ACTIVE",
        emailVerifiedAt: { $ne: null },
      })) ||
      !(await this.db.tenants.exists({ _id: tenantId, status: "ACTIVE" })) ||
      !(await this.db.pharmacies.exists(pharmacy(o))) ||
      !(await this.db.memberships.exists({
        tenantId,
        userId: o.userId,
        status: "ACTIVE",
        $or: [
          { role: "PHARMACY_OWNER" },
          {
            pharmacyId: o.scope.pharmacyId,
            role: { $in: ["STAFF", "PHARMACIST"] },
            permissions: "imports",
          },
        ],
      }))
    )
      throw new InputError("owner", "Active import authorization required.");
  }
  async process(job: Job<Task>) {
    const t = job.data;
    const row = await this.db.imports
      .findOne({ ...where(t), status: { $in: active } })
      .select("+sourceHash")
      .lean();
    if (!row) return;
    const applying = row.status === "APPLYING";
    const o = {
      scope: { tenantId: t.tenantId, pharmacyId: t.pharmacyId },
      userId: String(applying ? row.approvedBy : row.uploadedBy),
    };
    let phase = "Authorization";
    try {
      await this.authorize(o);
      phase = "Staging";
      if (!applying)
        await this.db.imports.updateOne(
          { ...where(t), status: "UPLOADED" },
          { $set: { status: "PROCESSING", progress: 5, phase } },
        );
      const data = await this.db.staging.findOne({
        ...stage(t, t.id),
        expiresAt: { $gt: new Date() },
      });
      if (!data) throw expired();
      const mode = modes.parse(row.importMode);
      if (applying) {
        if (!data.review) throw expired();
        phase = "Application";
        await this.apply(
          o,
          t,
          mode,
          JSON.parse(data.review),
          row.processedRows,
        );
      } else {
        const progress = async (
          progress: number,
          checkedRows = 0,
          totalRows?: number,
          counts?: ValidationCounts,
        ) => {
          if (
            !(
              await this.db.imports.updateOne(
                { ...where(t), status: "PROCESSING" },
                {
                  $set: {
                    progress,
                    phase,
                    checkedRows,
                    ...counts,
                    ...(totalRows !== undefined ? { totalRows } : {}),
                  },
                },
              )
            ).matchedCount
          )
            throw stale();
        };
        let review: Review;
        if (data.review) review = JSON.parse(data.review);
        else {
          let bytes = data.source ? Buffer.from(data.source) : undefined;
          if (data.intentId) {
            phase = "Private download";
            const asset = await this.db.uploadIntents
              .findOne({
                ...o.scope,
                userId: o.userId,
                purpose: "import/" + mode,
                _id: data.intentId,
                state: "WORKER",
              })
              .lean();
            if (!asset) throw expired();
            bytes = await this.cloud.get(asset.key, asset.bytes);
            if (
              createHash("sha256").update(bytes).digest("hex") !==
              row.sourceHash
            )
              throw new InputError(
                "file",
                "Stored file changed. Upload a fresh copy.",
              );
          }
          if (!bytes) throw expired();
          phase = "Extraction";
          await progress(10);
          const lines = await extract(bytes, row.fileType, progress);
          phase = "Mapping";
          await progress(55);
          review = detect(lines, !["xlsx", "csv"].includes(row.fileType));
        }
        phase = "Validation";
        await progress(55, 0, review.rows.length, {
          validRows: 0,
          invalidRows: 0,
          skippedRows: 0,
        });
        await this.validate(o, t, mode, review, progress);
      }
    } catch (e) {
      if (
        !(e instanceof InputError) &&
        job.attemptsMade + 1 < (job.opts.attempts ?? 3)
      )
        throw Error("Import processing interrupted");
      await this.finish(
        o,
        t,
        e instanceof InputError
          ? e.detail
          : phase === "Private download"
            ? "Private file retrieval failed after retries. Upload again or check Cloudinary delivery permissions."
            : "Processing stopped after retries. Check stock history and contact support with the import reference.",
        phase,
        e instanceof InputError ? e.field : undefined,
      );
    }
  }
  private async validate(
    o: Owner,
    t: Task,
    mode: Mode,
    review: Review,
    progress: (
      p: number,
      checked: number,
      total?: number,
      counts?: ValidationCounts,
    ) => Promise<void>,
  ) {
    const seen = new Map<string, number>();
    for (const [index, row] of review.rows.entries()) {
      delete row.field;
      delete row.error;
      delete row.snapshot;
      delete row.proposal;
      if (!row.skip) {
        try {
          const plan = await this.planner.plan(o, mode, row.values);
          row.snapshot = plan.snapshot;
          row.proposal = plan.proposal;
          for (const k of plan.keys) {
            const first = seen.get(k);
            if (first !== undefined) {
              for (const r of [review.rows[first], row]) {
                r.error = "Duplicate target in file. Keep one row.";
                r.field = "duplicate";
              }
            } else seen.set(k, index);
          }
        } catch (e) {
          if (!(e instanceof InputError)) throw e;
          row.error = e.detail;
          row.field = e.field;
        }
      }
      if ((index + 1) % 5 === 0) {
        const checked = review.rows.slice(0, index + 1);
        const invalidRows = checked.filter((r) => r.error).length;
        const skippedRows = checked.filter((r) => r.skip).length;
        await progress(
          55 + Math.floor(((index + 1) * 40) / review.rows.length),
          index + 1,
          review.rows.length,
          {
            invalidRows,
            skippedRows,
            validRows: checked.length - invalidRows - skippedRows,
          },
        );
      }
    }
    const errors = review.rows.flatMap((r, i) =>
      r.error
        ? [
            {
              rowNumber: i + 1,
              ...evidence(r, r.field),
              errorMessage: r.error,
              field: r.field,
              resolutionStatus: "OPEN",
            },
          ]
        : [],
    );
    const validRows = review.rows.filter((r) => !r.skip && !r.error).length;
    const filter = stage(t, t.id);
    await inventoryTransaction(this.db, async () => {
      const changed = await this.db.imports.updateOne(
        { ...where(t), status: "PROCESSING" },
        {
          $set: {
            status: "REVIEW_REQUIRED",
            phase: "Review",
            checkedRows: review.rows.length,
            skippedRows: review.rows.length - errors.length - validRows,
            totalRows: review.rows.length,
            invalidRows: errors.length,
            validRows,
            progress: 100,
          },
          $inc: { revision: 1 },
        },
      );
      if (!changed.matchedCount) throw stale();
      await releaseSource(this.db, o.scope, t.id);
      const saved = await this.db.staging.updateOne(filter, {
        $set: { review: JSON.stringify(review) },
        $unset: { source: 1, intentId: 1 },
      });
      if (!saved.matchedCount) throw expired();
      await this.db.importErrors.updateMany(filter, {
        $set: { resolutionStatus: "RESOLVED" },
      });
      if (errors.length)
        await this.db.importErrors.bulkWrite(
          errors.map((error) => ({
            updateOne: {
              filter: { ...filter, rowNumber: error.rowNumber },
              update: { $set: error },
              upsert: true,
            },
          })),
        );
    });
  }
  private async apply(
    o: Owner,
    t: Task,
    mode: Mode,
    review: Review,
    start: number,
  ) {
    for (let i = start; i < review.rows.length; i++) {
      const row = review.rows[i];
      const checkpoint = {
        ...where(t),
        status: "APPLYING" as const,
        processedRows: i,
        approvedBy: o.userId,
      };
      const advance = async (success: boolean) => {
        const changed = await this.db.imports.updateOne(checkpoint, {
          $inc: {
            processedRows: 1,
            applied: success ? 1 : 0,
            failedRows: !success && !row.skip ? 1 : 0,
            skippedRows: row.skip ? 1 : 0,
          },
          $set: { progress: Math.floor(((i + 1) * 100) / review.rows.length) },
        });
        if (!changed.matchedCount) throw stale();
      };
      try {
        await inventoryTransaction(this.db, async () => {
          await this.authorize(o);
          if (!row.skip) {
            if (row.error || !row.snapshot) throw stale();
            const plan = await this.planner.plan(o, mode, row.values);
            if (plan.snapshot !== row.snapshot)
              throw new InputError(
                "version",
                "Inventory changed after review. Row was not applied.",
              );
            await plan.run("import_" + t.id + "_" + (i + 1));
          }
          await advance(!row.skip);
        });
      } catch (e) {
        if (!(e instanceof InputError) || e.field === "owner") throw e;
        await inventoryTransaction(this.db, async () => {
          await advance(false);
          await this.db.importErrors.updateOne(
            { ...stage(t, t.id), rowNumber: i + 1 },
            {
              $set: {
                field: e.field,
                ...evidence(row, e.field),
                errorMessage: e.detail,
                resolutionStatus: "FAILED",
              },
            },
            { upsert: true },
          );
        });
      }
    }
    await this.finish(o, t);
  }
  private async finish(
    o: Owner,
    t: Task,
    failure?: string,
    phase = "Application",
    failureField?: string,
  ) {
    await inventoryTransaction(this.db, async () => {
      const filter = { ...where(t), status: { $in: active } };
      const job = await this.db.imports.findOne(filter).lean();
      if (!job) return;
      const status = !job.applied
        ? "FAILED"
        : job.applied === job.validRows
          ? "COMPLETED"
          : "PARTIALLY_COMPLETED";
      await this.db.imports.updateOne(filter, {
        $set: {
          status,
          phase,
          failureField,
          progress: failure ? job.progress : 100,
          failure:
            failure ??
            (status === "FAILED"
              ? "No rows applied. Download the error report."
              : ""),
        },
        ...(!job.applied ? { $unset: { claim: 1 } } : {}),
      });
      await releaseSource(this.db, o.scope, t.id);
      await this.db.staging.deleteOne(stage(t, t.id));
      await audit(this.db, o, "IMPORT_" + status, "import", t.id);
    });
  }
}
