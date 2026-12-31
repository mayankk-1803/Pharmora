import {
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";
import { createHash } from "node:crypto";
import { Store } from "../auth/store";
import {
  audit,
  InputError,
  objectId,
  parse,
  stale,
  type Owner,
  type Scope,
} from "../management/scope";
import { paging } from "../inventory/rules";
import { inventoryTransaction } from "../inventory/service";
import type { Upload } from "../media/files";
import { format } from "./extract";
import {
  action,
  approval,
  edit,
  fields,
  mapping,
  modes,
  remap,
} from "./mapping";
import type { Review } from "../../../../packages/types/imports";

export interface Task extends Scope {
  id: string;
  revision: number;
}
export const queue = "smart-import";
export const key = (scope: Scope, id: string) => ({
  tenantId: scope.tenantId,
  pharmacyId: scope.pharmacyId,
  _id: objectId(id),
});
export const stage = (scope: Scope, id: string) => ({
  tenantId: scope.tenantId,
  pharmacyId: scope.pharmacyId,
  importId: objectId(id),
});
export const active = ["UPLOADED", "PROCESSING", "APPLYING"] as const;
export const expired = () =>
  new InputError("file", "Staging expired. Upload a new file.");
@Injectable()
export class Imports implements OnModuleInit, OnModuleDestroy {
  constructor(
    private db: Store,
    @InjectQueue(queue) private jobs: Queue<Task>,
  ) {}
  private timer?: NodeJS.Timeout;
  onModuleInit() {
    this.timer = setInterval(
      () => void this.recover().catch(() => undefined),
      60000,
    );
    this.timer.unref();
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }
  private async recover() {
    const rows = await this.db.imports
      .find({
        status: { $in: active },
        updatedAt: { $lt: new Date(Date.now() - 120000) },
      })
      .sort({ updatedAt: 1 })
      .limit(50)
      .lean();
    for (const row of rows)
      await this.enqueue(
        { tenantId: String(row.tenantId), pharmacyId: String(row.pharmacyId) },
        String(row._id),
        row.revision,
      );
    const staleRows = await this.db.imports
      .find({
        status: { $in: ["REVIEW_REQUIRED", "APPROVED"] },
        updatedAt: { $lt: new Date(Date.now() - 86400000) },
      })
      .limit(50)
      .lean();
    for (const row of staleRows) {
      const scope = {
        tenantId: String(row.tenantId),
        pharmacyId: String(row.pharmacyId),
      };
      if (
        !(await this.db.staging.exists({
          ...stage(scope, String(row._id)),
          expiresAt: { $gt: new Date() },
        }))
      )
        await inventoryTransaction(this.db, async () => {
          const result = await this.db.imports.updateOne(
            {
              ...scope,
              _id: row._id,
              status: row.status,
              revision: row.revision,
            },
            {
              $set: {
                status: "FAILED",
                phase: "Staging",
                failure: expired().detail,
              },
              $unset: { claim: 1 },
            },
          );
          if (result.modifiedCount)
            await audit(
              this.db,
              { scope, userId: String(row.uploadedBy) },
              "IMPORT_FAILED",
              "import",
              String(row._id),
            );
        });
    }
  }
  private async enqueue(scope: Scope, id: string, revision: number) {
    await this.jobs.add(
      "run",
      { ...scope, id, revision },
      {
        jobId: id + "-" + revision,
        attempts: 3,
        backoff: { type: "exponential", delay: 3000 },
        removeOnComplete: true,
        removeOnFail: true,
      },
    );
  }
  async upload(
    o: Owner,
    mode: string,
    file: Upload,
    intentId?: string,
    repeatOf?: string,
  ): Promise<{
    id: string;
    duplicate?: string;
    mode?: string;
    canRepeat?: boolean;
  }> {
    const fileType = format(file),
      importMode = parse(modes, mode);
    const sourceHash = createHash("sha256").update(file.buffer).digest("hex");
    const latest = () =>
      this.db.imports
        .findOne({
          ...o.scope,
          $or: [
            { claim: sourceHash },
            { sourceHash, claim: { $type: "string" } },
          ],
        })
        .sort({ createdAt: -1, _id: -1 })
        .lean();
    const duplicate = (job: {
      _id: unknown;
      status: string;
      importMode: string;
    }) => ({
      id: String(job._id),
      duplicate: job.status,
      mode: job.importMode,
      canRepeat:
        job.status === "COMPLETED" &&
        job.importMode === importMode &&
        ["ADD", "RECONCILE"].includes(importMode),
    });
    const previous = await latest();
    if (previous) {
      const old = duplicate(previous);
      if (
        ["REVIEW_REQUIRED", "APPROVED", "UPLOADED", "PROCESSING"].includes(
          previous.status,
        ) &&
        !previous.applied &&
        !(await this.db.staging.exists({
          ...stage(o.scope, old.id),
          expiresAt: { $gt: new Date() },
        }))
      ) {
        // Release only a pre-application claim whose immutable staging deadline elapsed.
        await inventoryTransaction(this.db, async () => {
          const updated = await this.db.imports.updateOne(
            {
              ...key(o.scope, old.id),
              status: previous.status,
              revision: previous.revision,
              applied: 0,
            },
            {
              $set: {
                status: "FAILED",
                phase: "Staging",
                failure: expired().detail,
              },
              $unset: { claim: 1 },
            },
          );
          if (!updated.modifiedCount) throw stale();
          await audit(this.db, o, "IMPORT_FAILED", "import", old.id);
        });
        return this.upload(o, mode, file, intentId, repeatOf);
      }
      if (!repeatOf || repeatOf !== old.id || !old.canRepeat) return old;
    } else if (repeatOf)
      throw new InputError(
        "file",
        "Repeat request does not match a completed import.",
        409,
      );
    // Only one successor may be created per explicitly confirmed receipt.
    const claim = repeatOf ? sourceHash + ":" + repeatOf : sourceHash;
    try {
      const id = await inventoryTransaction(this.db, async () => {
        const job = await this.db.imports.create({
          ...o.scope,
          fileType,
          importMode,
          uploadedBy: o.userId,
          status: "UPLOADED",
          phase: "Queue",
          claim,
          sourceHash,
          repeatOf,
        });
        const id = String(job._id),
          expiresAt = new Date(Date.now() + 86400000);
        if (intentId) {
          const owned = await this.db.uploadIntents.updateOne(
            {
              ...o.scope,
              _id: intentId,
              userId: o.userId,
              purpose: "import/" + mode,
              state: "CHECKING",
            },
            { $set: { state: "WORKER", cleanAt: expiresAt } },
          );
          if (!owned.modifiedCount) throw stale();
        }
        await this.db.staging.create({
          ...stage(o.scope, id),
          ...(intentId ? { intentId } : { source: file.buffer }),
          expiresAt,
        });
        await audit(
          this.db,
          o,
          "IMPORT_UPLOADED",
          "import",
          id,
          repeatOf ? ["repeat-" + repeatOf] : undefined,
        );
        return id;
      });
      void this.enqueue(o.scope, id, 0).catch(() => undefined);
      return { id };
    } catch (e) {
      if (e instanceof Error && "code" in e && e.code === 11000) {
        const existing = await latest();
        if (existing) return duplicate(existing);
      }
      throw e;
    }
  }
  history(o: Owner, q: unknown) {
    const { page, limit } = parse(paging, q);
    return this.db.imports
      .find(o.scope)
      .select("-claim -__v")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .then((rows) =>
        rows.map((r) => ({ ...r.toObject(), id: String(r._id) })),
      );
  }
  async get(o: Owner, id: string) {
    const row = await this.db.imports
      .findOne(key(o.scope, id))
      .select("-claim -__v")
      .lean();
    if (!row) throw new NotFoundException();
    return { ...row, id };
  }
  async review(o: Owner, id: string) {
    const job = await this.get(o, id);
    if (!["REVIEW_REQUIRED", "APPROVED"].includes(job.status)) throw stale();
    const data = await this.db.staging
      .findOne({ ...stage(o.scope, id), expiresAt: { $gt: new Date() } })
      .select("review")
      .lean();
    if (!data?.review) throw expired();
    const review = JSON.parse(data.review) as Review;
    return { ...review, fields, revision: job.revision };
  }
  async change(o: Owner, id: string, input: unknown, index?: number) {
    const next = await inventoryTransaction(this.db, async () => {
      const review = await this.review(o, id);
      const dto =
        index === undefined ? parse(mapping, input) : parse(edit, input);
      if (dto.revision !== review.revision) throw stale();
      if ("mapping" in dto) remap(review, dto.mapping);
      else {
        const row = review.rows[index!];
        if (!row) throw new NotFoundException();
        row.values = dto.values;
        row.skip = dto.skip;
      }
      const text = JSON.stringify(review);
      if (Buffer.byteLength(text) > 4000000)
        throw new InputError("rows", "Split into smaller imports.");
      const changed = await this.db.imports.updateOne(
        {
          ...key(o.scope, id),
          status: "REVIEW_REQUIRED",
          revision: dto.revision,
        },
        {
          $set: {
            status: "PROCESSING",
            phase: "Queue",
            checkedRows: 0,
            invalidRows: 0,
            validRows: 0,
            skippedRows: 0,
            progress: 5,
          },
          $inc: { revision: 1 },
        },
      );
      if (!changed.matchedCount) throw stale();
      await this.db.staging.updateOne(stage(o.scope, id), {
        $set: { review: text },
      });
      await this.db.importErrors.updateMany(stage(o.scope, id), {
        $set: { resolutionStatus: "RESOLVED" },
      });
      await audit(this.db, o, "IMPORT_REVISED", "import", id);
      return dto.revision + 1;
    });
    void this.enqueue(o.scope, id, next).catch(() => undefined);
    return { id };
  }
  async transition(
    o: Owner,
    id: string,
    input: unknown,
    operation: "approve" | "apply" | "cancel",
  ) {
    const result = await inventoryTransaction(this.db, async () => {
      const job = await this.get(o, id);
      const { revision } =
        operation === "approve" ? parse(approval, input) : parse(action, input);
      if (job.revision !== revision) throw stale();
      const status =
        operation === "approve"
          ? "APPROVED"
          : operation === "apply"
            ? "APPLYING"
            : "CANCELLED";
      if (operation === "cancel") {
        if (
          !["UPLOADED", "PROCESSING", "REVIEW_REQUIRED", "APPROVED"].includes(
            job.status,
          )
        )
          throw stale();
        await releaseSource(this.db, o.scope, id);
        await this.db.staging.deleteOne(stage(o.scope, id));
      } else {
        if (
          !(await this.db.staging.exists({
            ...stage(o.scope, id),
            expiresAt: { $gt: new Date() },
          }))
        )
          throw expired();
        if (operation === "approve") {
          const dto = parse(approval, input);
          if (
            job.status !== "REVIEW_REQUIRED" ||
            job.invalidRows ||
            !job.validRows ||
            dto.reconcile !== (job.importMode === "RECONCILE")
          )
            throw new InputError(
              "approval",
              "Review all rows and confirm the correct mode.",
            );
        } else if (
          job.status !== "APPROVED" ||
          String(job.approvedBy) !== o.userId
        )
          throw new InputError(
            "approval",
            "Only the approving owner can apply this revision.",
            403,
          );
      }
      const changed = await this.db.imports.updateOne(
        { ...key(o.scope, id), revision, status: job.status },
        {
          $inc: { revision: 1 },
          $set: {
            status,
            ...(operation === "apply"
              ? { phase: "Application", skippedRows: 0 }
              : { phase: operation === "approve" ? "Approval" : "Cancelled" }),
            progress: operation === "apply" ? 0 : job.progress,
            ...(operation === "approve" ? { approvedBy: o.userId } : {}),
          },
          ...(operation === "cancel" ? { $unset: { claim: 1 } } : {}),
        },
      );
      if (!changed.matchedCount) throw stale();
      await audit(this.db, o, "IMPORT_" + status, "import", id);
      return revision + 1;
    });
    if (operation === "apply")
      void this.enqueue(o.scope, id, result).catch(() => undefined);
    return { id };
  }
  async details(o: Owner, id: string) {
    const job = await this.get(o, id);
    return {
      ...job,
      issues:
        job.invalidRows ||
        job.failedRows ||
        ["FAILED", "PARTIALLY_COMPLETED"].includes(job.status)
          ? await this.issues(o, id)
          : [],
    };
  }
  private async issues(o: Owner, id: string) {
    const rows = await this.db.importErrors
      .find(stage(o.scope, id))
      .sort({ rowNumber: 1 })
      .lean();
    const formats: Record<string, string> = {
      expiry: "YYYY-MM / YYYY-MM-DD",
      received: "YYYY-MM-DD",
      quantity: "0, 1, 2…",
      stripSize: "1–100000",
      boxSize: "1–100000",
      composition: "Paracetamol | 500 | mg",
      strength: "500 mg",
      baseUnit: "TABLET / CAPSULE / BOTTLE / …",
      unit: "Base unit / STRIP / BOX",
      sku: "Exact SKU",
      number: "Batch number",
      form: "Tablet / Capsule / Syrup / …",
      mrp: "INR 0.00",
      ptr: "INR 0.00",
      ptc: "INR 0.00",
      purchase: "INR 0.00",
    };
    return rows
      .filter((r) => r.resolutionStatus !== "RESOLVED")
      .map((r) => ({
        rowNumber: r.sourceRow ?? r.rowNumber,
        field: r.field,
        errorMessage: r.errorMessage,
        invalidValue: r.invalidValue,
        expected: formats[r.field ?? ""] ?? "See field guide",
        resolutionStatus: r.resolutionStatus,
      }));
  }
  async report(o: Owner, id: string) {
    const job = await this.get(o, id);
    const rows = await this.issues(o, id);
    const label = (key?: string) =>
      key && /^[a-zA-Z]{1,32}$/.test(key)
        ? key
            .replace(/[A-Z]/g, (c) => " " + c.toLowerCase())
            .replace(/^./, (c) => c.toUpperCase())
        : "Row";
    const escape = (v: unknown) =>
      '"' +
      String(v ?? "")
        .replace(/^[\s]*[=+@-]/, "'$&")
        .replaceAll('"', '""') +
      '"';
    return Buffer.from(
      [
        "Import,Stage,Row,Field,Value,Expected,Error or correction,Resolution,Processed,Successful,Failed,Skipped",
        ...[
          ...(job.failure || !rows.length
            ? [
                [
                  job.phase ?? job.status,
                  "",
                  "File",
                  "",
                  "",
                  job.failure
                    ? job.processedRows
                      ? "Check stock history before retrying any failed rows."
                      : "Review the file format and required columns before uploading again."
                    : ["FAILED", "PARTIALLY_COMPLETED"].includes(job.status)
                      ? "No saved reason. Check stock history and contact support with this reference."
                      : "No current errors.",
                  job.status,
                ],
              ]
            : []),
          ...rows.map((r) => [
            r.resolutionStatus === "FAILED" ? "Application" : "Validation",
            r.rowNumber,
            label(r.field ?? undefined),
            r.invalidValue,
            r.expected,
            r.field === "duplicate"
              ? "Keep one row for this record."
              : r.resolutionStatus === "FAILED"
                ? "Check the current record and stock history before retrying."
                : "Correct this value using the expected format and review the row again.",
            r.resolutionStatus,
          ]),
        ].map((parts) =>
          [
            id,
            ...parts,
            ...(job.phase === "Application" || job.processedRows
              ? [job.processedRows, job.applied, job.failedRows ?? 0]
              : [
                  job.checkedRows ?? job.totalRows,
                  job.validRows,
                  job.invalidRows,
                ]),
            job.skippedRows ?? 0,
          ]
            .map(escape)
            .join(","),
        ),
      ].join("\r\n"),
    );
  }
}

export async function releaseSource(db: Store, scope: Scope, id: string) {
  const source = await db.staging
    .findOne(stage(scope, id))
    .select("intentId")
    .lean();
  if (source?.intentId)
    await db.uploadIntents.updateOne(
      {
        tenantId: scope.tenantId,
        pharmacyId: scope.pharmacyId,
        _id: source.intentId,
        state: "WORKER",
      },
      { $set: { state: "CLEANUP", cleanAt: new Date() } },
    );
}
