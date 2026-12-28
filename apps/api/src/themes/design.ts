import { z } from "zod";
import type { Design } from "../../../../packages/types/studio";

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const font = z.enum(["Plus Jakarta Sans", "Inter", "Georgia", "Arial"]);
const size = (min: number, max: number) => z.number().int().min(min).max(max);
const copy = (limit: number) =>
  z
    .string()
    .max(limit)
    .regex(/^[^<>]*$/, "Use plain text without angle brackets.");
const image = z.string().regex(/^(?:[a-f0-9]{24})?$/);
const block = z.enum(["medicines", "amenities", "credentials", "visit"]);
export const preset = z.enum([
  "CLINICAL_PREMIUM",
  "HOSPITAL_PROFESSIONAL",
  "MODERN_TEAL",
  "WELLNESS_GREEN",
]);
export const revision = size(0, Number.MAX_SAFE_INTEGER - 1);
export const design = z.strictObject({
  preset,
  primary: color,
  secondary: color,
  accent: color,
  background: color,
  headingFont: font,
  bodyFont: font,
  headingSize: size(28, 64),
  bodySize: size(16, 22),
  header: z.enum(["inline", "stacked"]),
  alignment: z.enum(["left", "center", "right"]),
  sticky: z.boolean(),
  heading: copy(110),
  headingHi: copy(110).optional(),
  descriptionHi: copy(400).optional(),
  footerNote: copy(240).optional(),
  footerNoteHi: copy(240).optional(),
  description: copy(400),
  logo: image,
  heroImage: image,
  radius: size(0, 32),
  spacing: size(16, 80),
  layout: z.enum(["wide", "compact", "reading"]),
  directory: z.enum(["grid", "list"]),
  order: z
    .array(block)
    .length(4)
    .refine((v) => new Set(v).size === 4),
  showMedicines: z.boolean(),
  showAmenities: z.boolean(),
  footer: z.enum(["split", "center"]),
  footerBackground: color,
  footerText: color,
});
export const saveDto = z.strictObject({ revision, design });
export const resetDto = z.strictObject({ revision, preset });

function light(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function readable(a: string, b: string) {
  const x = light(a),
    y = light(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) >= 4.5;
}
const clinical: Design = {
  preset: "CLINICAL_PREMIUM",
  primary: "#1E3A8A",
  secondary: "#1D4ED8",
  accent: "#60A5FA",
  background: "#F8FAFC",
  headingFont: "Plus Jakarta Sans",
  bodyFont: "Inter",
  headingSize: 48,
  bodySize: 16,
  header: "inline",
  alignment: "right",
  sticky: true,
  heading: "",
  description: "",
  logo: "",
  heroImage: "",
  radius: 16,
  spacing: 40,
  layout: "wide",
  directory: "grid",
  order: ["medicines", "amenities", "credentials", "visit"],
  showMedicines: true,
  showAmenities: true,
  footer: "split",
  footerBackground: "#172554",
  footerText: "#FFFFFF",
};
export const presets: Design[] = [
  clinical,
  {
    ...clinical,
    preset: "HOSPITAL_PROFESSIONAL",
    primary: "#102640",
    secondary: "#334155",
    accent: "#94A3B8",
    background: "#F1F5F9",
    headingFont: "Arial",
    header: "stacked",
    alignment: "left",
    radius: 4,
    layout: "compact",
    directory: "list",
    order: ["credentials", "visit", "medicines", "amenities"],
    footerBackground: "#0F172A",
  },
  {
    ...clinical,
    preset: "MODERN_TEAL",
    primary: "#115E59",
    secondary: "#0F766E",
    accent: "#2DD4BF",
    background: "#FFFFFF",
    headingFont: "Inter",
    alignment: "center",
    headingSize: 54,
    radius: 24,
    spacing: 48,
    footer: "center",
    footerBackground: "#134E4A",
  },
  {
    ...clinical,
    preset: "WELLNESS_GREEN",
    primary: "#064E3B",
    secondary: "#047857",
    accent: "#A7F3D0",
    background: "#ECFDF5",
    headingFont: "Georgia",
    bodySize: 18,
    radius: 30,
    layout: "reading",
    header: "stacked",
    alignment: "center",
    footer: "center",
    footerBackground: "#D1FAE5",
    footerText: "#064E3B",
  },
];
export function restore(row: {
  draft?: unknown;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  accentColor?: string | null;
  backgroundColor?: string | null;
  headingFont?: string | null;
  bodyFont?: string | null;
  borderRadius?: number | null;
  preset?: string | null;
}): Design {
  const saved = design.safeParse(row.draft);
  if (saved.success) return saved.data;
  const base = presets.find((p) => p.preset === row.preset) ?? clinical;
  const legacy = design.safeParse({
    ...base,
    primary: row.primaryColor ?? base.primary,
    secondary: row.secondaryColor ?? base.secondary,
    accent: row.accentColor ?? base.accent,
    background: row.backgroundColor ?? base.background,
    headingFont: row.headingFont ?? base.headingFont,
    bodyFont: row.bodyFont ?? base.bodyFont,
    radius: row.borderRadius ?? base.radius,
  });
  return legacy.success ? legacy.data : base;
}
