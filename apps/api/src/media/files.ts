import sharp from "sharp";
import { PDFDocument, PDFDict, PDFName, PDFArray, PDFObject } from "pdf-lib";
import { InputError } from "../management/scope";
export const imageLimit = 5 * 1024 * 1024,
  documentLimit = 10 * 1024 * 1024;
export type Upload = { originalname: string; mimetype: string; buffer: Buffer };
const formats: Record<string, string> = {
  png: "image/png",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  webp: "image/webp",
  pdf: "application/pdf",
};
const invalid = () =>
  new InputError("file", "Choose an intact file matching the allowed formats.");
async function pdf(data: Buffer) {
  if (
    !/^%PDF-(1\.[0-7]|2\.0)[\r\n]/.test(data.subarray(0, 10).toString()) ||
    !data.subarray(-1024).toString("latin1").trimEnd().endsWith("%%EOF")
  )
    throw invalid();
  const doc = await PDFDocument.load(data, {
    throwOnInvalidObject: true,
    updateMetadata: false,
  });
  if (!doc.getPageCount() || doc.getPageCount() > 200) throw invalid();
  let remaining = 100000;
  function inspectObject(obj: PDFObject, depth: number) {
    if (depth > 32 || --remaining < 0) throw invalid();
    if (obj instanceof PDFArray) {
      for (const child of obj.asArray()) inspectObject(child, depth + 1);
    }
    const dict = obj instanceof PDFDict ? obj : "dict" in obj ? obj.dict : null;
    if (dict instanceof PDFDict) {
      for (const [, child] of dict.entries()) inspectObject(child, depth + 1);
      for (const k of [
        "JS",
        "JavaScript",
        "OpenAction",
        "AA",
        "EmbeddedFiles",
        "Launch",
        "RichMedia",
        "XFA",
        "AcroForm",
        "A",
        "EF",
        "EmbeddedFile",
        "RichMediaContent",
        "Collection",
      ])
        if (dict.has(PDFName.of(k))) throw invalid();
      if (
        ["/JavaScript", "/Launch", "/SubmitForm"].includes(
          String(dict.get(PDFName.of("S"))),
        )
      )
        throw invalid();
    }
  }
  for (const [, obj] of doc.context.enumerateIndirectObjects())
    inspectObject(obj, 0);
}
export async function inspect(
  file: Upload,
  document: boolean,
  allowWebp = false,
  imageSize = 640,
) {
  if (!file?.buffer?.length) throw invalid();
  const { buffer: data, originalname, mimetype: mime } = file;
  if (data.length > (document ? documentLimit : imageLimit))
    throw new InputError("file", "File exceeds the allowed size.", 413);
  const ext = originalname.split(".").pop()?.toLowerCase() ?? "";
  if (
    !originalname.includes(".") ||
    !Object.hasOwn(formats, ext) ||
    formats[ext] !== mime ||
    (document ? !allowWebp && ext === "webp" : ext === "pdf")
  )
    throw invalid();
  const filename =
    originalname
      .slice(0, originalname.lastIndexOf("."))
      .replace(/[^\p{L}\p{N} _-]/gu, "_")
      .slice(0, 72) +
    "." +
    ext;
  try {
    if (ext === "pdf") {
      await pdf(data);
      return { data, filename, mime, ext };
    }
    const image = sharp(data, {
      limitInputPixels: 16000000,
      failOn: "warning",
    });
    const meta = await image.metadata();
    if (
      meta.format !== (ext === "jpg" ? "jpeg" : ext) ||
      !meta.width ||
      !meta.height ||
      Math.max(meta.width, meta.height) > 6000 ||
      (meta.pages ?? 1) > 1
    )
      throw invalid();
    const output = await image
      .timeout({ seconds: 10 })
      .rotate()
      .resize({
        width: document ? 4096 : imageSize,
        height: document ? 4096 : imageSize,
        fit: "inside",
        withoutEnlargement: true,
      })
      .toBuffer();
    if (output.length > (document ? documentLimit : imageLimit))
      throw invalid();
    return { data: output, mime, ext, filename };
  } catch {
    throw invalid();
  }
}
