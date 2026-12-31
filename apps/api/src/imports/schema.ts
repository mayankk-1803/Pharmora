import { Schema } from "mongoose";
import { id } from "../tenants/schema";
const scope = { tenantId: id, pharmacyId: id };
const keys = { tenantId: 1, pharmacyId: 1 } as const;
const count = { type: Number, default: 0, required: true } as const;
const required = { type: String, required: true } as const;
const opts = { timestamps: true, strict: "throw" } as const;
export const imports = new Schema(
  {
    ...scope,
    uploadedBy: id,
    approvedBy: Schema.Types.ObjectId,
    fileType: required,
    importMode: required,
    status: {
      ...required,
      enum: [
        "UPLOADED",
        "PROCESSING",
        "REVIEW_REQUIRED",
        "APPROVED",
        "APPLYING",
        "COMPLETED",
        "PARTIALLY_COMPLETED",
        "FAILED",
        "CANCELLED",
      ],
    },
    claim: String,
    sourceHash: { type: String, select: false },
    repeatOf: Schema.Types.ObjectId,
    revision: count,
    totalRows: count,
    validRows: count,
    invalidRows: count,
    processedRows: count,
    applied: count,
    progress: count,
    failure: String,
    phase: String,
    failureField: String,
    failedRows: count,
    skippedRows: count,
    checkedRows: count,
  },
  opts,
);
imports.index({ ...keys, createdAt: -1 });
imports.index(
  { ...keys, claim: 1 },
  { unique: true, partialFilterExpression: { claim: { $type: "string" } } },
);
imports.index({ ...keys, sourceHash: 1, createdAt: -1 });
imports.index({ createdAt: 1, status: 1 });
imports.index({ status: 1, updatedAt: 1 });
export const errors = new Schema(
  {
    ...scope,
    importId: id,
    rowNumber: Number,
    sourceRow: Number,
    invalidValue: String,
    field: String,
    errorMessage: String,
    resolutionStatus: String,
  },
  opts,
);
errors.index({ ...keys, importId: 1, rowNumber: 1 }, { unique: true });
export const staging = new Schema(
  {
    ...scope,
    importId: id,
    intentId: Schema.Types.ObjectId,
    source: Buffer,
    review: String,
    expiresAt: Date,
  },
  opts,
);
staging.index({ ...keys, importId: 1 }, { unique: true });
staging.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
