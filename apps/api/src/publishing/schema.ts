import { Schema } from "mongoose";
import { id } from "../tenants/schema";
const scope = { tenantId: id, pharmacyId: id };
const options = { timestamps: true, strict: "throw" } as const;
export const version = new Schema(
  {
    ...scope,
    websiteId: id,
    versionNumber: { type: Number, required: true },
    credentialApprovals: { type: [String], default: undefined },
    publishedConfiguration: { type: Schema.Types.Mixed, required: true },
    publishedBy: id,
    publishedAt: { type: Date, required: true },
    previousVersionId: Schema.Types.ObjectId,
    restoredFrom: Schema.Types.ObjectId,
    draftRevision: { type: Number, required: true },
  },
  options,
);
version.index(
  { tenantId: 1, pharmacyId: 1, websiteId: 1, versionNumber: -1 },
  { unique: true },
);
function locked(): never {
  throw Error("Publication history is append-only");
}
version.pre("save", function () {
  if (!this.isNew) locked();
});
version.pre(/^(update|delete|replace|findOneAnd)/, locked);
version.pre("deleteOne", { document: true, query: false }, locked);
version.pre("bulkWrite", locked);

// Current and former names share one uniqueness constraint, including during onboarding.
export const alias = new Schema(
  {
    ...scope,
    slug: { type: String, required: true, immutable: true, unique: true },
    retiredAt: Date,
  },
  options,
);
alias.index({ tenantId: 1, pharmacyId: 1, retiredAt: -1 });
