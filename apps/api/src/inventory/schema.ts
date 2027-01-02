import { Schema } from "mongoose";
import { id } from "../tenants/schema";
const scope = { tenantId: id, pharmacyId: id };
const keys = { tenantId: 1, pharmacyId: 1 } as const;
const count = {
  type: Number,
  min: 0,
  default: 0,
  required: true,
  validate: Number.isSafeInteger,
};
const record = {
  ...scope,
  version: count,
  archivedAt: { type: Date, default: null },
};
const balances = { onHand: count, damaged: count, quarantined: count };
const prices = { ptr: Number, ptc: Number, mrp: Number, purchase: Number };
const options = { timestamps: true, strict: "throw" } as const;
export const medicineSchema = new Schema(
  {
    ...record,
    name: String,
    brand: String,
    normalizedName: String,
    identity: String,
    search: String,
    generic: String,
    composition: String,
    manufacturer: String,
    marketer: String,
    category: String,
    form: String,
    packaging: String,
    baseUnit: { type: String, required: true },
    stripSize: Number,
    boxSize: Number,
    content: String,
    barcode: String,
    productId: String,
    sku: String,
    classification: String,
    description: String,
    linked: Boolean,
    mediaRevision: Number,
  },
  options,
);
medicineSchema.index({ ...keys, identity: 1 }, { unique: true });
medicineSchema.index({ ...keys, archivedAt: 1, normalizedName: 1 });
export const inventorySchema = new Schema(
  {
    ...record,
    ...balances,
    ...prices,
    medicineId: id,
    availabilityOnly: { type: Boolean, immutable: true },
    confirmedAt: Date,
    listedAvailable: Boolean,
    tracked: { type: Boolean, immutable: true, required: true },
    threshold: count,
    location: String,
    hospital: Number,
    previouslyVisible: Boolean,
    visible: Boolean,
    warningDays: Number,
    lastStockUpdatedAt: Date,
  },
  options,
);
inventorySchema.index({ ...keys, medicineId: 1 }, { unique: true });
inventorySchema.index({ ...keys, visible: 1, archivedAt: 1, medicineId: 1 });
inventorySchema.index({ ...keys, updatedAt: -1 });
inventorySchema.index({ ...keys, archivedAt: 1, lastStockUpdatedAt: -1 });
export const batchSchema = new Schema(
  {
    ...scope,
    ...balances,
    ...prices,
    inventoryId: id,
    number: String,
    normalized: String,
    manufactured: String,
    received: String,
    expiry: String,
    end: { type: String, required: true },
    supplier: String,
    version: count,
  },
  options,
);
batchSchema.index({ ...keys, inventoryId: 1, normalized: 1 }, { unique: true });
batchSchema.index({ ...keys, inventoryId: 1, end: 1 });
batchSchema.index({ ...keys, end: 1 });
export const movementSchema = new Schema(
  {
    ...scope,
    inventoryId: id,
    medicineId: id,
    batchId: Schema.Types.ObjectId,
    batchNumber: String,
    actorId: id,
    type: String,
    quantity: Number,
    entered: Number,
    unit: String,
    factor: Number,
    baseUnit: String,
    stripSize: Number,
    boxSize: Number,
    medicineName: String,
    previousDamaged: Number,
    previousQuarantined: Number,
    batchDamagedBefore: Number,
    batchDamagedAfter: Number,
    batchQuarantinedBefore: Number,
    batchQuarantinedAfter: Number,
    previous: Number,
    resulting: Number,
    damaged: Number,
    quarantined: Number,
    batchBefore: Number,
    batchAfter: Number,
    reason: String,
    idempotencyKey: String,
    fingerprint: String,
    createdAt: { type: Date, default: Date.now },
  },
  { strict: "throw" },
);
movementSchema.index({ ...keys, idempotencyKey: 1 }, { unique: true });
movementSchema.index({ ...keys, inventoryId: 1, createdAt: -1, _id: -1 });
movementSchema.index({ ...keys, batchId: 1, createdAt: -1 });
movementSchema.index({ ...keys, createdAt: -1, _id: -1 });
function locked(): never {
  throw new Error("Stock history is append-only");
}
movementSchema.pre("save", function () {
  if (!this.isNew) locked();
});
movementSchema.pre(/^(update|delete|replace|findOneAnd)/, locked);
movementSchema.pre("deleteOne", { document: true, query: false }, locked);
movementSchema.pre("bulkWrite", locked);
