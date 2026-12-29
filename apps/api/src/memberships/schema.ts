import { Schema } from "mongoose";
export const membership = new Schema(
  {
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
