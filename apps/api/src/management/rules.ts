import { z } from "zod";
import { text, email, phone } from "./profile";
import { parse, InputError } from "./scope";
import type { Kind } from "../../../../packages/types/management";
const date = z.union([z.iso.date(), z.literal("")]);
const base = {
  number: text(100)
    .min(1)
    .regex(/[\p{L}\p{N}]/u, "Include letters or digits."),
  name: text(160).min(2),
  authority: text(160).default(""),
  state: text().default(""),
  issued: date.default(""),
  validity: z.enum(["UNKNOWN", "EXPIRY", "RENEWAL", "NONE"]).default("UNKNOWN"),
  due: date.default(""),
  notes: text(1500).default(""),
};
export const schemas = {
  licences: z.strictObject({
    ...base,
    category: text(64).min(1),
    status: z
      .enum(["ACTIVE", "SUSPENDED", "CANCELLED", "SURRENDERED", "UNKNOWN"])
      .default("UNKNOWN"),
  }),
  pharmacists: z.strictObject({
    ...base,
    authority: text(160).min(1),
    category: z
      .enum(["Full-time", "Part-time", "Contractual", "Other"])
      .default("Other"),
    status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
    designation: text().default(""),
    qualification: text().default(""),
    start: date.default(""),
    end: date.default(""),
    phone: z.union([z.literal(""), phone]).default(""),
    email: z.union([z.literal(""), email]).default(""),
  }),
};
export const normalized = (v: string) =>
  v.normalize("NFKC").replace(/\s+/gu, "").toUpperCase();
export function validateRecord(k: Kind, value: unknown) {
  const record =
    k === "licences"
      ? parse(schemas.licences, value)
      : parse(schemas.pharmacists, value);
  if (Boolean(record.due) !== ["EXPIRY", "RENEWAL"].includes(record.validity))
    throw new InputError("due", "Provide a date only for expiry or renewal.");
  if (record.due && record.issued > record.due)
    throw new InputError(
      "due",
      "The recorded date cannot precede the issue or registration date.",
    );
  if ("end" in record && record.end && record.start > record.end)
    throw new InputError("end", "End must follow the association start.");
  return { ...record, normalized: normalized(record.number) };
}
export const querySchema = z.strictObject({
  page: z
    .string()
    .regex(/^[1-9]\d{0,4}$/)
    .default("1")
    .transform(Number),
  limit: z
    .string()
    .regex(/^(?:[1-9]\d?|100)$/)
    .default("20")
    .transform(Number),
  sortBy: z
    .enum(["name", "number", "updatedAt", "due", "createdAt"])
    .default("updatedAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
  search: text(80).default(""),
  category: text(64).default(""),
  status: z
    .enum([
      "",
      "ACTIVE",
      "SUSPENDED",
      "UNKNOWN",
      "INACTIVE",
      "CANCELLED",
      "SURRENDERED",
    ])
    .default(""),
  archived: z.enum(["true", "false"]).default("false"),
  dateStatus: z
    .enum(["", "Soon", "Passed", "Upcoming", "Unknown", "Unspecified"])
    .default(""),
});
export function windowDates(zone: string, days: number, now = new Date()) {
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const until = new Date(Date.parse(today + "T00:00:00Z") + days * 86400000)
    .toISOString()
    .slice(0, 10);
  return { today, until };
}
export function indicators({ today, until }: ReturnType<typeof windowDates>) {
  return {
    Soon: { due: { $gte: today, $lte: until } },
    Passed: { due: { $gt: "", $lt: today } },
    Unknown: { validity: "UNKNOWN" },
    Unspecified: { validity: "NONE" },
    Upcoming: { due: { $gt: until } },
  };
}
export function indicator(
  r: { validity: string; due?: string | null },
  w: ReturnType<typeof windowDates>,
) {
  if (!r.due) return r.validity === "NONE" ? "Unspecified" : "Unknown";
  return r.due < w.today ? "Passed" : r.due <= w.until ? "Soon" : "Upcoming";
}
