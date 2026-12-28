import { z } from "zod";
import type { QrSettings } from "../../../../packages/types/qr";
export const defaults: QrSettings = {
  foreground: "#10275A",
  background: "#FFFFFF",
  size: 1536,
  template: "clinical",
  layout: "centered",
  logo: "top",
  language: "en",
  border: "line",
  heading: "bold",
};
export function light(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
export const settings = z
  .strictObject({
    foreground: color,
    background: color,
    size: z.union([
      z.literal(1024),
      z.literal(1536),
      z.literal(2048),
      z.literal(3072),
    ]),
    template: z.enum(["clinical", "minimal", "branded"]),
    layout: z.enum(["centered", "split"]),
    logo: z.enum(["top", "bottom"]),
    language: z.enum(["en", "hi"]),
    border: z.enum(["none", "line", "double"]),
    heading: z.enum(["bold", "regular"]),
  })
  .refine(
    (s) =>
      light(s.background) >= 0.75 &&
      (light(s.background) + 0.05) / (light(s.foreground) + 0.05) >= 7,
    "Use a pale background and dark modules with at least 7:1 contrast.",
  );
export const save = z.strictObject({
  settings,
  revision: z.int().nonnegative(),
});
export const generate = z.strictObject({
  settings,
  stamp: z.string().regex(/^[0-9a-f]{64}$/),
});
export const formats = z.enum(["png", "svg", "pdf"]);
