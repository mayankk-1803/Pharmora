import { randomUUID } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { RedisService } from "../redis/redis";
import { Store } from "../auth/store";
import { windowDates } from "../management/rules";
import type { Scope } from "../management/scope";
import type { SitePage } from "../../../../packages/types/website";
import { z } from "zod";
export const observation = z.discriminatedUnion("event", [
  z.strictObject({
    ticket: z.uuid(),
    event: z.literal("view"),
    device: z.enum(["mobile", "desktop", "tablet"]).optional(),
    referral: z.boolean().optional(),
  }),
  z.strictObject({
    ticket: z.uuid(),
    event: z.literal("audience"),
    visitor: z.uuid(),
    session: z.uuid(),
  }),
  z.strictObject({
    ticket: z.uuid(),
    event: z.literal("detail"),
    index: z.int().min(0).max(99),
  }),
  z.strictObject({
    ticket: z.uuid(),
    event: z.enum(["call", "whatsapp", "directions", "share"]),
  }),
]);
export function audienceKey(db: string, scope: Scope, date: Date) {
  return [
    "pharmora",
    db,
    "audience",
    scope.tenantId,
    scope.pharmacyId,
    date.toISOString(),
  ].join(":");
}
interface Grant extends Scope {
  section: SitePage;
  version: string;
  slug: string;
  search: boolean;
  qr: boolean;
  items?: string[];
  matched?: string;
}
@Injectable()
export class Traffic {
  constructor(
    private db: Store,
    private redis: RedisService,
    private config: ConfigService,
  ) {}
  private prefix() {
    return "pharmora:" + this.config.getOrThrow<string>("DB_NAME") + ":view:";
  }
  async issueAudience(data: Scope & { slug: string; version: string }) {
    const ticket = randomUUID();
    try {
      await this.redis.issueView(
        this.prefix() + "aud:" + ticket,
        JSON.stringify(data),
      );
      return ticket;
    } catch {
      return undefined;
    }
  }
  async issue(data: Grant) {
    const ticket = randomUUID();
    try {
      await this.redis.issueView(this.prefix() + ticket, JSON.stringify(data));
      return ticket;
    } catch {
      return undefined;
    }
  }
  async count(input: z.infer<typeof observation>) {
    const raw = await this.redis.claimView(
      this.prefix() + (input.event === "audience" ? "aud:" : "") + input.ticket,
      input.event === "detail" ? "detail" + input.index : input.event,
    );
    if (typeof raw !== "string") return;
    const {
      tenantId,
      pharmacyId,
      section,
      slug,
      version,
      search,
      qr,
      items,
      matched,
    }: Grant = JSON.parse(raw);
    const scope = { tenantId, pharmacyId };
    if (!(await this.redis.limit(this.prefix() + "site:" + pharmacyId, 300)))
      return;
    const [tenant, pharmacy, site] = await Promise.all([
      this.db.tenants.exists({ _id: tenantId, status: "ACTIVE" }),
      this.db.pharmacies.exists({
        _id: pharmacyId,
        tenantId,
        status: "ACTIVE",
        slug,
      }),
      this.db.websites.exists({
        ...scope,
        status: "PUBLISHED",
        currentVersionId: version,
        publishedAt: { $lte: new Date() },
      }),
    ]);
    if (
      !tenant ||
      !pharmacy ||
      !site ||
      !(await this.db.versions.exists({
        ...scope,
        websiteId: site._id,
        _id: version,
      }))
    )
      return;
    const date = new Date(
      windowDates("Asia/Kolkata", 0).today + "T00:00:00+05:30",
    );
    const expiresAt = new Date(
      date.getTime() +
        86400000 * (1 + this.config.getOrThrow<number>("ANALYTICS_DAYS")),
    );
    if (input.event === "audience") {
      await this.redis.audience(
        audienceKey(this.config.getOrThrow<string>("DB_NAME"), scope, date),
        input.visitor,
        input.session,
        Math.ceil((expiresAt.getTime() - Date.now()) / 1000),
      );
      return;
    }
    const events: [
      (
        | "visit"
        | "device"
        | "search"
        | "matched"
        | "detail"
        | "share"
        | "whatsapp"
        | "call"
        | "directions"
      ),
      string,
    ][] = [];
    if (input.event === "view") {
      events.push(["visit", section]);
      if (input.device) events.push(["device", input.device]);
      if (search) events.push(["search", section]);
      if (search && matched) events.push(["matched", matched]);
    } else if (input.event === "detail") {
      const name = items?.[input.index];
      if (name) events.push(["detail", name]);
    } else events.push([input.event, section]);
    for (const [eventType, label] of events) {
      const key = {
        ...scope,
        date,
        eventType,
        section: label,
        source:
          eventType === "visit" && qr && section === "home"
            ? "qr"
            : eventType === "visit" && input.event === "view" && input.referral
              ? "referral"
              : "direct",
      } as const;
      try {
        await this.db.analytics.updateOne(
          key,
          { $inc: { count: 1 }, $setOnInsert: { expiresAt } },
          { upsert: true },
        );
      } catch (e) {
        if (!(e instanceof Error && "code" in e && e.code === 11000)) throw e;
        await this.db.analytics.updateOne(key, { $inc: { count: 1 } });
      }
    }
  }
}
