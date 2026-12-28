import { Schema } from "mongoose";
import { id } from "../tenants/schema";
export const website = new Schema(
  {
    tenantId: id,
    pharmacyId: { ...id, unique: true },
    themeId: id,
    status: { type: String, enum: ["DRAFT"], default: "DRAFT" },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
