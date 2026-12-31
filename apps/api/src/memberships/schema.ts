import { Schema } from "mongoose";
export const membership = new Schema(
  {
    pharmacyId: Schema.Types.ObjectId,
    permissions: { type: [String], default: undefined },
    revision: { type: Number, default: 0 },
    noticeVersion: { type: Number, default: 0 },
    lastActiveAt: Date,
    reauthenticateAfter: Date,
    joinedAt: Date,
    mutedNotifications: { type: [String], default: undefined },
    userId: { type: Schema.Types.ObjectId, required: true },
    tenantId: { type: Schema.Types.ObjectId, required: true },
    role: {
      type: String,
      enum: ["PHARMACY_OWNER", "PHARMACIST", "STAFF"],
      required: true,
    },
    status: { type: String, enum: ["ACTIVE", "INACTIVE"], required: true },
  },
  { timestamps: true },
);
membership.index({ userId: 1, tenantId: 1 }, { unique: true });
membership.index({ tenantId: 1, pharmacyId: 1, status: 1, role: 1 });
