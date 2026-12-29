import { Injectable } from "@nestjs/common";
import { Store } from "../auth/store";
import { range } from "../activity/reports";
import { parse, type Owner } from "../management/scope";
import { scopeIds, balances } from "../inventory/queries";
import { windowDates } from "../management/rules";
type Count = { name: string; value: number };
@Injectable()
export class Insights {
  constructor(private db: Store) {}
  async overview(o: Owner) {
    const scope = scopeIds(o.scope);
    const [snapshot, archived] = await Promise.all([
      this.db.inventory.aggregate<{
        categories: Count[];
        low: { name: string; available: number; threshold: number }[];
        expiry: { name: string; expired: number; soon: number }[];
      }>([
        { $match: { ...scope, archivedAt: null } },
        ...balances(o.scope),
        {
          $lookup: {
            from: "medicine_catalog",
            localField: "medicineId",
            foreignField: "_id",
            pipeline: [
              { $match: scope },
              { $project: { category: 1, name: 1 } },
            ],
            as: "item",
          },
        },
        { $unwind: "$item" },
        {
          $facet: {
            categories: [
              { $group: { _id: "$item.category", value: { $sum: 1 } } },
              { $sort: { value: -1, _id: 1 } },
              { $limit: 12 },
              {
                $project: {
                  _id: 0,
                  name: { $ifNull: ["$_id", "Other"] },
                  value: 1,
                },
              },
            ],
            low: [
              { $match: { status: "LOW_STOCK" } },
              { $sort: { available: 1, _id: 1 } },
              { $limit: 8 },
              {
                $project: {
                  _id: 0,
                  name: "$item.name",
                  available: 1,
                  threshold: 1,
                },
              },
            ],
            expiry: [
              {
                $group: {
                  _id: "$warningDays",
                  expired: { $sum: "$expired" },
                  soon: { $sum: "$soon" },
                },
              },
              { $sort: { _id: 1 } },
              {
                $project: {
                  _id: 0,
                  name: {
                    $concat: [{ $toString: { $ifNull: ["$_id", 90] } }, "d"],
                  },
                  expired: 1,
                  soon: 1,
                },
              },
            ],
          },
        },
      ]),
      this.db.inventory.countDocuments({
        ...o.scope,
        archivedAt: { $ne: null },
      }),
    ]);
    return { ...snapshot[0], archived };
  }
  async series(o: Owner, input: unknown) {
    const { from, to } = parse(range, input);
    const start = Date.parse(from + "T00:00:00+05:30"),
      end = Date.parse(to + "T00:00:00+05:30") + 86400000;
    const dates = { $gte: new Date(start), $lt: new Date(end) },
      scope = scopeIds(o.scope);
    const day = (field: string) => ({
      $dateToString: {
        format: "%Y-%m-%d",
        date: field,
        timezone: "Asia/Kolkata",
      },
    });
    const [traffic, moves, searches] = await Promise.all([
      this.db.analytics.aggregate<{ _id: string; visits: number; qr: number }>([
        { $match: { ...scope, date: dates, eventType: "visit" } },
        {
          $group: {
            _id: day("$date"),
            visits: { $sum: "$count" },
            qr: { $sum: { $cond: [{ $eq: ["$source", "qr"] }, "$count", 0] } },
          },
        },
      ]),
      this.db.movements.aggregate<{
        _id: string;
        added: number;
        deducted: number;
      }>([
        { $match: { ...scope, createdAt: dates } },
        { $set: { delta: { $subtract: ["$resulting", "$previous"] } } },
        {
          $group: {
            _id: day("$createdAt"),
            added: { $sum: { $max: ["$delta", 0] } },
            deducted: { $sum: { $max: [{ $multiply: ["$delta", -1] }, 0] } },
          },
        },
      ]),
      this.db.analytics.aggregate<Count>([
        { $match: { ...scope, date: dates, eventType: "matched" } },
        { $group: { _id: "$section", value: { $sum: "$count" } } },
        { $sort: { value: -1, _id: 1 } },
        { $limit: 8 },
        { $project: { _id: 0, name: "$_id", value: 1 } },
      ]),
    ]);
    const byDay = new Map(traffic.map((r) => [r._id, r])),
      ledger = new Map(moves.map((r) => [r._id, r]));
    const daily = Array.from({ length: (end - start) / 86400000 }, (_, i) => {
      const name = windowDates(
          "Asia/Kolkata",
          0,
          new Date(start + i * 86400000),
        ).today,
        t = byDay.get(name),
        m = ledger.get(name);
      return {
        name,
        visits: t?.visits ?? 0,
        qr: t?.qr ?? 0,
        added: m?.added ?? 0,
        deducted: m?.deducted ?? 0,
      };
    });
    return {
      daily,
      searches,
      visits: traffic.reduce((n, row) => n + row.visits, 0),
    };
  }
}
