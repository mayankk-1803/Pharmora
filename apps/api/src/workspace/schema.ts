import { Schema } from "mongoose";
import { id } from "../tenants/schema";
import { z } from "zod";
export const capabilities = [
  "inventory",
  "manage",
  "adjust",
  "imports",
  "compliance",
  "analytics",
] as const;
export type Capability = (typeof capabilities)[number];
export function permissions(
  role: string,
  grants: readonly string[] = [],
): Capability[] {
  if (role === "PHARMACY_OWNER") return [...capabilities];
  return capabilities.filter((k) =>
    role === "PHARMACIST"
      ? ["inventory", "manage", "adjust"].includes(k) || grants.includes(k)
      : role === "STAFF" &&
        !["compliance", "analytics"].includes(k) &&
        grants.includes(k),
  );
}
export const policy = z
  .strictObject({
    role: z.enum(["STAFF", "PHARMACIST"]),
    permissions: z.array(z.enum(capabilities)).max(6),
  })
  .transform((v, ctx) => {
    const allowed = permissions(v.role, v.permissions);
    if (
      v.permissions.some((k) => !allowed.includes(k)) ||
      (allowed.some((k) => ["manage", "adjust", "imports"].includes(k)) &&
        !allowed.includes("inventory"))
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Invalid role or missing inventory access.",
      });
      return z.NEVER;
    }
    return { role: v.role, permissions: allowed };
  });
const scope = { tenantId: id, pharmacyId: id };
const revision = { type: Number, default: 0, required: true };
export const invitation = new Schema(
  {
    ...scope,
    email: { type: String, required: true },
    role: { type: String, enum: ["STAFF", "PHARMACIST"], required: true },
    permissions: [String],
    issuedBy: id,
    tokenHash: { type: String, select: false },
    status: {
      type: String,
      enum: ["PENDING", "ACCEPTED", "REVOKED", "EXPIRED"],
      default: "PENDING",
    },
    expiresAt: { type: Date, required: true },
    revision,
    delivery: { type: String, default: "SENDING" },
  },
  { timestamps: true },
);
invitation.index(
  { tenantId: 1, pharmacyId: 1, email: 1 },
  { unique: true, partialFilterExpression: { status: "PENDING" } },
);
invitation.index({ tokenHash: 1 }, { unique: true, sparse: true });
invitation.index({ tenantId: 1, pharmacyId: 1, status: 1, expiresAt: 1 });
export const inventoryDefaults = z.strictObject({
  threshold: z.int().min(0).max(1000000),
  warningDays: z.union([z.literal(30), z.literal(60), z.literal(90)]),
  tracked: z.boolean(),
  fefo: z.boolean(),
  visible: z.boolean(),
  sort: z.enum(["name", "recent", "available"]),
  limit: z.union([z.literal(10), z.literal(15), z.literal(25), z.literal(50)]),
  confirm: z.boolean(),
});
export const general = z.strictObject({
  landing: z.enum([
    "",
    "inventory",
    "analytics",
    "notifications",
    "compliance",
  ]),
  timezone: z.enum(["Asia/Kolkata", "UTC"]),
  date: z.enum(["short", "medium", "long"]),
  clock: z.enum(["12", "24"]),
  currency: z.literal("INR"),
  theme: z.enum(["system", "light", "dark"]),
  density: z.enum(["compact", "comfortable"]),
  collapsed: z.boolean(),
  reduce: z.boolean(),
  locale: z.enum(["en", "hi"]),
  charts: z
    .array(
      z.enum([
        "traffic",
        "stock",
        "readiness",
        "categories",
        "expiry",
        "movement",
        "searches",
        "qr",
      ]),
    )
    .max(8),
});
export const defaults = {
  threshold: 10,
  warningDays: 30,
  tracked: true,
  fefo: true,
  visible: false,
  sort: "name",
  limit: 15,
  confirm: true,
} as const;
export const initial = {
  landing: "",
  timezone: "Asia/Kolkata",
  date: "medium",
  clock: "12",
  currency: "INR",
  theme: "system",
  density: "comfortable",
  collapsed: false,
  reduce: false,
  locale: "en",
  charts: [
    "traffic",
    "stock",
    "readiness",
    "categories",
    "expiry",
    "movement",
    "searches",
    "qr",
  ],
};
export const preferences = new Schema(
  { ...scope, userId: id, revision, values: Schema.Types.Mixed },
  { timestamps: true },
);
preferences.index({ tenantId: 1, pharmacyId: 1, userId: 1 }, { unique: true });
export const settings = new Schema(
  { ...scope, revision, inventory: Schema.Types.Mixed },
  { timestamps: true },
);
settings.index({ tenantId: 1, pharmacyId: 1 }, { unique: true });
