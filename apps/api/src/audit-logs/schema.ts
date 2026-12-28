import { Schema } from "mongoose";
export const audit = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, index: true },
    event: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
