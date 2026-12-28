import { NotFoundException } from "@nestjs/common";
import type { Store } from "../auth/store";
import { balances, scopeIds } from "../inventory/queries";
import { pharmacy, type Owner } from "../management/scope";
import { completion, validateHours, weeklyHours } from "../management/profile";
import type { DisplayService } from "../websites/display";
import type { Types } from "mongoose";

interface StockRow {
  _id: Types.ObjectId;
  name?: string;
  onHand: number;
  tracked: boolean;
  visible: boolean;
  quarantined: number;
  damaged: number;
  status: string;
}
interface BatchRow {
  inventoryId: Types.ObjectId;
  number: string;
  expiry?: string;
  end?: string;
  onHand: number;
}
interface FileRow {
  kind: string;
  owner: Types.ObjectId;
  slot: string;
  approved: boolean;
}
const fields =
  "name number authority issued due validity category qualification version publicVersion status";
export async function evidence(
  db: Store,
  display: DisplayService,
  o: Owner,
  now: Date,
) {
  const s = o.scope,
    ids = scopeIds(s);
  const [p, licences, staff, files, stock, batches, web, preferences] =
    await Promise.all([
      db.pharmacies
        .findOne(pharmacy(o))
        .select(
          "name address pharmacyType businessPhone businessEmail openingHours description hospital department unitLocation primaryPharmacist profileVersion",
        )
        .lean(),
      db.licences
        .find({ ...s, archivedAt: null })
        .select(fields)
        .sort({ _id: 1 })
        .lean(),
      db.pharmacists
        .find({ ...s, archivedAt: null, status: "ACTIVE" })
        .select(fields)
        .sort({ _id: 1 })
        .lean(),
      db.assets.aggregate<FileRow>([
        {
          $match: {
            ...ids,
            phase: "ATTACHED",
            kind: { $in: ["licences", "pharmacists"] },
          },
        },
        {
          $project: {
            owner: 1,
            kind: 1,
            slot: 1,
            approved: {
              $gt: [{ $strLenBytes: { $ifNull: ["$publicThumbnail", ""] } }, 0],
            },
          },
        },
      ]),
      db.inventory.aggregate<StockRow>([
        { $match: { ...ids, archivedAt: null } },
        ...balances(s, now),
        {
          $lookup: {
            from: "medicine_catalog",
            localField: "medicineId",
            foreignField: "_id",
            pipeline: [
              { $match: { ...ids, archivedAt: null } },
              { $project: { name: 1 } },
            ],
            as: "catalogue",
          },
        },
        {
          $project: {
            name: { $first: "$catalogue.name" },
            onHand: 1,
            tracked: 1,
            visible: 1,
            damaged: 1,
            quarantined: 1,
            status: 1,
          },
        },
        { $sort: { _id: 1 } },
      ]),
      db.batches
        .find({ ...s, onHand: { $gt: 0 } })
        .select("inventoryId number expiry end onHand")
        .sort({ end: 1, _id: 1 })
        .lean<BatchRow[]>(),
      db.websites.findOne(s).select("aboutVersion whatsappVersion").lean(),
      display.settings(o).catch((error: unknown) => {
        if (error instanceof NotFoundException) return null;
        throw error;
      }),
    ]);
  if (!p) throw new NotFoundException();
  const docs = new Set(
    files.map((f) => f.kind + ":" + f.owner.toString() + ":" + f.slot),
  );
  const portraits = new Set(
    files
      .filter(
        (f) => f.kind === "pharmacists" && f.slot === "photo" && f.approved,
      )
      .map((f) => String(f.owner)),
  );
  const missing = completion(p).missing;
  const hours = weeklyHours(p.openingHours);
  let validHours = false;
  try {
    validHours =
      p.openingHours?.length === 7 &&
      new Set(p.openingHours.map((h) => h.day)).size === 7 &&
      validateHours(hours).some((h) => h.mode !== "CLOSED");
  } catch {
    validHours = false;
  }
  const byId = new Map(stock.map((r) => [String(r._id), r] as const));
  const live = batches.filter((b) => byId.get(String(b.inventoryId))?.tracked);
  const totals = new Map<string, number>();
  for (const b of live) {
    const key = String(b.inventoryId);
    totals.set(key, (totals.get(key) ?? 0) + b.onHand);
  }
  return {
    p,
    missing,
    validHours,
    licences,
    staff,
    docs,
    portraits,
    stock,
    byId,
    batches: live,
    totals,
    web,
    preferences,
  };
}
export type Evidence = Awaited<ReturnType<typeof evidence>>;
