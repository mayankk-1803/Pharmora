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
function visibleMedicines(scope: Scope) {
  const ids = scopeIds(scope);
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
        medicineId: 1,
        medicine: 1,
        visible: 1,
        threshold: 1,
        lastStockUpdatedAt: 1,
        onHand: 1,
        damaged: 1,
        quarantined: 1,
        warningDays: 1,
        tracked: 1,
        availabilityOnly: 1,
        confirmedAt: 1,
        listedAvailable: 1,
      },
    },
  ];
  return stages;
}
export async function listedPhotos(db: Store, scope: Scope) {
  const [result] = await db.inventory.aggregate<{ n: number }>([
    ...visibleMedicines(scope),
    {
      $lookup: {
        from: "media_assets",
        localField: "medicineId",
        foreignField: "owner",
        pipeline: [
          {
            $match: {
              ...scopeIds(scope),
              kind: "medicines",
              slot: "photo",
              phase: "ATTACHED",
              publicThumbnail: { $type: "string" },
            },
          },
          { $project: { _id: 1 } },
          { $limit: 1 },
        ],
        as: "image",
      },
    },
    { $match: { "image.0": { $exists: true } } },
    { $count: "n" },
  ]);
  return result?.n ?? 0;
}
export async function medicineCount(db: Store, scope: Scope) {
  const [row] = await db.inventory.aggregate<{ total: number }>([
    ...visibleMedicines(scope),
    { $count: "total" },
  ]);
  return row?.total ?? 0;
}
export async function directory(
  db: Store,
  scope: Scope,
  q: z.infer<typeof directoryQuery>,
  featured = false,
) {
  const ids = scopeIds(scope);
  const page = featured ? 1 : q.page,
    limit = featured ? 8 : q.limit;
  const search = normalize(q.q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const filter = {
    ...(q.form ? { "medicine.form": q.form } : {}),
    ...(q.category ? { "medicine.category": q.category } : {}),
    ...(search
      ? {
          $or: ["name", "generic", "composition", "manufacturer"].map(
            (field) => ({
              ["medicine." + field]: { $regex: search, $options: "i" },
            }),
          ),
        }
      : {}),
  };
  const stages = visibleMedicines(scope);
  const order: Record<string, 1 | -1> =
    q.sort === "recent"
      ? { lastStockUpdatedAt: -1, _id: 1 }
      : { "medicine.normalizedName": q.sort === "brand-desc" ? -1 : 1, _id: 1 };
  const [result] = await db.inventory.aggregate<{
    items: (InventoryItem & { medicineId: string })[];
    cover?: { src: string }[];
    count: { n: number }[];
    categories?: { _id: string }[];
    forms?: { _id: string }[];
  }>([
    ...stages,
    {
      $facet: {
        items: [
          { $match: filter },
          ...(featured
            ? [...balances(scope), { $match: { available: { $gt: 0 } } }]
            : []),
          { $sort: order },
          { $skip: (page - 1) * limit },
          { $limit: limit },
          ...(featured ? [] : balances(scope)),
          {
            $project: {
              _id: 0,
              medicineId: 1,
              medicine: 1,
              status: 1,
              availabilityOnly: 1,
              confirmedAt: 1,
              lastStockUpdatedAt: 1,
              visible: 1,
            },
          },
        ],
        count: [{ $match: filter }, { $count: "n" }],
        ...(featured
          ? {
              cover: [
                {
                  $lookup: {
                    from: "media_assets",
                    localField: "medicineId",
                    foreignField: "owner",
                    pipeline: [
                      {
                        $match: {
                          ...ids,
                          kind: "medicines",
                          slot: "photo",
                          phase: "ATTACHED",
                          publicThumbnail: { $type: "string" },
                        },
                      },
                      {
                        $project: {
                          _id: 0,
                          src: {
                            $ifNull: ["$publicSmall", "$publicThumbnail"],
                          },
                        },
                      },
                    ],
                    as: "image",
                  },
                },
                { $unwind: "$image" },
                { $limit: 1 },
                { $project: { _id: 0, src: "$image.src" } },
              ],
            }
          : {}),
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
  const photos = await db.assets
    .find({
      ...scope,
      kind: "medicines",
      slot: "photo",
      phase: "ATTACHED",
      owner: { $in: result.items.map((i) => i.medicineId) },
      publicThumbnail: { $type: "string" },
    })
    .select("owner +publicThumbnail +publicSmall")
    .lean();
  const images = new Map(
    photos.map(
      (r) =>
        [
          String(r.owner),
          featured
            ? (r.publicSmall ?? r.publicThumbnail ?? undefined)
            : (r.publicThumbnail ?? undefined),
        ] as const,
    ),
  );
  return {
    medicineImage: result.cover?.[0]?.src,
    medicines: {
      items: result.items.flatMap((i) => {
        const m = publicAvailability(i);
        return m ? [{ ...m, photo: images.get(String(i.medicineId)) }] : [];
      }),
      page,
      limit,
      total: result.count[0]?.n ?? 0,
    },
    categories: (result.categories ?? []).map((c) => c._id),
    forms: (result.forms ?? []).map((f) => f._id),
  };
}
