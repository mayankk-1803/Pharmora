import { z } from "zod";
import { text } from "../management/profile";
import { InputError } from "../management/scope";
import { createHash } from "node:crypto";
export const normalize = (v: string) =>
  v.normalize("NFKC").toLowerCase().trim().replace(/\s+/gu, " ");
export const hash = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
const required = text()
  .min(1)
  .regex(/^[^\r\n\t]+$/, "Enter a single line.");
const size = z.int().positive().max(100000).nullable().default(null);
export const medicine = z.strictObject({
  brand: text().optional(),
  name: required,
  generic: required,
  composition: text(600)
    .min(1)
    .describe("One ingredient | strength | unit per line"),
  manufacturer: required,
  marketer: text().default(""),
  category: required,
  form: z.enum([
    "Tablet",
    "Capsule",
    "Syrup",
    "Injection",
    "Cream",
    "Ointment",
    "Drops",
    "Inhaler",
    "Other",
  ]),
  packaging: required,
  baseUnit: z.enum([
    "TABLET",
    "CAPSULE",
    "BOTTLE",
    "TUBE",
    "VIAL",
    "AMPOULE",
    "INHALER",
    "SACHET",
    "SYRINGE",
    "PIECE",
  ]),
  stripSize: size,
  boxSize: size,
  content: text(40)
    .regex(/^(?:\d{1,8}(?:\.\d{1,6})? (?:ml|g|mg|L|doses))?$/)
    .default(""),
  barcode: text().default(""),
  productId: text().default(""),
  sku: text().default(""),
  classification: text().default(""),
  description: text(800).default(""),
});
export function identify(d: z.infer<typeof medicine>) {
  const units: Record<string, string[]> = {
    Tablet: ["TABLET"],
    Capsule: ["CAPSULE"],
    Syrup: ["BOTTLE"],
    Injection: ["VIAL", "AMPOULE", "SYRINGE"],
    Cream: ["TUBE"],
    Ointment: ["TUBE"],
    Drops: ["BOTTLE"],
    Inhaler: ["INHALER"],
  };
  if (units[d.form] && !units[d.form].includes(d.baseUnit))
    throw new InputError("baseUnit", "Choose the matching sealed unit.");
  if (d.stripSize && !["TABLET", "CAPSULE"].includes(d.baseUnit))
    throw new InputError(
      "stripSize",
      "Only tablets and capsules support strips.",
    );
  if (d.content && !(parseFloat(d.content) > 0))
    throw new InputError("content", "Enter positive contents.");
  const ingredients = d.composition
    .split("\n")
    .map((line) => {
      const [name, strength, unit, ...extra] = line.split("|").map(normalize);
      if (
        !name ||
        !strength ||
        !unit ||
        extra.length ||
        !/^\d{1,8}(\.\d{1,6})?$/.test(strength) ||
        Number(strength) <= 0 ||
        !/[a-z%µμ]/i.test(unit)
      )
        throw new InputError(
          "composition",
          "Use ingredient | positive strength | unit on each line.",
        );
      return [name, Number(strength), unit.replaceAll(" ", "")];
    })
    .sort();
  const normalizedName = normalize(d.name);
  return {
    ...d,
    normalizedName,
    search: normalize(
      [
        d.name,
        d.generic,
        d.brand,
        d.manufacturer,
        d.sku,
        d.barcode,
        d.productId,
        d.composition,
        d.category,
      ].join(" "),
    ),
    identity: hash([
      normalizedName,
      ingredients,
      normalize(d.manufacturer),
      d.form,
      d.baseUnit,
      d.stripSize,
      d.boxSize,
      normalize(d.content).replace(/^\d+(\.\d+)?/, (v) => String(Number(v))),
    ]),
  };
}
const price = z.int().nonnegative().max(1e10).nullable().default(null);
const prices = {
  ptr: price.optional(),
  ptc: price.optional(),
  purchase: price,
  mrp: price,
};
const oid = z.string().regex(/^[a-f0-9]{24}$/);
export const settings = z.strictObject({
  ...prices,
  hospital: price,
  threshold: z.int().nonnegative(),
  visible: z.boolean(),
  location: text().default(""),
  warningDays: z.union([z.literal(30), z.literal(60), z.literal(90)]),
});
export const attach = settings.extend({
  medicineId: oid,
  tracked: z.boolean(),
  availabilityOnly: z.boolean().optional(),
});
export const version = z.int().nonnegative();
export const revision = z.strictObject({ version });
export const confirmation = z.strictObject({
  rows: z
    .array(revision.extend({ id: oid, available: z.boolean() }))
    .min(1)
    .max(50),
});
const date = z.iso.date();
export const batch = z.strictObject({
  ...prices,
  number: required,
  manufactured: z.union([date, z.literal("")]).default(""),
  received: date,
  expiry: z.union([date, z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)]),
  supplier: text().default(""),
});
export function expiryEnd(expiry: string) {
  if (expiry.length === 10) return expiry;
  const d = new Date(expiry + "-01T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + 1, 0);
  return d.toISOString().slice(0, 10);
}
export const movement = z.strictObject({
  expectedVersion: version.optional(),
  expectedBatchVersion: version.optional(),
  type: z.enum([
    "OPENING_STOCK",
    "STOCK_IN",
    "STOCK_OUT",
    "ADJUSTMENT_IN",
    "ADJUSTMENT_OUT",
    "RETURN_IN",
    "RETURN_OUT",
    "DAMAGED",
    "QUARANTINED",
    "RELEASED_FROM_QUARANTINE",
    "EXPIRED_REMOVAL",
    "DAMAGED_REMOVAL",
    "QUARANTINE_REMOVAL",
  ]),
  quantity: z.int().positive(),
  unit: required,
  batchId: oid.optional(),
  reason: text(300).min(1),
  idempotencyKey: z.string().regex(/^[a-zA-Z0-9_-]{8,100}$/),
});
export function convert(
  m: { baseUnit: string; stripSize?: number | null; boxSize?: number | null },
  unit: string,
  entered: number,
) {
  const factor =
    unit === m.baseUnit
      ? 1
      : unit === "STRIP"
        ? m.stripSize
        : unit === "BOX" && m.boxSize
          ? m.boxSize * (m.stripSize ?? 1)
          : 0;
  if (
    !Number.isSafeInteger(entered) ||
    entered <= 0 ||
    !factor ||
    !Number.isSafeInteger(entered * factor)
  )
    throw new InputError("unit", "Invalid pack conversion or quantity.");
  return { factor, quantity: entered * factor };
}
export type Balance = { onHand: number; damaged: number; quarantined: number };
export function apply(
  b: Balance,
  type: z.infer<typeof movement>["type"],
  n: number,
  expired: boolean,
) {
  let { onHand, damaged, quarantined } = b;
  const free = onHand - damaged - quarantined;
  if (type === "RETURN_IN") {
    onHand += n;
    quarantined += n;
  } else if (["OPENING_STOCK", "STOCK_IN", "ADJUSTMENT_IN"].includes(type))
    onHand += n;
  else if (type === "DAMAGED_REMOVAL") {
    damaged -= n;
    onHand -= n;
  } else if (type === "QUARANTINE_REMOVAL") {
    quarantined -= n;
    onHand -= n;
  } else if (type === "RELEASED_FROM_QUARANTINE") {
    if (expired) throw new InputError("batchId", "Batch expired.");
    quarantined -= n;
  } else {
    if (n > free || expired !== (type === "EXPIRED_REMOVAL"))
      throw new InputError(
        "quantity",
        "Insufficient eligible stock for this movement.",
        409,
        "INSUFFICIENT_STOCK",
      );
    if (type === "DAMAGED") damaged += n;
    else if (type === "QUARANTINED") quarantined += n;
    else onHand -= n;
  }
  if (
    !Number.isSafeInteger(onHand) ||
    Math.min(damaged, quarantined, onHand - damaged - quarantined) < 0
  )
    throw new InputError(
      "quantity",
      "Stock outside permitted range.",
      409,
      "STOCK_RANGE",
    );
  return { onHand, damaged, quarantined };
}
const page = z.coerce.number().int().min(1);
export const paging = z.strictObject({
  page: page.max(100000).default(1),
  limit: page.max(50).default(15),
});
export const list = paging.extend({
  category: text(120).optional(),
  warningDays: z.coerce
    .number()
    .int()
    .refine((n) => [30, 60, 90].includes(n))
    .optional(),
  q: text(80).default(""),
  form: medicine.shape.form.optional(),
  archived: z.enum(["true", "false"]).default("false"),
  sort: z.enum(["name", "recent", "available"]).default("name"),
  filter: z
    .enum([
      "IN_STOCK",
      "LOW_STOCK",
      "OUT_OF_STOCK",
      "REPORTED_AVAILABLE",
      "REPORTED_UNAVAILABLE",
      "NOT_RECENTLY_CONFIRMED",
      "expired",
      "soon",
      "damaged",
      "quarantined",
      "visible",
      "hidden",
      "tracked",
    ])
    .optional(),
});
export const history = paging.extend({
  batchId: oid.optional(),
  type: movement.shape.type.optional(),
});
