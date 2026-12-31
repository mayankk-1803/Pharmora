import ExcelJS from "exceljs";
import { parse as csv } from "csv-parse/sync";
import { inflateRawSync } from "node:zlib";
import { zipSync } from "fflate";
import { dirname, join } from "node:path";
import sharp from "sharp";
import { createWorker, PSM } from "tesseract.js";
import { PDFiumLibrary } from "@hyzyla/pdfium";
import { inspect, type Upload } from "../media/files";
import { InputError } from "../management/scope";
import type { Line } from "../../../../packages/types/imports";

export const limit = 5 * 1024 * 1024;
const reject = (
  msg = "Unsupported or unreadable document. Use the template or a clear scan.",
) => new InputError("file", msg);
const types: Record<string, string[]> = {
  xlsx: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  csv: ["text/csv", "text/plain", "application/vnd.ms-excel"],
  jpg: ["image/jpeg"],
  jpeg: ["image/jpeg"],
  png: ["image/png"],
  webp: ["image/webp"],
  pdf: ["application/pdf"],
};
export function format(file: Upload) {
  if (!file?.buffer?.length || file.buffer.length > limit)
    throw reject("Choose a nonempty file up to 5 MB.");
  const ext =
    /\.([a-z0-9]+)$/i.exec(file.originalname)?.[1].toLowerCase() ?? "";
  if (!Object.hasOwn(types, ext) || !types[ext].includes(file.mimetype))
    throw reject();
  const bytes = file.buffer,
    head = bytes.subarray(0, 12).toString("latin1");
  const valid: Record<string, boolean> = {
    xlsx: head.startsWith("PK\x03\x04"),
    pdf: head.startsWith("%PDF-"),
    png: head.startsWith("\x89PNG\r\n\x1a\n"),
    jpg: head.startsWith("\xff\xd8\xff"),
    jpeg: head.startsWith("\xff\xd8\xff"),
    webp: head.startsWith("RIFF") && head.endsWith("WEBP"),
    csv:
      !bytes.includes(0) &&
      !head.startsWith("PK\x03") &&
      !head.startsWith("%PDF"),
  };
  if (!valid[ext]) throw reject();
  if (ext === "csv") {
    try {
      new TextDecoder("utf8", { fatal: true }).decode(bytes);
    } catch {
      throw reject("Save the CSV in UTF-8 and retry.");
    }
  }
  return ext;
}
// Repack only bounded XML entries. Never hand the original ZIP to the workbook parser.
function workbook(data: Buffer) {
  const end = data.lastIndexOf(Buffer.from("PK\x05\x06", "latin1"));
  if (end < 0 || end + 22 !== data.length) throw reject();
  let offset = data.readUInt32LE(end + 16),
    remaining = 12 * 1024 * 1024;
  const count = data.readUInt16LE(end + 10);
  if (
    !count ||
    count > 200 ||
    offset + data.readUInt32LE(end + 12) !== end ||
    data.readUInt32LE(end + 4) !== 0 ||
    data.readUInt16LE(end + 8) !== count
  )
    throw reject();
  const files: Record<string, Uint8Array> = Object.create(null);
  for (let i = 0; i < count; i++) {
    if (
      offset + 46 > end ||
      data.readUInt32LE(offset) !== 0x02014b50 ||
      data.readUInt16LE(offset + 8) & 1
    )
      throw reject();
    const method = data.readUInt16LE(offset + 10),
      length = data.readUInt32LE(offset + 20),
      size = data.readUInt32LE(offset + 24),
      n = data.readUInt16LE(offset + 28),
      local = data.readUInt32LE(offset + 42);
    const name = data.toString("utf8", offset + 46, offset + 46 + n);
    offset +=
      46 + n + data.readUInt16LE(offset + 30) + data.readUInt16LE(offset + 32);
    if (
      !/^[a-zA-Z0-9_\[\].\-/]+$/.test(name) ||
      name.includes("..") ||
      name.startsWith("/") ||
      files[name] ||
      ![0, 8].includes(method) ||
      size > remaining ||
      local + 30 > data.readUInt32LE(end + 16) ||
      data.readUInt32LE(local) !== 0x04034b50
    )
      throw reject();
    if (
      offset > end ||
      data.readUInt16LE(local + 6) & 1 ||
      data.readUInt16LE(local + 8) !== method ||
      data.readUInt16LE(local + 26) !== n ||
      data.toString("utf8", local + 30, local + 30 + n) !== name
    )
      throw reject();
    if (name.endsWith("/")) continue;
    if (
      !/\.(xml|rels)$/i.test(name) ||
      /externalLinks|embeddings|activeX|macrosheets/i.test(name)
    )
      throw reject(
        "Use a plain workbook without embedded objects, macros or external links.",
      );
    const start =
      local +
      30 +
      data.readUInt16LE(local + 26) +
      data.readUInt16LE(local + 28);
    if (start + length > data.readUInt32LE(end + 16)) throw reject();
    const raw = data.subarray(start, start + length);
    const xml =
      method === 8 ? inflateRawSync(raw, { maxOutputLength: size + 1 }) : raw;
    if (xml.length !== size) throw reject();
    remaining -= size;
    let content = new TextDecoder("utf8", { fatal: true }).decode(xml);
    // ExcelJS expects unprefixed SpreadsheetML element names. Normalize only
    // the declared root namespace, before the XML safety and dimension checks.
    const prefix =
      /<([A-Za-z_]\w*):\w+\b[^>]*?\sxmlns:\1=["']http:\/\/schemas\.openxmlformats\.org\/spreadsheetml\/2006\/main["']/.exec(
        content,
      )?.[1];
    if (prefix && prefix.length <= 32)
      content = content.replace(
        new RegExp("(<\\/?)" + prefix + ":", "g"),
        "$1",
      );
    if (
      /\0|<!DOCTYPE|<!ENTITY|macroEnabled|vbaProject|<(?:\w+:)?(?:mergeCell|hyperlink|oleObject|externalReference)\b|TargetMode\s*=\s*["']External|<(?:\w+:)?f(?:\s|\/|>)/i.test(
        content,
      )
    )
      throw reject(
        "Remove merged cells, formulas, macros and external links. Paste values only.",
      );
    if (
      /^xl\/worksheets\/sheet\d+\.xml$/.test(name) &&
      ((content.match(/<c\b/g)?.length ?? 0) > 4040 ||
        (content.match(/<row\b/g)?.length ?? 0) > 101 ||
        /<(?:row|c)\b[^>]*\br="(?:[A-Z]{3,}\d+|[A-Z]*\d{4,})"/.test(content))
    )
      throw reject("Use up to 100 data rows and 40 columns.");
    files[name] = Buffer.from(content);
  }
  if (
    offset !== end ||
    !files["xl/workbook.xml"] ||
    !files["[Content_Types].xml"]
  )
    throw reject();
  return Buffer.from(zipSync(files, { level: 0 }));
}
async function excel(bytes: Buffer) {
  const book = new ExcelJS.Workbook();
  const sanitized = workbook(bytes);
  await book.xlsx.load(
    sanitized.buffer.slice(
      sanitized.byteOffset,
      sanitized.byteOffset + sanitized.byteLength,
    ),
  );
  if (book.worksheets.length !== 1)
    throw reject("Upload one worksheet at a time.");
  const sheet = book.worksheets[0],
    lines: Line[] = [];
  if (sheet.rowCount > 101 || sheet.columnCount > 40)
    throw reject("Use up to 100 data rows and 40 columns.");
  if (sheet.state === "veryHidden" || sheet.state === "hidden")
    throw reject("Unhide the worksheet before upload.");
  sheet.eachRow((row) => {
    if (row.hidden)
      throw new InputError("Row " + row.number, "Remove hidden rows.");
    const cells: string[] = [];
    row.eachCell({ includeEmpty: true }, (cell, i) => {
      const v = cell.value;
      if (v instanceof Date) {
        // Preserve month precision for expiry cells displayed as MM/YYYY.
        const monthOnly = /^(?:m{1,4}[- /]y{2,4}|y{2,4}[- /]m{1,4})$/i.test(
          cell.numFmt,
        );
        cells[i - 1] = v.toISOString().slice(0, monthOnly ? 7 : 10);
      } else if (v === null || typeof v === "number" || typeof v === "string")
        cells[i - 1] = String(v ?? "");
      else
        throw new InputError(
          cell.address,
          "Use plain text, numbers or dates only.",
        );
    });
    lines.push({ cells, sourceRow: row.number });
  });
  return lines;
}
async function scan(
  bytes: Buffer,
  ext: string,
  progress: (n: number) => Promise<void>,
) {
  const lines: Line[] = [];
  const worker = await createWorker("eng", 1, {
    langPath: join(dirname(require.resolve("@tesseract.js-data/eng")), "4.0.0"),
    cacheMethod: "none",
    gzip: true,
    errorHandler: () => undefined,
  });
  try {
    await worker.setParameters({
      tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
      preserve_interword_spaces: "1",
    });
    async function read(image: sharp.Sharp) {
      const png = await image
        .timeout({ seconds: 10 })
        .rotate()
        .resize({ width: 2600, height: 3000, fit: "inside" })
        .flatten({ background: "white" })
        .greyscale()
        .normalize()
        .sharpen()
        .png()
        .toBuffer();
      let timer: ReturnType<typeof setTimeout> | undefined;
      const { data } = await Promise.race([
        worker.recognize(png, {}, { blocks: true, text: true }),
        new Promise<never>((_, fail) => {
          timer = setTimeout(() => fail(reject()), 45000);
        }),
      ]).finally(() => clearTimeout(timer));
      for (const block of data.blocks ?? [])
        for (const paragraph of block.paragraphs)
          for (const line of paragraph.lines) {
            const cells: string[] = [];
            let right = -1;
            for (const w of line.words) {
              if (
                right < 0 ||
                w.bbox.x0 - right > Math.max(12, (w.bbox.y1 - w.bbox.y0) * 0.85)
              )
                cells.push(w.text);
              else cells[cells.length - 1] += " " + w.text;
              right = w.bbox.x1;
            }
            if (cells.length === 1)
              cells.splice(
                0,
                1,
                ...line.text.trim().split(/\s*[;,\t|]\s*|\s{2,}/),
              );
            if (lines.length > 101)
              throw reject("Split this scan into smaller files.");
            if (cells.length)
              lines.push({ cells, confidence: Math.round(line.confidence) });
          }
    }
    if (ext === "pdf") {
      await inspect(
        {
          originalname: "scan.pdf",
          mimetype: "application/pdf",
          buffer: bytes,
        },
        true,
      );
      const lib = await PDFiumLibrary.init();
      try {
        const doc = await lib.loadDocument(bytes);
        try {
          const pages = doc.getPageCount();
          if (!pages || pages > 5)
            throw reject("Use one to five unencrypted scanned PDF pages.");
          for (let i = 0; i < pages; i++) {
            const page = doc.getPage(i);
            try {
              const { originalWidth: w, originalHeight: h } =
                page.getOriginalSize();
              if (!(w > 0 && h > 0 && w < 5000 && h < 5000)) throw reject();
              const bitmap = await page.render({
                scale: Math.min(3, 2800 / Math.max(w, h)),
                render: "bitmap",
                colorSpace: "RGBA",
                renderFormFields: false,
              });
              await read(
                sharp(bitmap.data, {
                  raw: {
                    width: bitmap.width,
                    height: bitmap.height,
                    channels: 4,
                  },
                }),
              );
            } finally {
              page.close();
            }
            await progress(10 + Math.round((45 * (i + 1)) / pages));
          }
        } finally {
          doc.destroy();
        }
      } finally {
        lib.destroy();
      }
    } else {
      const image = sharp(bytes, {
        limitInputPixels: 16000000,
        failOn: "warning",
      });
      const meta = await image.metadata();
      if (
        meta.format !== (ext === "jpg" ? "jpeg" : ext) ||
        (meta.pages ?? 1) !== 1
      )
        throw reject();
      await read(image);
    }
  } finally {
    await worker.terminate();
  }
  return lines;
}
export async function extract(
  bytes: Buffer,
  ext: string,
  progress: (n: number) => Promise<void>,
) {
  try {
    let lines: Line[];
    if (ext === "xlsx") lines = await excel(bytes);
    else if (ext === "csv") {
      const raw = new TextDecoder("utf8", { fatal: true }).decode(bytes);
      if (raw.length > 500000)
        throw reject("Split the CSV into smaller files.");
      const first = raw.split(/\r?\n/, 1)[0];
      const delimiter = [",", ";", "\t"].sort(
        (a, b) => first.split(b).length - first.split(a).length,
      )[0];

      const rows = csv(raw, {
        delimiter,
        bom: true,
        skip_empty_lines: true,
        max_record_size: 16000,
        to: 102,
      }) as string[][];
      lines = rows.map((cells) => ({ cells }));
    } else lines = await scan(bytes, ext, progress);
    lines = lines.filter((l) => l.cells.some((c) => c.trim()));
    if (!lines.length || lines.every((l) => l.cells.length < 2))
      throw reject(
        "No readable table detected. Use the spreadsheet template or a clearer scan.",
      );
    if (
      lines.length > 101 ||
      lines.some(
        (l) =>
          l.cells.length > 40 ||
          l.cells.some(
            (c) =>
              c.length > 600 ||
              /^[\s\u200b-\u200f]*[=+@]|^\s*-\D|[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(
                c,
              ),
          ),
      )
    )
      throw reject(
        "Use plain values only, up to 100 rows, 40 columns and 600 characters per cell.",
      );
    if (Buffer.byteLength(JSON.stringify(lines)) > 500000)
      throw reject("Split this sheet into smaller files.");
    return lines;
  } catch (e) {
    if (e instanceof InputError) throw e;
    if (ext === "xlsx")
      throw reject(
        "Cannot read Excel data. Save one visible sheet as XLSX with plain values or export UTF-8 CSV.",
      );
    throw reject();
  }
}
