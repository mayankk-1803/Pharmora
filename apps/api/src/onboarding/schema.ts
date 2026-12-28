import { Schema } from "mongoose";
import { id } from "../tenants/schema";
export const draft = new Schema(
  {
    userId: { ...id, unique: true },
    currentStep: { type: Number, required: true, min: 1, max: 6 },
    formData: { type: Schema.Types.Mixed, required: true },
    version: { type: Number, required: true },
  },
  { timestamps: true, minimize: false },
);
