import { Schema } from "mongoose";
import { id } from "../tenants/schema";
export const categories = [
  "PROFILE",
  "LICENCES",
  "PHARMACISTS",
  "INVENTORY",
  "WEBSITE",
] as const;
export const risks = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"] as const;
export const statuses = [
  "CRITICAL",
  "NEEDS_ATTENTION",
  "UNABLE_TO_ASSESS",
  "SATISFIED",
  "NOT_APPLICABLE",
] as const;
const text = { type: String, required: true } as const;
const count = { type: Number, required: true, min: 0 } as const;
export const ruleSchema = new Schema(
  {
    ruleCode: text,
    name: text,
    description: text,
    category: { ...text, enum: categories },
    applicablePharmacyTypes: [{ type: String, enum: ["RETAIL", "HOSPITAL"] }],
    severity: { ...text, enum: risks },
    evaluatorKey: text,
    configuration: { warningDays: { type: Number, min: 1, max: 365 } },
    weight: { type: Number, required: true, min: 1, max: 100 },
    remediation: text,
    sourceReference: { type: String, default: null },
    requirementType: { ...text, enum: ["INTERNAL"] },
    version: { type: Number, required: true, min: 1 },
    isActive: { type: Boolean, required: true },
  },
  { timestamps: true, strict: "throw" },
);
ruleSchema.index({ ruleCode: 1, version: 1 }, { unique: true });
ruleSchema.index({ isActive: 1, applicablePharmacyTypes: 1, category: 1 });
const finding = new Schema(
  {
    ruleCode: text,
    title: text,
    description: text,
    category: text,
    severity: text,
    status: text,
    record: text,
    date: String,
    action: text,
    path: text,
    weight: Number,
    version: Number,
  },
  { _id: false },
);
const revision = new Schema(
  {
    code: text,
    version: count,
    status: text,
    weight: count,
    affected: count,
    warningDays: Number,
  },
  { _id: false },
);
export const reportSchema = new Schema(
  {
    tenantId: id,
    pharmacyId: id,
    evaluatedBy: id,
    evaluatedAt: { type: Date, required: true },
    requestKey: text,
    period: count,
    overallScore: Number,
    assessmentCoverage: Number,
    readinessStatus: text,
    categoryScores: {
      PROFILE: Number,
      LICENCES: Number,
      PHARMACISTS: Number,
      INVENTORY: Number,
      WEBSITE: Number,
    },
    severityCounts: {
      CRITICAL: Number,
      HIGH: Number,
      MEDIUM: Number,
      LOW: Number,
      INFO: Number,
    },
    critical: count,
    outstanding: count,
    upcoming: count,
    licenceExpiries: count,
    registrationExpiries: count,
    satisfied: count,
    applicable: count,
    excluded: count,
    unassessed: count,
    findings: [finding],
    recommendations: [String],
    ruleVersions: [revision],
    truncated: Boolean,
  },
  { timestamps: { createdAt: true, updatedAt: false }, strict: "throw" },
);
const scope = { tenantId: 1, pharmacyId: 1 } as const;
reportSchema.index({ ...scope, evaluatedAt: -1, _id: -1 });
reportSchema.index({ ...scope, requestKey: 1 }, { unique: true });
reportSchema.index({ ...scope, period: 1 }, { unique: true });
reportSchema.index({ ...scope, readinessStatus: 1, evaluatedAt: -1 });
function immutable(): never {
  throw new Error("Assessment snapshots are read-only");
}
reportSchema.pre("save", function () {
  if (!this.isNew) immutable();
});
reportSchema.pre(/^(update|replace|findOneAnd|delete)/, immutable);
reportSchema.pre("deleteOne", { document: true, query: false }, immutable);
reportSchema.pre("bulkWrite", immutable);
