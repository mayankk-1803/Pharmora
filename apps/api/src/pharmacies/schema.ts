import { Schema } from "mongoose";
import { active, id } from "../tenants/schema";
const text = { type: String, required: true } as const;
export const pharmacy = new Schema(
  {
    tenantId: { ...id, index: true },
    adminCode: {
      ...text,
      unique: true,
      immutable: true,
      match: /^[1-9]\d{5}$/,
    },
    slug: { ...text, unique: true },
    name: text,
    pharmacyType: { ...text, enum: ["RETAIL", "HOSPITAL"] },
    description: String,
    registeredName: String,
    year: String,
    whatsapp: String,
    website: String,
    hospital: String,
    department: String,
    hospitalPhone: String,
    unitLocation: String,
    timezone: { type: String, default: "Asia/Kolkata" },
    profileVersion: { type: Number, default: 0 },
    primaryPharmacist: Schema.Types.ObjectId,
    mediaRevision: Number,
    businessEmail: text,
    businessPhone: text,
    alternatePhone: String,
    address: {
      addressLine1: text,
      addressLine2: String,
      landmark: String,
      locality: text,
      city: text,
      district: text,
      state: text,
      pinCode: text,
      country: { ...text, default: "India" },
    },
    openingHours: [
      {
        _id: false,
        day: text,
        mode: { ...text, enum: ["OPEN", "CLOSED", "ALL_DAY"] },
        opens: String,
        closes: String,
        intervals: {
          type: [{ _id: false, opens: String, closes: String }],
          default: undefined,
        },
      },
    ],
    status: active,
  },
  { timestamps: true },
);
