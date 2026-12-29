import { z } from "zod";
import type { Store } from "../auth/store";
import type { Scope } from "../management/scope";
import { balances, scopeIds, publicAvailability } from "../inventory/queries";
import { normalize, paging, medicine } from "../inventory/rules";
import { text } from "../management/profile";
import type { InventoryItem } from "../../../../packages/types/inventory";
import type { PipelineStage } from "mongoose";
export const directoryQuery = paging.extend({
  q: text(80).default(""),
  category: text(120).default(""),
  form: medicine.shape.form.optional(),
  sort: z.enum(["name", "recent", "brand-desc"]).default("name"),
});
export async function directory(
  db: Store,
  scope: Scope,
  q: z.infer<typeof directoryQuery>,
  featured = false,
) {
  const ids = scopeIds(scope);
  const page = featured ? 1 : q.page,
    limit = featured ? 3 : q.limit;
  const search = normalize(q.q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const filter = {
    ...(q.form ? { "medicine.form": q.form } : {}),
    ...(q.category ? { "medicine.category": q.category } : {}),
    ...(search
      ? {
          $or: ["name", "generic", "composition"].map((field) => ({
            ["medicine." + field]: { $regex: search, $options: "i" },
          })),
        }
      : {}),
  };
  const stages: PipelineStage[] = [
    { $match: { ...ids, visible: true, archivedAt: null } },
    {
      $lookup: {
        from: "medicine_catalog",
        localField: "medicineId",
        foreignField: "_id",
        pipeline: [
          { $match: { ...ids, archivedAt: null } },
          {
            $project: {
              _id: 0,
              name: 1,
              normalizedName: 1,
              generic: 1,
              manufacturer: 1,
              composition: 1,
              form: 1,
              category: 1,
              packaging: 1,
              content: 1,
              baseUnit: 1,
              boxSize: 1,
              stripSize: 1,
            },
          },
        ],
        as: "medicine",
      },
    },
    { $unwind: "$medicine" },
    {
      $project: {
        medicine: 1,
        visible: 1,
        threshold: 1,
        lastStockUpdatedAt: 1,
        onHand: 1,
        damaged: 1,
        quarantined: 1,
        warningDays: 1,
      },
    },
  ];
  if (featured)
    stages.push(...balances(scope), { $match: { available: { $gt: 0 } } });
  const order: Record<string, 1 | -1> =
    q.sort === "recent"
      ? { lastStockUpdatedAt: -1, _id: 1 }
      : { "medicine.normalizedName": q.sort === "brand-desc" ? -1 : 1, _id: 1 };
  const [result] = await db.inventory.aggregate<{
    items: InventoryItem[];
    count: { n: number }[];
    categories?: { _id: string }[];
    forms?: { _id: string }[];
  }>([
    ...stages,
    {
      $facet: {
        items: [
          { $match: filter },
          { $sort: order },
          { $skip: (page - 1) * limit },
          { $limit: limit },
          ...(featured ? [] : balances(scope)),
          {
            $project: {
              _id: 0,
              medicine: 1,
              status: 1,
              lastStockUpdatedAt: 1,
              visible: 1,
            },
          },
        ],
        count: [{ $match: filter }, { $count: "n" }],
        ...(featured
          ? {}
          : {
              categories: [
                { $group: { _id: "$medicine.category" } },
                { $sort: { _id: 1 } },
                { $limit: 100 },
              ],
              forms: [
                { $group: { _id: "$medicine.form" } },
                { $sort: { _id: 1 } },
                { $limit: 20 },
              ],
            }),
      },
    },
  ]);
  return {
    medicines: {
      items: result.items.map(publicAvailability).filter((x) => x !== null),
      page,
      limit,
      total: result.count[0]?.n ?? 0,
    },
    categories: (result.categories ?? []).map((c) => c._id),
    forms: (result.forms ?? []).map((f) => f._id),
  };
}
