import { Schema } from "mongoose";
import { id } from "../tenants/schema";
export const theme = new Schema(
  {
    tenantId: id,
    pharmacyId: id,
    preset: { type: String, default: "CLINICAL_PREMIUM" },
    primaryColor: { type: String, default: "#1E3A8A" },
    secondaryColor: { type: String, default: "#2563EB" },
    accentColor: { type: String, default: "#60A5FA" },
    backgroundColor: { type: String, default: "#F8FAFC" },
    textColor: { type: String, default: "#0F172A" },
    headingFont: { type: String, default: "Plus Jakarta Sans" },
    bodyFont: { type: String, default: "Inter" },
    borderRadius: { type: Number, default: 16 },
  },
  { timestamps: true },
);
theme.index({ tenantId: 1, pharmacyId: 1 }, { unique: true });
