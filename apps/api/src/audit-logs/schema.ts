import { Schema } from "mongoose";
export const audit = new Schema(
  {
    tenantId: Schema.Types.ObjectId,
    userId: { type: Schema.Types.ObjectId, index: true },
    pharmacyId: Schema.Types.ObjectId,
    resourceId: Schema.Types.ObjectId,
    resourceType: String,
    fields: { type: [String], default: undefined },
    event: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
audit.index({ tenantId: 1, pharmacyId: 1, createdAt: -1 });
