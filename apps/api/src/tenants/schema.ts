import { Schema } from "mongoose";
export const id = {
  type: Schema.Types.ObjectId,
  required: true,
  immutable: true,
} as const;
export const active = {
  type: String,
  enum: ["ACTIVE", "SUSPENDED"],
  default: "ACTIVE",
  required: true,
} as const;
export const tenant = new Schema(
  {
    name: { type: String, required: true },
    serviceModel: {
      type: String,
      enum: ["BASIC", "PROFESSIONAL", "FULLY_MANAGED"],
    },
    createdByUserId: id,
    status: active,
  },
  { timestamps: true },
);
