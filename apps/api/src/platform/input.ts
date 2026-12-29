import { category } from "../activity/history";
import { z } from "zod";
import { risks } from "../compliance/schema";
const oid = z.string().regex(/^[a-f0-9]{24}$/);
const plain = z
  .string()
  .trim()
  .regex(/^[^<>\u0000-\u001f]+$/);
export const sections = [
  "pharmacies",
  "tenants",
  "users",
  "websites",
  "compliance-rules",
  "audit-logs",
] as const;
export const directory = z.enum(sections);
export const search = z
  .strictObject({
    page: z.coerce.number().int().min(1).max(100000).default(1),
    q: z.string().trim().max(90).default(""),
    status: z
      .enum([
        "ACTIVE",
        "SUSPENDED",
        "DRAFT",
        "PUBLISHED",
        "UNPUBLISHED",
        "VERIFIED",
        "UNVERIFIED",
        "ENABLED",
        "DISABLED",
      ])
      .optional(),
    type: z.enum(["RETAIL", "HOSPITAL"]).optional(),
    category: category.optional(),
    userId: oid.optional(),
    tenantId: oid.optional(),
    pharmacyId: oid.optional(),
    event: z
      .string()
      .trim()
      .regex(/^[a-zA-Z0-9_.:-]{1,100}$/)
      .optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    history: z
      .string()
      .regex(/^[A-Z_]{1,60}$/)
      .optional(),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to);
export type Filters = z.infer<typeof search>;
const approval = {
  reason: plain
    .min(5)
    .max(300)
    .refine(
      (v) => !/(?:bearer\s|password\s*[:=]|token\s*[:=]|[\w-]{40,})/i.test(v),
    ),
  confirmed: z.literal(true),
};
export const action = z.strictObject({
  ...approval,
  action: z.enum(["activate", "suspend", "restore", "revoke"]),
  current: z.enum(["ACTIVE", "SUSPENDED", "DRAFT", "PUBLISHED", "UNPUBLISHED"]),
  revision: z.int().nonnegative().optional(),
});
export const revision = z.strictObject({
  ...approval,
  version: z.int().positive(),
  description: plain.min(5).max(500),
  severity: z.enum(risks),
  weight: z.int().min(1).max(100),
  isActive: z.boolean(),
  applicablePharmacyTypes: z
    .array(z.enum(["RETAIL", "HOSPITAL"]))
    .min(1)
    .max(2)
    .refine((a) => new Set(a).size === a.length),
});
export const resource = z.enum(["users", "pharmacies", "tenants", "websites"]);
export type Resource = z.infer<typeof resource>;
export type Action = z.infer<typeof action>;
export type Revision = z.infer<typeof revision>;
