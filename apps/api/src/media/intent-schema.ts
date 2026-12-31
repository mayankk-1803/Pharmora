import { Schema } from "mongoose";
import { id } from "../tenants/schema";
const text = { type: String, required: true } as const;
export const uploadIntent = new Schema(
  {
    tenantId: id,
    pharmacyId: id,
    userId: id,
    purpose: text,
    key: { ...text, unique: true },
    filename: text,
    mime: text,
    bytes: { type: Number, required: true },
    repeatOf: String,
    state: { ...text, enum: ["OPEN", "CHECKING", "WORKER", "CLEANUP"] },
    expiresAt: { type: Date, required: true },
    cleanAt: { type: Date, required: true },
    finalSweep: { type: Date, required: true },
  },
  { timestamps: true, strict: "throw" },
);
uploadIntent.index({ cleanAt: 1 });
uploadIntent.index({ tenantId: 1, pharmacyId: 1, userId: 1, createdAt: 1 });
