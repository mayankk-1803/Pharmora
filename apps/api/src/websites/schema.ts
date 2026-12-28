import { Schema } from "mongoose";
import { id } from "../tenants/schema";
export const website = new Schema(
  {
    tenantId: id,
    pharmacyId: { ...id, unique: true },
    themeId: id,
    status: { type: String, enum: ["DRAFT", "PUBLISHED"], default: "DRAFT" },
    services: [String],
    facilities: [String],
    aboutVersion: Number,
    whatsappVersion: Number,
    contentVersion: { type: Number, default: 0 },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
website.index({ status: 1, publishedAt: 1, tenantId: 1, pharmacyId: 1 });
