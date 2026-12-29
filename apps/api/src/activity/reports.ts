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
  constructor(private db: Store) {}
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
