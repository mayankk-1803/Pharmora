import { PDFiumLibrary } from "@hyzyla/pdfium";
import sharp from "sharp";
import { z } from "zod";
import { InputError } from "../management/scope";
const unit = z.number().min(0).max(1);
export const masks = z
  .array(
    z.strictObject({
      x: unit,
      y: unit,
      w: unit.positive(),
      h: unit.positive(),
    }),
  )
  .max(32);
async function firstPage(bytes: Buffer) {
  const lib = await PDFiumLibrary.init();
  try {
    const doc = await lib.loadDocument(bytes);
    try {
      const page = doc.getPage(0);
      try {
        const { originalWidth: w, originalHeight: h } = page.getOriginalSize();
        if (!(w > 0 && h > 0 && w < 5000 && h < 5000))
          throw new InputError("photo", "Unsupported page size.");
        const bitmap = await page.render({
          scale: Math.min(3, 1600 / Math.max(w, h)),
          render: "bitmap",
          colorSpace: "RGBA",
          renderFormFields: false,
        });
        return await sharp(bitmap.data, {
          raw: { width: bitmap.width, height: bitmap.height, channels: 4 },
        })
          .png()
          .toBuffer();
      } finally {
        page.close();
      }
    } finally {
      doc.destroy();
    }
  } finally {
    lib.destroy();
  }
}
export async function derivative(
  bytes: Buffer,
  pdf: boolean,
  size: number,
  boxes: z.infer<typeof masks> = [],
) {
  const {
    data,
    info: { width, height },
  } = await sharp(pdf ? await firstPage(bytes) : bytes, {
    limitInputPixels: 25000000,
  })
    .rotate()
    .flatten({ background: "white" })
    .resize(size, size, { fit: "inside", withoutEnlargement: true })
    .removeAlpha()
    .toColourspace("srgb")
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (const { x, y, w, h } of boxes) {
    const left = Math.max(0, Math.floor(x * width) - 2),
      right = Math.min(width, Math.ceil((x + w) * width) + 2);
    for (
      let row = Math.max(0, Math.floor(y * height) - 2);
      row < Math.min(height, Math.ceil((y + h) * height) + 2);
      row++
    )
      data.fill(22, (row * width + left) * 3, (row * width + right) * 3);
  }
  const out = await sharp(data, { raw: { width, height, channels: 3 } })
    .webp({ quality: 84 })
    .toBuffer();
  return "data:image/webp;base64," + out.toString("base64");
}

export async function smallImage(src: string | null | undefined) {
  if (!src) return null;
  const bytes = Buffer.from(src.substring(src.indexOf(",") + 1), "base64");
  const result = await sharp(bytes)
    .resize(420, 420, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();
  return "data:image/webp;base64," + result.toString("base64");
}
