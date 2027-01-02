import { Types, type PipelineStage } from "mongoose";
import { NotFoundException } from "@nestjs/common";
import { windowDates } from "../management/rules";
import { parse, objectId, type Scope } from "../management/scope";
import type { Store } from "../auth/store";
import type {
  InventoryItem,
  StockSummary,
  StockPage,
  Medicine,
} from "../../../../packages/types/inventory";
import { files } from "../media/service";
import { list, normalize } from "./rules";
const oid = (id: string) => new Types.ObjectId(objectId(id));
export const scopeIds = (s: Scope) => ({
  tenantId: oid(s.tenantId),
  pharmacyId: oid(s.pharmacyId),
});
const projection = (keys: string) =>
  Object.fromEntries(keys.split(" ").map((k) => [k, 1]));
const base = "createdAt updatedAt version";
const price = "onHand available damaged quarantined purchase mrp ptr ptc";
export const batchFields =
  base + " " + price + " number manufactured received expiry supplier end";
export const movementFields =
  "inventoryId medicineId actorId batchId batchNumber type quantity entered unit factor baseUnit stripSize boxSize medicineName previousDamaged previousQuarantined batchDamagedBefore batchDamagedAfter batchQuarantinedBefore batchQuarantinedAfter previous resulting damaged quarantined batchBefore batchAfter reason idempotencyKey createdAt";
