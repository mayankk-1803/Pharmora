import { z } from "zod";
import { InputError } from "../management/scope";
import type {
  Line,
  Mapping,
  Review,
  Values,
} from "../../../../packages/types/imports";
const aliases: Record<string, string[]> = {
  name: [
    "medicine",
    "medicinename",
    "product",
    "productname",
    "item",
    "itemname",
    "drugname",
  ],
  brand: ["brandname", "trade"],
  generic: ["genericname", "salt"],
  composition: ["ingredients", "formula"],
  strengthUnit: ["doseunit"],
  strength: ["dose", "potency"],
  manufacturer: ["company", "mfr", "manufacturername"],
  category: ["group", "class"],
  form: ["dosageform", "type"],
  sku: ["itemcode", "productcode", "code"],
  number: ["batch", "batchno", "batchnumber", "lot"],
  expiry: ["exp", "expirydate", "expdate"],
  quantity: [
    "qty",
    "stock",
    "balance",
    "openingstock",
    "closingstock",
    "onhand",
  ],
  unit: ["quantityunit", "uom", "stockunit"],
  baseUnit: ["base"],
  packaging: ["pack", "packdescription"],
  stripSize: ["packsize", "unitsperstrip"],
  boxSize: ["stripsperbox", "unitsperbox"],
  mrp: ["mrpinr"],
  ptr: ["ptrinr"],
  ptc: ["ptcinr"],
  purchase: ["cost", "purchaseprice"],
  received: ["receiveddate"],
};
export const fields = Object.keys(aliases);
export const modes = z.enum([
  "LISTING",
  "CREATE",
  "UPDATE",
  "ADD",
  "BATCH",
  "RECONCILE",
]);
const revision = z.int().nonnegative();
export const action = z.strictObject({ revision });
export const approval = action.extend({
  confirm: z.literal(true),
  reconcile: z.boolean(),
});
export const mapping = action.extend({
  mapping: z.record(
    z.string().refine((k) => fields.includes(k), "Unknown column."),
    z.int().min(0).max(39),
  ),
});
export const edit = action.extend({
  skip: z.boolean(),
  values: z.record(
    z.string().refine((k) => fields.includes(k), "Unknown column."),
    z.string().trim().max(600),
  ),
});
export function remap(review: Review, map: Mapping) {
  const columns = Object.values(map);
  if (
    new Set(columns).size !== columns.length ||
    columns.some((i) => i >= review.headers.length)
  )
    throw new InputError("mapping", "Choose distinct source columns.");
  review.mapping = map;
  for (const row of review.rows) {
    const values: Values = {};
    for (const [k, i] of Object.entries(map))
      values[k] = (row.cells[i] ?? "").trim();
    row.values = values;
    row.skip = false;
  }
  return review;
}
export function detect(lines: Line[], ocr: boolean) {
  const map: Mapping = {};
  lines[0].cells.forEach((header, i) => {
    const norm = header.toLowerCase().replace(/[^a-z0-9]/g, "");
    const key = fields.find(
      (k) => k.toLowerCase() === norm || aliases[k].includes(norm),
    );
    if (key && map[key] === undefined) map[key] = i;
  });
  const header =
    !ocr || Object.keys(map).length >= 2 ? lines.shift()?.cells : undefined;
  if (!lines.length || lines.length > 100)
    throw new InputError("file", "Expected 1 to 100 data rows.");
  const headers = Array.from(
    {
      length: Math.max(
        header?.length ?? 0,
        ...lines.map((l) => l.cells.length),
      ),
    },
    (_, i) => header?.[i] || "Column " + (i + 1),
  );
  return remap(
    { headers, rows: lines.map((l) => ({ ...l, values: {} })), mapping: {} },
    header ? map : {},
  );
}
