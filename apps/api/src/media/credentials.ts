import { Injectable, Logger } from "@nestjs/common";
import { InjectQueue, Processor, WorkerHost } from "@nestjs/bullmq";
import { Queue, type Job } from "bullmq";
import { createHash } from "node:crypto";
import { Store } from "../auth/store";
import {
  InputError,
  pharmacy,
  objectId,
  stale,
  type Owner,
} from "../management/scope";
import { credentialSuggestions, ScanFailure } from "../imports/extract";
import { Cloud } from "./cloud";
import { inspect, type Upload } from "./files";
export const credentialQueue = "credential-reading";
type Task = Owner & { id: string; kind: string; attempt: number };
const scope = (o: Owner, id: string, kind: string) => ({
  ...o.scope,
  userId: o.userId,
  _id: objectId(id),
  purpose: "review/" + kind,
  state: "OPEN" as const,
  expiresAt: { $gt: new Date() },
});
const digest = (bytes: Buffer) =>
  createHash("sha256").update(bytes).digest("hex");
const expired = () =>
  new InputError("file", "Review expired.", 409, "FILE_EXPIRED");
const log = new Logger("CredentialScan");
export function diagnostic(
  stage: string,
  started: number,
  errorCategory = "none",
  fieldCount = 0,
) {
  log.log({
    event: "credential_scan",
    stage,
    durationMs: Date.now() - started,
    errorCategory,
    fieldCount,
  });
}
@Injectable()
export class Credentials {
  constructor(
    private db: Store,
    @InjectQueue(credentialQueue) private jobs: Queue<Task>,
  ) {}
  async stage(o: Owner, kind: string, id: string, file: Upload) {
    const started = Date.now();
    try {
      await inspect(file, true, kind === "licences");
    } catch {
      diagnostic("decode", started, "damaged");
      throw new InputError(
        "file",
        "Choose an intact supported document.",
        400,
        "SCAN_DAMAGED",
      );
    }
    diagnostic("decode", started);
    const expiresAt = new Date(Date.now() + 15 * 60000);
    const result = await this.db.uploadIntents.updateOne(
      {
        ...o.scope,
        userId: o.userId,
        _id: id,
        state: "CHECKING",
        purpose: "read/" + kind,
      },
      {
        $set: {
          purpose: "review/" + kind,
          state: "OPEN",
          expiresAt,
          cleanAt: expiresAt,
          credentialHash: digest(file.buffer),
          scanPhase: "queued",
          scanAttempt: 1,
        },
      },
    );
    if (!result.modifiedCount) throw stale();
    await this.enqueue(o, id, kind, 1);
    return { expiresAt };
  }
  private async enqueue(o: Owner, id: string, kind: string, attempt: number) {
    const started = Date.now();
    try {
      await this.jobs.add(
        "read",
        { ...o, id, kind, attempt },
        {
          jobId: id + "-" + attempt,
          removeOnComplete: true,
          removeOnFail: true,
        },
      );
      diagnostic("queued", started);
    } catch {
      diagnostic("queued", started, "processing");
      await this.db.uploadIntents.updateOne(
        { ...scope(o, id, kind), scanAttempt: attempt, scanPhase: "queued" },
        { $set: { scanPhase: "failed", scanError: "processing" } },
      );
    }
  }
  async retry(o: Owner, kind: string, id: string) {
    const target = scope(o, id, kind);
    const row = await this.db.uploadIntents
      .findOneAndUpdate(
        {
          ...target,
          scanPhase: { $in: ["done", "failed"] },
          $or: [
            { scanAttempt: { $lt: 4 } },
            { scanAttempt: { $exists: false } },
          ],
        },
        {
          $set: { scanPhase: "queued" },
          $inc: { scanAttempt: 1 },
          $unset: { scanError: 1, scanProgress: 1, suggestions: 1 },
        },
        { returnDocument: "after" },
      )
      .lean();
    if (!row) {
      const active = await this.db.uploadIntents
        .findOne(target)
        .select("scanPhase")
        .lean();
      if (!active) throw expired();
      if (["done", "failed"].includes(active.scanPhase ?? ""))
        throw new InputError("file", "Scan limit reached.", 429);
      return { resumed: true };
    }
    await this.enqueue(o, id, kind, row.scanAttempt!);
    return { resumed: true };
  }
  async status(o: Owner, kind: string, id: string) {
    const row = await this.db.uploadIntents
      .findOne(scope(o, id, kind))
      .select("scanPhase scanProgress suggestions scanError")
      .lean();
    if (!row) throw expired();
    return {
      phase: row.scanPhase,
      error: row.scanError,
      progress: row.scanProgress,
      hits: row.suggestions ?? [],
    };
  }
}
@Processor(credentialQueue, { concurrency: 1 })
export class CredentialWorker extends WorkerHost {
  constructor(
    private db: Store,
    private cloud: Cloud,
  ) {
    super();
  }
  async process({ data: o }: Job<Task>) {
    const where = { ...scope(o, o.id, o.kind), scanAttempt: o.attempt };
    let stage = "authorization",
      started = Date.now();
    const step = async (next: string) => {
      diagnostic(stage, started);
      stage = next;
      started = Date.now();
      await update({ scanPhase: stage });
    };
    const update = async (fields: object) => {
      await this.db.uploadIntents.updateOne(where, { $set: fields });
    };
    try {
      const row = await this.db.uploadIntents.findOne(where).lean();
      if (!row) return;
      if (
        !(await this.db.users.exists({
          _id: o.userId,
          status: "ACTIVE",
          emailVerifiedAt: { $ne: null },
        })) ||
        !(await this.db.tenants.exists({
          _id: o.scope.tenantId,
          status: "ACTIVE",
        })) ||
        !(await this.db.pharmacies.exists(pharmacy(o))) ||
        !(await this.db.memberships.exists({
          tenantId: o.scope.tenantId,
          userId: o.userId,
          status: "ACTIVE",
          role: "PHARMACY_OWNER",
        }))
      )
        throw stale();
      await step("retrieving");
      const bytes = await this.cloud.get(row.key, row.bytes);
      if (digest(bytes) !== row.credentialHash) throw stale();
      await step("preparing");
      const suggestions = await credentialSuggestions(
        bytes,
        row.mime,
        o.kind === "licences",
        (n) => update({ scanProgress: n }),
        step,
      );
      diagnostic(stage, started, "none", suggestions.length);
      await update({ scanPhase: "done", suggestions });
    } catch (e) {
      const category =
        e instanceof ScanFailure
          ? e.category
          : stage === "retrieving"
            ? "retrieval"
            : stage === "preparing"
              ? "damaged"
              : "processing";
      diagnostic(stage, started, category);
      await update({ scanPhase: "failed", scanError: category });
    }
  }
}
