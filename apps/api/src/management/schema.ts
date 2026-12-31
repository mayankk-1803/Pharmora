import { Schema } from "mongoose";
import { id } from "../tenants/schema";
const text = { type: String, required: true } as const;
const scope = { tenantId: id, pharmacyId: id };
const recordFields = {
  ...scope,
  normalized: text,
  number: text,
  name: text,
  authority: String,
  state: String,
  category: text,
  issued: String,
  validity: text,
  due: String,
  status: text,
  notes: String,
  qualification: String,
  designation: String,
  start: String,
  end: String,
  email: String,
  phone: String,
  archivedAt: { type: Date, default: null },
  version: { type: Number, default: 0 },
  wasPrimary: Boolean,
  wasApproved: Boolean,
  wasHolderApproved: Boolean,
  publicVersion: Number,
  publicHolderVersion: Number,
  publicIntro: String,
  mediaRevision: Number,
};
function records() {
  const schema = new Schema(recordFields, { timestamps: true });
  schema.index({
    tenantId: 1,
    pharmacyId: 1,
    archivedAt: 1,
    publicVersion: 1,
    name: 1,
  });
  schema.index({ tenantId: 1, pharmacyId: 1, normalized: 1 }, { unique: true });
  schema.index({ tenantId: 1, pharmacyId: 1, archivedAt: 1, updatedAt: -1 });
  schema.index({
    tenantId: 1,
    pharmacyId: 1,
    archivedAt: 1,
    status: 1,
    due: 1,
  });
  return schema;
}
export const licence = records(),
  pharmacist = records();
export const asset = new Schema(
  {
    ...scope,
    owner: id,
    kind: text,
    slot: text,
    key: { ...text, unique: true },
    removalId: String,
    draftRecoveryUntil: Date,
    draftRemovedBy: String,
    publicationApproved: Boolean,
    publicSmall: { type: String, select: false },
    credentialApproval: String,
    publicThumbnail: { type: String, select: false },
    providerId: String,
    by: id,
    mime: text,
    filename: text,
    bytes: { type: Number, required: true },
    phase: {
      type: String,
      enum: ["STAGING", "ATTACHED", "DETACHED", "DELETE"],
      required: true,
    },
    retryAt: Date,
  },
  { timestamps: true },
);
asset.index({ tenantId: 1, pharmacyId: 1, kind: 1, owner: 1, phase: 1 });
asset.index({ phase: 1, retryAt: 1 });
