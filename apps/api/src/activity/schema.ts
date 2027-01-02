import { Schema } from "mongoose";
import { id } from "../tenants/schema";
const required = { type: String, required: true } as const;
const scope = { tenantId: id, pharmacyId: id };
const owner = { tenantId: 1, pharmacyId: 1, userId: 1 } as const;
export const notification = new Schema(
  {
    ...scope,
    userId: id,
    type: required,
    severity: { ...required, enum: ["critical", "warning", "info"] },
    messageKey: required,
    safeMetadata: { count: Number, day: String },
    resolvedAt: Date,
    readAt: { type: Date, default: null },
    deduplicationKey: required,
    expiresAt: Date,
  },
  { timestamps: { createdAt: true, updatedAt: false }, strict: "throw" },
);
notification.index({ ...owner, deduplicationKey: 1 }, { unique: true });
notification.index({ ...owner, createdAt: -1, _id: -1 });
notification.index({ ...owner, readAt: 1, severity: 1 });
notification.index({ ...owner, readAt: 1, createdAt: -1, _id: -1 });
notification.index({ createdAt: 1, readAt: 1 });
notification.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const bucket = new Schema(
  {
    ...scope,
    eventType: {
      ...required,
      enum: [
        "visit",
        "search",
        "matched",
        "device",
        "detail",
        "call",
        "whatsapp",
        "directions",
        "share",
      ],
    },
    section: required,
    source: { ...required, enum: ["qr", "direct", "referral"] },
    date: { type: Date, required: true },
    count: { type: Number, required: true, min: 0 },
    expiresAt: { type: Date, required: true },
  },
  { strict: "throw" },
);
bucket.index(
  { tenantId: 1, pharmacyId: 1, date: 1, eventType: 1, section: 1, source: 1 },
  { unique: true },
);
bucket.index({ date: 1, eventType: 1 });
bucket.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
