import { ConfigService } from "@nestjs/config";
import { RedisService } from "../redis/redis";
import { audienceKey } from "./traffic";
import { Injectable } from "@nestjs/common";
import { z } from "zod";
import { Store } from "../auth/store";
import { scopeIds, metrics } from "../inventory/queries";
import { windowDates } from "../management/rules";
import { parse, type Owner } from "../management/scope";
const zone = "Asia/Kolkata";
const day = 86400000;
const date = (value: string) => new Date(value + "T00:00:00+05:30");
export const range = z
  .strictObject({ from: z.iso.date(), to: z.iso.date() })
  .refine(
    (v) =>
      v.from <= v.to &&
      v.to <= windowDates(zone, 0).today &&
      date(v.to).getTime() - date(v.from).getTime() < 366 * day,
  );
type Series = Record<string, Record<string, number>>;
@Injectable()
export class Reports {
  constructor(
    private db: Store,
    private redis: RedisService,
    private config: ConfigService,
  ) {}
  async website(o: Owner, input: unknown) {
    const { from, to } = parse(range, input),
      start = date(from).getTime(),
      end = date(to).getTime() + day;
    const period = async (a: number, b: number) => {
      const days = Array.from(
        { length: (b - a) / day },
        (_, i) => new Date(a + i * day),
      );
      const keys = days.map((d) =>
        audienceKey(this.config.getOrThrow<string>("DB_NAME"), o.scope, d),
      );
      const top = (eventType: string) => [
        { $match: { eventType } },
        { $group: { _id: "$section", value: { $sum: "$count" } } },
        { $sort: { value: -1 as const, _id: 1 as const } },
        { $limit: 6 },
      ];
      type Rank = { _id: string; value: number };
      const [[result], estimates] = await Promise.all([
        this.db.analytics.aggregate<{
          rows: {
            _id: { day: string; event: string; label: string; source: string };
            value: number;
          }[];
          matched: Rank[];
          detail: Rank[];
        }>([
          {
            $match: {
              ...scopeIds(o.scope),
              date: { $gte: new Date(a), $lt: new Date(b) },
            },
          },
          {
            $facet: {
              matched: top("matched"),
              detail: top("detail"),
              rows: [
                {
                  $group: {
                    _id: {
                      day: {
                        $dateToString: {
                          date: "$date",
                          timezone: zone,
                          format: "%Y-%m-%d",
                        },
                      },
                      event: "$eventType",
                      label: {
                        $cond: [
                          { $in: ["$eventType", ["visit", "device"]] },
                          "$section",
                          "",
                        ],
                      },
                      source: "$source",
                    },
                    value: { $sum: "$count" },
                  },
                },
              ],
            },
          },
        ]),
        this.redis.estimates(keys).catch(() => null),
      ]);
      const totals: Record<string, number> = {},
        pages: Record<string, number> = {},
        devices: Record<string, number> = {},
        sources: Record<string, number> = {},
        views: Record<string, number> = {};
      const add = (r: Record<string, number>, k: string, n: number) => {
        r[k] = (r[k] ?? 0) + n;
      };
      for (const { _id: k, value } of result.rows) {
        add(totals, k.event, value);
        if (k.event === "visit") {
          add(pages, k.label, value);
          add(sources, k.source, value);
          add(views, k.day, value);
        }
        if (k.event === "device") add(devices, k.label, value);
      }
      if (estimates && (estimates.at(-2) || !totals.visit)) {
        totals.sessions = estimates.pop()!;
        totals.unique = estimates.pop()!;
      }
      totals.qr = sources.qr ?? 0;
      const daily = days.map((d, i) => {
        const name = new Date(d.getTime() + 19800000)
          .toISOString()
          .slice(0, 10);
        return {
          name,
          views: views[name] ?? 0,
          visitors:
            estimates?.[i] || (views[name] ? undefined : estimates?.[i]),
        };
      });
      return {
        daily,
        totals,
        pages,
        devices,
        sources,
        matched: result.matched,
        detail: result.detail,
      };
    };
    const current = await period(start, end);
    const previous =
      start - (end - start) >=
      Date.now() - (this.config.getOrThrow<number>("ANALYTICS_DAYS") + 1) * day
        ? (await period(start - (end - start), start)).totals
        : null;
    return { ...current, previous };
  }
  async report(input: unknown, owner?: Owner, stock = true) {
    const { from, to } = parse(range, input);
    const start = date(from),
      end = new Date(date(to).getTime() + day);
    const scope = owner ? scopeIds(owner.scope) : {};
    const dates = { $gte: start, $lt: end };
    const daily: Series = {};
    const sections: Record<string, number> = {};
    const add = (date: string, key: string, n: number) => {
      const values = (daily[date] ??= {});
      values[key] = (values[key] ?? 0) + n;
    };
    const bucket = (field: string) => ({
      $dateToString: { format: "%Y-%m-%d", timezone: zone, date: "$" + field },
    });
    const traffic = await this.db.analytics.aggregate<{
      _id: { day: string; section: string; source: string; event: string };
      count: number;
    }>([
      {
        $match: {
          ...scope,
          date: dates,
          eventType: { $in: ["visit", "search"] },
        },
      },
      {
        $group: {
          _id: {
            day: bucket("date"),
            section: "$section",
            source: "$source",
            event: "$eventType",
          },
          count: { $sum: "$count" },
        },
      },
    ]);
    for (const { _id: k, count } of traffic) {
      if (k.event === "search") {
        add(k.day, "Medicine searches", count);
        continue;
      }
      add(k.day, "Website visits", count);
      if (k.source === "qr") add(k.day, "QR visits", count);
      sections[k.section] = (sections[k.section] ?? 0) + count;
    }
    const counts = async (
      name: string,
      key: string,
      field = "createdAt",
      extra: Record<string, unknown> = {},
    ) => {
      const rows = await this.db.connection
        .db!.collection(name)
        .aggregate<{ _id: string; n: number }>([
          { $match: { ...scope, ...extra, [field]: dates } },
          { $group: { _id: bucket(field), n: { $sum: 1 } } },
        ])
        .toArray();
      for (const r of rows) add(r._id, key, r.n);
    };
    await counts("website_versions", "Publications", "publishedAt");
    if (owner) {
      await counts("audit_logs", "Unpublished", "createdAt", {
        event: "WEBSITE_UNPUBLISHED",
      });
      return {
        daily,
        sections,
        ...(stock ? { inventory: await metrics(this.db, owner.scope) } : {}),
      };
    }
    await Promise.all([
      counts("pharmacies", "Pharmacy registrations"),
      counts("inventory_imports", "Imports"),
      counts("inventory_imports", "Failed imports", "createdAt", {
        status: "FAILED",
      }),
      counts("notifications", "Notifications"),
      counts("notifications", "Unread", "createdAt", { readAt: null }),
    ]);
    // Reconstruct end-of-day counts backwards from current state and committed lifecycle transitions.
    const changes = await this.db.logs.aggregate<{
      _id: string;
      delta: number;
    }>([
      {
        $match: {
          createdAt: { $gte: start },
          event: {
            $in: [
              "TENANT_CREATED",
              "ADMIN_TENANTS_ACTIVATE",
              "ADMIN_TENANTS_SUSPEND",
            ],
          },
        },
      },
      {
        $group: {
          _id: bucket("createdAt"),
          delta: {
            $sum: {
              $cond: [{ $eq: ["$event", "ADMIN_TENANTS_SUSPEND"] }, -1, 1],
            },
          },
        },
      },
    ]);
    let active = await this.db.tenants.countDocuments({ status: "ACTIVE" });
    const delta = new Map(changes.map((r) => [r._id, r.delta]));
    for (const row of changes) if (row._id > to) active -= row.delta;
    for (let t = end.getTime() - day; t >= start.getTime(); t -= day) {
      const label = new Date(t + 19800000).toISOString().slice(0, 10);
      add(label, "Active tenants", active);
      active -= delta.get(label) ?? 0;
    }
    return { daily, sections };
  }
}
