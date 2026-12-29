import { z } from "zod";
import type { Store } from "../auth/store";
import { parse, type Owner } from "../management/scope";
const categories = {
  Staff: /^STAFF_/,
  Inventory: /^(STOCK|INVENTORY|BATCH|MEDICINE|VISIBILITY)/,
  Imports: /^IMPORT/,
  Compliance: /^(READINESS|COMPLIANCE|LICENCE|PHARMACIST|PRIMARY|ADMIN_RULE)/,
  Website: /^(WEBSITE|QR|THEME|STUDIO|ADMIN_WEBSITES)/,
  Administration:
    /^(ADMIN_(?!RULE|WEBSITES)|TENANT|PHARMACY|ONBOARDING|OWNER|NOTIFICATION|SETTINGS)/,
  Account:
    /^(LOGIN|LOGOUT|PASSWORD|SESSION|REFRESH|REGISTER|EMAIL|ACTIVATED|SUSPENDED|SUPER_ADMIN)/,
  Profile: /^(PROFILE|MEDIA|DOCUMENT|LOGO)/,
};
export const category = z.enum([
  "Staff",
  "Inventory",
  "Imports",
  "Compliance",
  "Website",
  "Administration",
  "Account",
  "Profile",
  "Other",
]);
export function categoryFilter(k: z.infer<typeof category>) {
  return k === "Other"
    ? {
        $not: new RegExp(
          Object.values(categories)
            .map((v) => v.source)
            .join("|"),
        ),
      }
    : categories[k];
}
export function describe(event: string) {
  const group =
    Object.entries(categories).find(([, pattern]) =>
      pattern.test(event),
    )?.[0] ?? "Other";
  const title = event
    .replace(/^ADMIN_/, "Administrator ")
    .replaceAll("_", " ")
    .toLowerCase();
  return {
    category: group,
    summary: title.charAt(0).toUpperCase() + title.slice(1),
  };
}
const query = z
  .strictObject({
    page: z.coerce.number().int().positive().max(100000).default(1),
    category: category.optional(),
    membership: z
      .string()
      .regex(/^[a-f0-9]{24}$/)
      .optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    q: z.string().trim().max(80).optional(),
    event: z
      .string()
      .regex(/^[A-Z0-9_]{1,100}$/)
      .optional(),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to);
export async function history(db: Store, o: Owner, input: unknown) {
  const f = parse(query, input);
  const terms = f.q
    ?.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\s+/g, "[_ ]+");
  const match = {
    ...o.scope,
    ...(f.membership
      ? { resourceType: "membership", resourceId: f.membership }
      : {}),
    ...(f.category ? { event: categoryFilter(f.category) } : {}),
    ...(f.event ? { $and: [{ event: f.event }] } : {}),
    ...(terms
      ? {
          $or: [
            { event: new RegExp(terms, "i") },
            { resourceType: new RegExp(terms, "i") },
          ],
        }
      : {}),
    ...(f.from || f.to
      ? {
          createdAt: {
            ...(f.from ? { $gte: new Date(f.from + "T00:00:00+05:30") } : {}),
            ...(f.to ? { $lte: new Date(f.to + "T23:59:59.999+05:30") } : {}),
          },
        }
      : {}),
  };
  const [rows, total] = await Promise.all([
    db.logs
      .find(match)
      .select("event resourceType createdAt")
      .sort({ createdAt: -1, _id: -1 })
      .skip((f.page - 1) * 15)
      .limit(15)
      .lean(),
    db.logs.countDocuments(match),
  ]);
  return {
    items: rows.map((row) => ({ ...row, ...describe(row.event) })),
    total,
  };
}
