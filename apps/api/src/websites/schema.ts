import { Schema } from "mongoose";
import { id } from "../tenants/schema";
export const website = new Schema(
  {
    tenantId: id,
    pharmacyId: { ...id, unique: true },
    themeId: id,
    status: {
      type: String,
      enum: ["DRAFT", "PUBLISHED", "UNPUBLISHED", "SUSPENDED"],
      default: "DRAFT",
    },
    currentVersionId: Schema.Types.ObjectId,
    qrRevision: { type: Number, default: 0 },
    qrPreferences: {
      type: new Schema(
        {
          foreground: String,
          background: String,
          size: Number,
          template: String,
          layout: String,
          logo: String,
          language: String,
          border: String,
          heading: String,
        },
        { _id: false, strict: "throw" },
      ),
      default: undefined,
    },
    publicationRevision: { type: Number, default: 0 },
    versionNumber: { type: Number, default: 0 },
    services: [String],
    servicesHi: [String],
    facilitiesHi: [String],
    facilities: [String],
    aboutVersion: Number,
    whatsappVersion: Number,
    contentVersion: { type: Number, default: 0 },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
website.index({ status: 1, publishedAt: 1, tenantId: 1, pharmacyId: 1 });
