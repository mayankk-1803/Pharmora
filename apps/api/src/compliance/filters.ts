import { z } from "zod";
import { paging, expiryEnd, normalize } from "../inventory/rules";
import { text } from "../management/profile";
import { categories, risks, statuses } from "./schema";
import type { Finding } from "../../../../packages/types/compliance";
const filters = {
  category: z.enum(categories).optional(),
  severity: z.enum(risks).optional(),
  status: z.enum(statuses).optional(),
  q: text(80).default(""),
};
const range = { from: z.iso.date().optional(), to: z.iso.date().optional() };
const ordered = (v: { from?: string; to?: string }) =>
  !v.from || !v.to || v.from <= v.to;
export const findingQuery = paging
  .extend({ ...filters, ...range })
  .refine(ordered, "Choose a valid date range.");
export const ruleQuery = paging.extend(filters);
export const reportQuery = paging
  .extend({
    ...range,
    category: filters.category,
    severity: filters.severity,
    status: z
      .enum([
        "Excellent",
        "Good",
        "Needs Improvement",
        "Critical Attention",
        "Incomplete",
        "No applicable rules",
      ])
      .optional(),
  })
  .refine(ordered, "Choose a valid date range.");
export const assessInput = z.strictObject({
  idempotencyKey: z.string().uuid(),
});
export function reportDates(from?: string, to?: string) {
  return {
    ...(from ? { $gte: new Date(from + "T00:00:00+05:30") } : {}),
    ...(to ? { $lte: new Date(to + "T23:59:59.999+05:30") } : {}),
  };
}
export function matches(f: Finding, q: z.infer<typeof findingQuery>) {
  if (
    (q.category && f.category !== q.category) ||
    (q.severity && f.severity !== q.severity) ||
    (q.status && f.status !== q.status)
  )
    return false;
  if (q.from || q.to) {
    if (
      !f.date ||
      !(
        z.iso.date().safeParse(f.date).success ||
        /^\d{4}-(0[1-9]|1[0-2])$/.test(f.date)
      )
    )
      return false;
    const d = expiryEnd(f.date);
    if ((q.from && d < q.from) || (q.to && d > q.to)) return false;
  }
  return (
    !q.q ||
    normalize(
      [f.title, f.description, f.ruleCode, f.record, f.action].join(" "),
    ).includes(normalize(q.q))
  );
}
export function paginate<T>(
  rows: T[],
  { page, limit }: { page: number; limit: number },
) {
  return {
    items: rows.slice((page - 1) * limit, page * limit),
    total: rows.length,
    page,
    limit,
  };
}