const safeId = { _id: 0, id: { $toString: "$_id" } };
const medicineFields = {
  ...safeId,
  ...projection(
    base +
      " archivedAt name brand generic composition manufacturer marketer category form packaging baseUnit stripSize boxSize content barcode productId sku classification description",
  ),
  linked: { $ifNull: ["$linked", false] },
};
const inventoryFields = {
  ...safeId,
  ...projection(
    base +
      " " +
      price +
      " medicine archivedAt availabilityOnly confirmedAt listedAvailable visible threshold tracked location hospital warningDays lastStockUpdatedAt status soon expired fefo",
  ),
};
const tally = (cond: object) => ({ $sum: { $cond: [cond, 1, 0] } });
const eq = (status: string) => tally({ $eq: ["$status", status] });
export function balances(
  scope: Scope,
  now = new Date(),
): PipelineStage.FacetPipelineStage[] {
  const dates = (days: number) => windowDates("Asia/Kolkata", days, now);
  const { today } = dates(30);
  // Only subtract the unheld portion of expired batches. Holds are already deducted from the parent.
  const expired = { $lt: ["$end", today] };
  const free = {
    $subtract: ["$onHand", { $add: ["$damaged", "$quarantined"] }],
  };
  return [
    {
      $lookup: {
        from: "inventory_batches",
        localField: "_id",
        foreignField: "inventoryId",
        let: {
          until: {
            $switch: {
              branches: [30, 60].map((n) => ({
                case: { $eq: ["$warningDays", n] },
                then: dates(n).until,
              })),
              default: dates(90).until,
            },
          },
        },
        pipeline: [
          { $match: { ...scopeIds(scope), onHand: { $gt: 0 } } },
          {
            $group: {
              _id: null,
              expired: tally(expired),
              soon: tally({
                $and: [
                  { $gte: ["$end", today] },
                  { $lte: ["$end", "$$until"] },
                ],
              }),
              excluded: { $sum: { $cond: [expired, free, 0] } },
              fefo: {
                $min: {
                  $cond: [
                    { $and: [{ $gte: ["$end", today] }, { $gt: [free, 0] }] },
                    { end: "$end", number: "$number" },
                    null,
                  ],
                },
              },
            },
          },
        ],
        as: "totals",
      },
    },
    { $set: { totals: { $first: "$totals" } } },
    {
      $set: {
        fefo: "$totals.fefo.number",
        soon: { $ifNull: ["$totals.soon", 0] },
        expired: { $ifNull: ["$totals.expired", 0] },
        available: { $subtract: [free, { $ifNull: ["$totals.excluded", 0] }] },
      },
    },
    {
      $set: {
        status: {
          $switch: {
            branches: [
              { case: "$archivedAt", then: "UNAVAILABLE" },
              {
                case: {
                  $and: [
                    "$availabilityOnly",
                    { $eq: ["$tracked", false] },
                    { $eq: ["$onHand", 0] },
                  ],
                },
                then: {
                  $cond: [
                    {
                      $gte: [
                        { $ifNull: ["$confirmedAt", new Date(0)] },
                        new Date(now.getTime() - 7 * 86400000),
                      ],
                    },
                    {
                      $cond: [
                        "$listedAvailable",
                        "REPORTED_AVAILABLE",
                        "REPORTED_UNAVAILABLE",
                      ],
                    },
                    "NOT_RECENTLY_CONFIRMED",
                  ],
                },
              },
              { case: { $eq: ["$available", 0] }, then: "OUT_OF_STOCK" },
              {
                case: { $lte: ["$available", "$threshold"] },
                then: "LOW_STOCK",
              },
            ],
            default: "IN_STOCK",
          },
        },
      },
    },
  ];
}
export async function metrics(db: Store, scope: Scope): Promise<StockSummary> {
  // Keep the last edit visible even after the final active record is archived.
  const [row] = await db.inventory.aggregate<
    Omit<StockSummary, "available" | "lastUpdate">
  >([
    { $match: { ...scopeIds(scope), archivedAt: null } },
    ...balances(scope),
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
        reportedUnavailable: eq("REPORTED_UNAVAILABLE"),
        reportedAvailable: eq("REPORTED_AVAILABLE"),
        staleListings: eq("NOT_RECENTLY_CONFIRMED"),
        inStock: eq("IN_STOCK"),
        low: eq("LOW_STOCK"),
        out: eq("OUT_OF_STOCK"),
        soon: { $sum: "$soon" },
        expired: { $sum: "$expired" },
      },
    },
    { $project: { _id: 0 } },
  ]);
  const latest = await db.inventory
    .findOne(scope)
    .sort({ updatedAt: -1 })
    .select("updatedAt")
    .lean();
  return {
    available: true,
    ...(row ?? { count: 0, inStock: 0, low: 0, out: 0, soon: 0, expired: 0 }),
    lastUpdate: latest?.updatedAt.toISOString() ?? null,
  };
}
export async function browse(
  db: Store,
  scope: Scope,
  catalogue: boolean,
  input: unknown,
  id?: string,
) {
  const {
    q,
    form,
    filter,
    archived,
    page,
    limit,
    sort,
    category,
    warningDays,
  } = parse(list, input);
  const match = {
    ...scopeIds(scope),
    ...(!catalogue && warningDays ? { warningDays } : {}),
    ...(id
      ? { _id: oid(id) }
      : { archivedAt: archived === "true" ? { $ne: null } : null }),
  };
  const find = {
    ...scopeIds(scope),
    ...(form ? { form } : {}),
    ...(category ? { category } : {}),
    ...(q
      ? {
          search: {
            $regex: normalize(q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
          },
        }
      : {}),
  };
  const stages: PipelineStage[] = catalogue
    ? [{ $match: { ...match, ...find } }]
    : [
        { $match: match },
        {
          $lookup: {
            from: "medicine_catalog",
            localField: "medicineId",
            foreignField: "_id",
            pipeline: [
              { $match: find },
              { $project: { ...medicineFields, normalizedName: 1 } },
            ],
            as: "medicine",
          },
        },
        { $unwind: "$medicine" },
        { $set: { normalizedName: "$medicine.normalizedName" } },
        { $unset: "medicine.normalizedName" },
        ...balances(scope),
      ];
  if (filter && !catalogue)
    stages.push({
      $match:
        filter === "hidden"
          ? { visible: { $ne: true } }
          : filter.includes("_")
            ? { status: filter }
            : {
                [filter]: ["tracked", "visible"].includes(filter)
                  ? true
                  : { $gt: 0 },
              },
    });
  const order =
    sort === "recent"
      ? "updatedAt"
      : sort === "available" && !catalogue
        ? "available"
        : "normalizedName";
  stages.push({
    $facet: {
      items: [
        { $sort: { [order]: sort === "recent" ? -1 : 1, _id: 1 } },
        { $skip: (page - 1) * limit },
        { $limit: limit },
        { $project: catalogue ? medicineFields : inventoryFields },
      ],
      count: [{ $count: "n" }],
    },
  });
  type Result = { items: (InventoryItem | Medicine)[]; count: { n: number }[] };
  const [result] = await (catalogue
    ? db.medicines.aggregate<Result>(stages)
    : db.inventory.aggregate<Result>(stages));
  const { items, count } = result;
  if (id && !items.length) throw new NotFoundException();
  const meds = items.map((r) => ("medicine" in r ? r.medicine : r));
  if (catalogue && meds.length) {
    const links = await db.inventory
      .find({
        ...scope,
        medicineId: { $in: meds.map((m) => m.id) },
        archivedAt: null,
      })
      .select("medicineId")
      .lean();
    const byMedicine = new Map(
      links.map((link) => [String(link.medicineId), String(link._id)]),
    );
    for (const m of meds) m.activeInventoryId = byMedicine.get(m.id);
  }
  if (id && catalogue) {
    const photos = await files(
      db,
      scope,
      "medicines",
      meds.map((m) => m.id),
    );
    for (const m of meds) m.files = photos.get(m.id) ?? [];
  }
  return { items, total: count[0]?.n ?? 0, page, limit } satisfies StockPage<
    Medicine | InventoryItem
  >;
}
export function publicAvailability(item: InventoryItem) {
  if (!item.visible || item.archivedAt || item.medicine.archivedAt) return null;
  const { name, generic, form, manufacturer } = item.medicine;
  return {
    name,
    generic,
    form,
    manufacturer,
    composition: item.medicine.composition,
    category: item.medicine.category,
    packaging: item.medicine.packaging,
    content: item.medicine.content,
    baseUnit: item.medicine.baseUnit,
    stripSize: item.medicine.stripSize,
    boxSize: item.medicine.boxSize,
    status: item.status,
    lastUpdate:
      (item.availabilityOnly ? item.confirmedAt : item.lastStockUpdatedAt) ??
      null,
  };
}
