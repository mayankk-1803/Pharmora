import { Schema } from "mongoose";
const oid = Schema.Types.ObjectId;
export const ticketSchema = new Schema(
  {
    tenantId: oid,
    pharmacyId: oid,
    userId: oid,
    assignee: oid,
    topic: String,
    answer: String,
    state: String,
    expiresAt: Date,
  },
  { timestamps: true, strict: "throw" },
);
ticketSchema.index({ state: 1, expiresAt: 1 });
ticketSchema.index({ tenantId: 1, pharmacyId: 1, userId: 1, createdAt: -1 });
export const masterSchema = new Schema(
  {
    identity: String,
    search: String,
    product: Schema.Types.Mixed,
    source: String,
    revision: Number,
    active: Boolean,
  },
  { timestamps: true, strict: "throw" },
);
masterSchema.index({ identity: 1 }, { unique: true });
