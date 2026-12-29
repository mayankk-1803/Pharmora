import { InjectQueue, Processor, WorkerHost } from "@nestjs/bullmq";
import { ConfigService } from "@nestjs/config";
import { Queue, type Job } from "bullmq";
import { Store } from "../auth/store";
import { ComplianceService } from "../compliance/service";
import { metrics } from "../inventory/queries";
import { windowDates } from "../management/rules";
import type { Scope } from "../management/scope";
import { owners, type Topic, type Severity } from "./events";
export const queue = "owner-reminders";
const options = {
  attempts: 4,
  backoff: { type: "exponential", delay: 15000 },
  removeOnComplete: 48,
  removeOnFail: { age: 604800, count: 100 },
};
type Alert = {
  type: Topic;
  severity: Severity;
  messageKey: string;
  count: number;
  day?: string;
};
@Processor(queue, { concurrency: 2 })
export class Reminders extends WorkerHost {
  constructor(
    @InjectQueue(queue) private jobs: Queue<Scope | null>,
    private db: Store,
    private config: ConfigService,
    private compliance: ComplianceService,
  ) {
    super();
  }
  async onApplicationBootstrap() {
    if (this.config.get("NODE_ENV") === "test") return;
    await this.jobs.upsertJobScheduler(
      "hourly-india",
      { pattern: "0 5 * * * *", tz: "Asia/Kolkata" },
      { name: "dispatch", data: null, opts: options },
    );
  }
  async process(job: Job<Scope | null>) {
    if (job.name === "dispatch") {
      const bucket = Math.floor(job.timestamp / 3600000);
      for await (const p of this.db.pharmacies
        .find({ status: "ACTIVE" })
        .select("tenantId")
        .lean()
        .cursor()) {
        await this.jobs.add(
          "check",
          { tenantId: String(p.tenantId), pharmacyId: String(p._id) },
          {
            ...options,
            jobId: "check-" + String(p._id) + "-" + bucket,
            removeOnComplete: { age: 7200, count: 10000 },
          },
        );
      }
      return;
    }
    const scope = job.data;
    if (
      !scope ||
      !(await this.db.tenants.exists({
        _id: scope.tenantId,
        status: "ACTIVE",
      })) ||
      !(await this.db.pharmacies.exists({
        _id: scope.pharmacyId,
        tenantId: scope.tenantId,
        status: "ACTIVE",
      }))
    )
      return;
    const users = await owners(this.db, scope);
    if (!users.length) return;
    const now = new Date(),
      window = windowDates(
        "Asia/Kolkata",
        this.config.getOrThrow<number>("REMINDER_DAYS"),
        now,
      );
    const staleDay = windowDates(
      "Asia/Kolkata",
      -this.config.getOrThrow<number>("STALE_DAYS"),
      now,
    ).until;
    const expiry = {
      ...scope,
      archivedAt: null,
      due: { $gt: "", $lte: window.until },
    };
    const [licences, staff, stock, late] = await Promise.all([
      this.db.licences
        .find({ ...expiry, status: { $nin: ["CANCELLED", "SURRENDERED"] } })
        .select("due")
        .lean(),
      this.db.pharmacists
        .find({ ...expiry, status: "ACTIVE" })
        .select("due")
        .lean(),
      metrics(this.db, scope),
      this.db.inventory.countDocuments({
        ...scope,
        archivedAt: null,
        $expr: {
          $lt: [
            { $ifNull: ["$lastStockUpdatedAt", "$createdAt"] },
            new Date(staleDay + "T23:59:59.999+05:30"),
          ],
        },
      }),
    ]);
    const alerts = new Map<string, Alert>();
    for (const [type, rows] of [
      ["licences", licences],
      ["pharmacists", staff],
    ] as const) {
      for (const r of rows) {
        if (!r.due) continue;
        const passed = r.due < window.today;
        alerts.set(
          type + "-" + String(r._id) + "-" + r.due + "-" + String(passed),
          {
            type,
            severity: passed ? "critical" : "warning",
            messageKey: type + (passed ? "Past" : "Due"),
            count: 1,
            day: r.due,
          },
        );
      }
    }
    for (const [key, count, severity] of [
      ["low", stock.low, "warning"],
      ["out", stock.out, "critical"],
      ["expiring", stock.soon, "warning"],
      ["expired", stock.expired, "critical"],
      ["overdue", late, "warning"],
    ] as const) {
      if (count)
        alerts.set(key, {
          type: "inventory",
          severity,
          messageKey: key,
          count,
        });
    }
    for (const owner of users)
      await this.reconcile(
        owner,
        alerts,
        ["inventory", "licences", "pharmacists"],
        now,
      );
    const summary = await this.compliance.summary(users[0]);
    const readiness = new Map<string, Alert>();
    if (summary.outstanding || summary.unassessed)
      readiness.set("readiness", {
        type: "compliance",
        severity: summary.critical ? "critical" : "warning",
        messageKey: "readiness",
        count: summary.outstanding || summary.unassessed,
      });
    for (const owner of users)
      await this.reconcile(owner, readiness, ["compliance"], now);
  }
  private async reconcile(
    owner: Awaited<ReturnType<typeof owners>>[number],
    alerts: Map<string, Alert>,
    groups: Topic[],
    now: Date,
  ) {
    const filter = { ...owner.scope, userId: owner.userId };
    const old = await this.db.notifications
      .find({ ...filter, type: { $in: groups }, resolvedAt: null })
      .select("deduplicationKey severity safeMetadata")
      .lean();
    const prior = new Map(old.map((r) => [r.deduplicationKey, r]));
    for (const [key, a] of alerts) {
      if (
        owner.muted.includes(a.type) ||
        (a.type === "inventory" &&
          owner.muted.includes(key === "low" || key === "out" ? key : "expiry"))
      )
        continue;
      const existing = prior.get(key);
      const safeMetadata = { count: a.count, day: a.day };
      const expiresAt = new Date(now.getTime() + this.db.noticeDays * 86400000);
      if (existing) {
        prior.delete(key);
        const increased =
          a.count > (existing.safeMetadata?.count ?? 0) ||
          (a.severity === "critical" && existing.severity !== "critical");
        await this.db.notifications.updateOne(
          { ...filter, _id: existing._id, resolvedAt: null },
          {
            $set: {
              safeMetadata,
              severity: a.severity,
              expiresAt,
              ...(increased ? { readAt: null } : {}),
            },
          },
        );
      } else {
        await this.db.notifications.updateOne(
          { ...filter, deduplicationKey: key },
          {
            $setOnInsert: {
              type: a.type,
              severity: a.severity,
              messageKey: a.messageKey,
              safeMetadata,
              expiresAt,
            },
          },
          { upsert: true },
        );
      }
    }
    for (const r of prior.values())
      await this.db.notifications.updateOne(
        { ...filter, _id: r._id, resolvedAt: null },
        {
          $set: {
            resolvedAt: now,
            readAt: now,
            deduplicationKey: "closed-" + String(r._id),
          },
        },
      );
  }
}
