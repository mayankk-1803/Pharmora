import { Schema } from "mongoose";
export const audit = new Schema(
  {
    tenantId: Schema.Types.ObjectId,
    userId: { type: Schema.Types.ObjectId, index: true },
    pharmacyId: Schema.Types.ObjectId,
    resourceId: Schema.Types.ObjectId,
    resourceType: String,
    reason: { type: String, maxlength: 300, immutable: true, select: false },
    fields: { type: [String], default: undefined },
    event: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
audit.index({ tenantId: 1, pharmacyId: 1, createdAt: -1, _id: -1 });

audit.index({ event: 1, createdAt: -1 });

function immutableAudit(): never {
  throw Error("Audit events are append-only");
}
audit.pre("save", function () {
  if (!this.isNew) immutableAudit();
});
audit.pre(/^(update|delete|replace|findOneAnd)/, immutableAudit);
