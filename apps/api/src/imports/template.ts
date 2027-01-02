import ExcelJS from "exceljs";
import type { Mode } from "../../../../packages/types/imports";
import { windowDates } from "../management/rules";

const products = [
  ["Paracetamol", 500],
  ["Cetirizine", 10],
  ["Ascorbic acid", 500],
  ["Calcium carbonate", 500],
  ["Folic acid", 5],
  ["Ibuprofen", 200],
  ["Loratadine", 10],
  ["Zinc sulfate", 20],
  ["Pantoprazole", 40],
  ["Metformin", 500],
] as const;

const stock = ["number", "expiry", "quantity", "unit"];
const batch = [...stock, "received", "mrp", "ptr", "ptc", "purchase"];
const columns: Record<Mode, string[]> = {
  LISTING: [
    "generic",
    "composition",
    "manufacturer",
    "category",
    "form",
    "packaging",
    "baseUnit",
    "stripSize",
    "boxSize",
  ],
  CREATE: [
    "generic",
    "composition",
    "manufacturer",
    "category",
    "form",
    "packaging",
    "baseUnit",
    "stripSize",
    "boxSize",
    ...batch,
  ],
  UPDATE: ["category", "packaging"],
  ADD: stock,
  BATCH: batch,
  RECONCILE: stock,
};

export const modeHeaders = (mode: Mode) => ["sku", "name", ...columns[mode]];
export async function sample(mode: Mode) {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet("SAMPLE " + mode + " - replace rows", {
    views: [{ state: "frozen", ySplit: 1, xSplit: 1 }],
    headerFooter: {
      oddHeader:
        "Sample only. Replace all rows. * Required for this example. Prices in INR per base unit.",
    },
  });
  const required = new Set(
    mode === "CREATE" || mode === "LISTING"
      ? [
          "name",
          "composition",
          "manufacturer",
          "category",
          "form",
          "packaging",
          "baseUnit",
        ]
      : mode === "UPDATE"
        ? ["sku", "category"]
        : mode === "BATCH"
          ? ["sku", "number", "expiry"]
          : ["sku", "quantity"],
  );
  const headers = modeHeaders(mode);
  sheet.columns = headers.map((key) => ({
    key,
    header: key + (required.has(key) ? " *" : ""),
    width: key === "composition" || key === "name" ? 38 : 23,
    style: { numFmt: "@" },
  }));
  const today = windowDates("Asia/Kolkata", 30).today;
  const expiry = String(Number(today.slice(0, 4)) + 3) + "-12";
  products.forEach(([generic, dose], i) => {
    const code = String(i + 1).padStart(2, "0");
    const values: Record<string, string | number> = {
      sku: "SAMPLE-" + code,
      name: "Sample " + generic + " " + dose + " mg",
      generic,
      composition: generic + " | " + dose + " | mg",
      manufacturer: "Sample Pharma",
      category: mode === "UPDATE" ? "Sample revised" : "Sample tablets",
      form: "Tablet",
      packaging: "10 strips of 10 tablets",
      baseUnit: "TABLET",
      stripSize: 10,
      boxSize: 10,
      number: (mode === "BATCH" ? "SAMPLE-NEW-" : "SAMPLE-B-") + code,
      expiry,
      received: today,
      quantity: (mode === "RECONCILE" ? 120 : mode === "ADD" ? 10 : 50) + i,
      unit: "TABLET",
      mrp: 5,
      ptr: 3,
      ptc: 4,
      purchase: 2.5,
    };
    const row = sheet.addRow(headers.map((k) => values[k]));
    row.eachCell((cell, index) => {
      const key = headers[index - 1];
      if (typeof cell.value === "number")
        cell.numFmt = ["mrp", "ptr", "ptc", "purchase"].includes(key)
          ? "0.00"
          : "0";
      if (i % 2 === 0)
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF8F5FC" },
        };
    });
  });
  sheet.getRow(1).height = 26;
  sheet.getRow(1).eachCell((cell, i) => {
    const bold = required.has(headers[i - 1]);
    cell.font = { bold: true, color: { argb: bold ? "FFFFFFFF" : "FF24172E" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: bold ? "FF713B85" : "FFD8B4FE" },
    };
  });
  return Buffer.from(await book.xlsx.writeBuffer());
}
