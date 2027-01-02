import ExcelJS from "exceljs";
import { parse as csv } from "csv-parse/sync";
import { inflateRawSync } from "node:zlib";
import { zipSync } from "fflate";
import { access } from "node:fs/promises";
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
// Estimate small baseline tilt on a bounded thumbnail by maximizing row contrast.
async function prepare(image: sharp.Sharp) {
  const base = image
    .timeout({ seconds: 12 })
    .rotate()
    .flatten({ background: "white" })
    .greyscale();
  const {
    data,
    info: { width: w, height: h },
  } = await base
    .clone()
    .resize({
      width: 780,
      height: 780,
      fit: "inside",
      withoutEnlargement: true,
    })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const xs: number[] = [],
    ys: number[] = [];
  for (let y = Math.ceil(h * 0.05); y < h * 0.95; y += 2)
    for (let x = Math.ceil(w * 0.05); x < w * 0.95; x += 2)
      if (data[y * w + x] < 155) {
        xs.push(x);
        ys.push(y);
      }
  let best = 0,
    level = 0,
    tilt = 0;
  if (xs.length > 120 && xs.length < 50000)
    for (let i = -10; i <= 10; i++) {
      const bins = new Uint32Array(h + 180),
        slope = Math.tan((i * 0.4 * Math.PI) / 180);
      for (let j = 0; j < xs.length; j++)
        bins[80 + ys[j] + Math.round(xs[j] * slope)]++;
      const score = bins.reduce((v, b) => v + b * b, 0);
      if (!i) level = score;
      if (score > best) {
        best = score;
        tilt = i * 0.4;
      }
    }
  const oriented = await base.png().toBuffer({ resolveWithObject: true });
  const longest = Math.max(oriented.info.width, oriented.info.height);
  const result = sharp(oriented.data, { limitInputPixels: 16000000 }).timeout({
    seconds: 12,
  });
  if (level && best > level * 1.14 && tilt)
    result.rotate(tilt, { background: "white" });
  if (longest < 2200)
    result.resize({
      width: Math.min(2200, longest * 3),
      height: Math.min(2200, longest * 3),
      fit: "inside",
    });
  return result.greyscale().normalize().sharpen({ sigma: 1 }).png().toBuffer();
}
async function alternate(png: Buffer) {
  const {
    data,
    info: { width, height },
  } = await sharp(png)
    .timeout({ seconds: 10 })
    .resize({
      width: 2600,
      height: 3000,
      fit: "inside",
      withoutEnlargement: true,
    })
    .median(3)
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const mean = await sharp(data, { raw: { width, height, channels: 1 } })
    .blur(14)
    .greyscale()
    .raw()
    .toBuffer();
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      data[i] =
        x < width * 0.018 ||
        x > width * 0.982 ||
        y < height * 0.012 ||
        y > height * 0.988 ||
        data[i] > mean[i] - 12
          ? 255
          : 0;
    }
  return sharp(data, { raw: { width, height, channels: 1 } })
    .png()
    .toBuffer();
}
async function english() {
  const langPath = join(
    dirname(require.resolve("@tesseract.js-data/eng")),
    "4.0.0",
  );
  await access(join(langPath, "eng.traineddata.gz"));
  const pending = createWorker("eng", 1, {
    langPath,
    cacheMethod: "none",
    gzip: true,
    errorHandler: () => undefined,
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      pending,
      new Promise<never>((_, fail) => {
        timer = setTimeout(
          () => fail(new ScanFailure("initialization")),
          20000,
        );
      }),
    ]);
  } catch {
    void pending.then((w) => w.terminate()).catch(() => undefined);
    throw new ScanFailure("initialization");
  } finally {
    clearTimeout(timer);
  }
}
async function scan(
  bytes: Buffer,
  ext: string,
  progress: (n: number) => Promise<void>,
  credential?: { licence: boolean; phase?: (stage: Phase) => Promise<void> },
) {
  const lines: Line[] = [];
  const phase = credential?.phase;
  // Geometry is transient and never part of the stored scan results.
  const regions = new Map<string, { top: number; bottom: number }>();

  let worker: Awaited<ReturnType<typeof english>> | undefined;
  try {
    async function recognize(png: Buffer, mode: PSM, region = false) {
      if (!worker) {
        await phase?.("initializing");
        try {
          worker = await english();
        } catch {
          throw new ScanFailure("initialization");
        }
      }
      await phase?.(region ? "refining" : "reading");
      await worker.setParameters({
        tessedit_pageseg_mode: mode,
        preserve_interword_spaces: "1",
        user_defined_dpi: "300",
      });
      const lines: Line[] = [];
      let timer: ReturnType<typeof setTimeout> | undefined;
      const { data } = await Promise.race([
        worker.recognize(png, {}, { blocks: true, text: true }),
        new Promise<never>((_, fail) => {
          timer = setTimeout(() => fail(new ScanFailure("processing")), 45000);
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
            if (credential) {
              const text = line.text.trim();
              cells.splice(0, cells.length, text);
              if (credential.licence && !region && mode === PSM.AUTO) {
                const key = /\blicen[cs]e\s*(?:no|n0|number|#)/i.test(text)
                  ? "number"
                  : /\bforms?\b/i.test(text)
                    ? "category"
                    : "";
                if (key && !regions.has(key))
                  regions.set(key, { top: line.bbox.y0, bottom: line.bbox.y1 });
              }
              // Decorative flourishes often appear as words. Score only the complete matched span.
              if (credential.licence && !patientMarker.test(text)) {
                const words = line.words;
                const start = words.findIndex((w) => /^forms?$/i.test(w.text));
                if (start >= 0) {
                  const tail = words.slice(start);
                  const match = formPattern.exec(
                    tail.map((w) => w.text).join(" "),
                  );
                  if (match) {
                    const tokens = tail.slice(
                      0,
                      match[0].trim().split(/\s+/).length,
                    );
                    lines.push({
                      cells: [match[0]],
                      confidence: Math.floor(
                        Math.min(...tokens.map((w) => w.confidence)),
                      ),
                    });
                  }
                }
              }
            } else if (cells.length === 1)
              cells.splice(
                0,
                1,
                ...line.text.trim().split(/\s*[;,\t|]\s*|\s{2,}/),
              );
            if (lines.length >= (credential ? 500 : 102))
              throw reject("Split this scan into smaller files.");
            if (cells.length)
              lines.push({ cells, confidence: Math.round(line.confidence) });
          }
      return lines;
    }
    function quality(rows: Line[]) {
      if (credential)
        return rows.length
          ? credentialFields(rows, credential.licence).reduce(
              (n, h) => n + (h.confidence >= 85 ? 3 : 1),
              0,
            )
          : 0;
      return rows.filter((r) => r.cells.length > 1 && (r.confidence ?? 0) > 65)
        .length;
    }
    async function read(image: sharp.Sharp) {
      await phase?.("preparing");
      regions.clear();
      const png = await prepare(image);
      const first = await recognize(
        png,
        credential ? PSM.AUTO : PSM.SINGLE_BLOCK,
      );
      const score = quality(first);
      let chosen = first;
      if (score < (credential ? 15 : 2)) {
        try {
          await phase?.("preparing");
          const second = await recognize(
            await alternate(png),
            credential ? PSM.SPARSE_TEXT : PSM.AUTO,
          );
          if (
            !credential &&
            [...first, ...second].some((l) =>
              patientMarker.test(l.cells.join(" ")),
            )
          )
            throw reject("Remove patient information before uploading.");
          const secondScore = quality(second);
          // Keep independent credential candidates from both passes. Do not combine stock rows.
          if (credential && score && secondScore)
            chosen = [...first, ...second];
          else if (secondScore > score) chosen = second;
        } catch (e) {
          // Keep a usable first credential pass when optional enhancement fails.
          if (
            !credential ||
            !score ||
            (e instanceof ScanFailure && e.category === "sensitive")
          )
            throw e;
        }
      }
      if (credential?.licence) {
        const hits = chosen.length ? credentialFields(chosen, true) : [];
        const { width, height } = await sharp(png).metadata();
        // Bound retries to the header and the identifier row, with a broad fallback for missed labels.
        for (const key of ["category", "number"]) {
          if (hits.some((h) => h.key === key && h.confidence >= 85)) continue;
          const band = regions.get(key);
          const margin = band ? Math.ceil((band.bottom - band.top) * 0.42) : 0;
          const top = band
            ? Math.max(0, band.top - margin)
            : key === "category"
              ? 0
              : Math.floor(height * 0.23);
          const bottom = band
            ? Math.min(height, band.bottom + margin)
            : Math.floor(height * (key === "category" ? 0.4 : 0.7));
          if (bottom <= top) continue;
          try {
            const crop = await sharp(png)
              .extract({ left: 0, top, width, height: bottom - top })
              .resize({
                width: Math.min(3000, width * 2),
                height: 2200,
                fit: "inside",
              })
              .png()
              .toBuffer();
            const local = await recognize(
              crop,
              band ? PSM.SINGLE_LINE : PSM.SPARSE_TEXT,
              true,
            );
            if (!local.length) continue;
            // Screen every region before retaining identifiers. Do not merge unrelated row fragments.
            const extra = credentialFields(local, true);
            for (const item of extra.filter((x) => x.key === key))
              chosen.push({
                cells: [
                  key === "number" ? "Licence No: " + item.value : item.value,
                ],
                confidence: item.confidence,
              });
          } catch (e) {
            // A failed optional crop must not discard reliable full-page results.
            if (
              !hits.length ||
              (e instanceof ScanFailure && e.category === "sensitive")
            )
              throw e;
            break;
          }
        }
      }
      lines.push(...chosen);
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
          if (credential && (!pages || pages > 5))
            throw new ScanFailure("damaged");
          if (!pages || pages > 5)
            throw reject("Use one to five unencrypted scanned PDF pages.");
          for (let i = 0; i < pages; i++) {
            const page = doc.getPage(i);
            try {
              if (credential) {
                await phase?.("reading");
                let text = "";
                try {
                  text = page.getText();
                } catch {
                  /* Missing text layer. Continue with bounded rasterization. */
                }
                if (text.length > 120000) throw new ScanFailure("damaged");
                const native = text
                  .split(/\r?\n/)
                  .map((v) => v.trim())
                  .filter(Boolean)
                  .map((v) => ({ cells: [v], confidence: 100 }));
                if (native.length > 500) throw new ScanFailure("damaged");
                if (
                  quality(native) >= 6 &&
                  (!credential.licence ||
                    ["number", "category"].every((k) =>
                      credentialFields(native, true).some(
                        (h) => h.key === k && h.confidence >= 85,
                      ),
                    ))
                ) {
                  lines.push(...native);
                  await progress(Math.round((100 * (i + 1)) / pages));
                  continue;
                }
                if (native.length) lines.push(...native);
              }
              const { originalWidth: w, originalHeight: h } =
                page.getOriginalSize();
              if (!(w > 0 && h > 0 && w < 5000 && h < 5000)) throw reject();
              const bitmap = await page.render({
                scale: Math.min(4, 3400 / Math.max(w, h)),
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
            await progress(
              credential
                ? Math.round((100 * (i + 1)) / pages)
                : 10 + Math.round((45 * (i + 1)) / pages),
            );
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
    await worker?.terminate();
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
    if (lines.some((line) => patientMarker.test(line.cells.join(" "))))
      throw reject("Remove patient information before uploading.");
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

// Imports retain the broad document exclusion. Credentials separately screen patient labels and skip sensitive lines.
const patientMarker =
  /\b(patient(?:\s*(?:name|id|address|phone))?|prescription|uhid|diagnosis|aadhaar)\b|मरीज|रोगी/i;

export type Phase =
  "refining" | "preparing" | "initializing" | "reading" | "identifying";
export type CredHit = { key: string; value: string; confidence: number };
export class ScanFailure extends Error {
  constructor(
    readonly category:
      "sensitive" | "unreadable" | "initialization" | "damaged" | "processing",
  ) {
    super(category);
  }
}
function dateValue(input: string) {
  const value = input
    .replace(/(\d)(?:st|nd|rd|th)\b/gi, "$1")
    .replace(/[,./\s-]+/g, "-")
    .replace(/-$/, "");
  const parts = value.split("-");
  if (parts.length !== 3) return;
  const [d, m, y] = parts[0].length === 4 ? parts.reverse() : parts;
  const month = /^\d{1,2}$/.test(m)
    ? Number(m)
    : [
        "jan",
        "feb",
        "mar",
        "apr",
        "may",
        "jun",
        "jul",
        "aug",
        "sep",
        "oct",
        "nov",
        "dec",
      ].indexOf(m.slice(0, 3).toLowerCase()) + 1;
  if (!/^\d{4}$/.test(y) || !/^\d{1,2}$/.test(d) || !month) return;
  const iso = [y, String(month).padStart(2, "0"), d.padStart(2, "0")].join("-");
  return Number.isFinite(Date.parse(iso)) &&
    new Date(iso).toISOString().slice(0, 10) === iso
    ? iso
    : undefined;
}
const privateRecord =
  /\b(?:patient(?:'s)?\s*(?:name|id|address|phone|age|details|number)|patient\s*[:#]|prescription\s*(?:id|no\b|number|date|for\b|[:#])|uhid|diagnosis|aadh?aar)\b|मरीज|रोगी/i;
const formPattern =
  /\bforms?\s*(?:no\.?\s*)?[: -]*((?:20[BFG]?|21B?)\b(?:\s*(?:&|and|,|\/)\s*(?:form\s*)?(?:20[BFG]?|21B?)\b)*)(?!\s*(?:&|and|,|\/)\s*(?:form\s*)?\d)/i;
function credentialFields(lines: Line[], licence: boolean) {
  const rows = lines
    .flatMap((l) =>
      l.cells
        .join(" ")
        .normalize("NFKC")
        .split(
          /\s+(?=(?:date of issue|issue date|issued on|validity period|(?:drug )?licen[cs]e (?:no\.?|number)|expiry date|registration date)\s*[:–-])/i,
        )
        .map((text) => ({
          text: text.replace(/\s+/g, " ").trim(),
          score: l.confidence ?? 0,
        })),
    )
    .filter((x) => x.text);
  if (!rows.length) throw new ScanFailure("unreadable");
  if (
    privateRecord.test(rows.map((x) => x.text).join(" ")) ||
    rows.some((x) => /^(?:patient|prescription)\s*(?:[:#]|$)/i.test(x.text))
  )
    throw new ScanFailure("sensitive");
  const rules: Record<string, RegExp> = {
    number: licence
      ? /^(?:drug\s*)?l[i1l]cen[cs]e\s*(?:no\.?|n0\.?|number|#)\s*/i
      : /^(?:registration|regn?\.?)\s*(?:no\.?|n0\.?|number|#)\s*/i,
    authority:
      /^(?:issuing authority|licen[cs]ing authority|registration council|(?:state )?pharmacy council|registration authority|issued by)\b/i,
    name: licence
      ? /^(?:licen[cs]e holder|name of (?:the )?licen[cs]ee|licensee)\b/i
      : /^(?:(?:registered )?pharmacist name|name of (?:the )?(?:registered )?pharmacist|name(?=\s*[:–-]|$))\b/i,
    state: /^(?:issuing state|registration state)\b/i,
    issued: licence
      ? /^(?:date of [i1l]ssue|[i1l]ssue date|issued on)\b/i
      : /^(?:registration date|date of registration|registered on)\b/i,
    due: /^(?:valid until|expiry date|date of expiry|valid up\s*to|valid till|valid to|validity upto)\b/i,
    renewal:
      /^(?:renewal due date|renewal due on|next renewal date|retention due date|renewal date|date of next renewal)\b/i,
    validityPeriod: /^(?:validity period|valid from|period of validity)\b/i,
  };
  if (licence) {
    rules.establishment =
      /^(?:pharmacy name|establishment name|name of (?:the )?(?:firm|pharmacy|establishment))\b/i;
    rules.premises =
      /^(?:registered premises(?: address)?|premises address|address of (?:the )?premises)\b/i;
    rules.pharmacist =
      /^(?:registered pharmacist(?: name| registration no\.?)?|name of (?:the )?registered pharmacist)\b/i;
  } else rules.qualification = /^(?:professional )?qualification[s]?\b/i;
  const found: CredHit[] = [];
  const label = (v: string) =>
    Object.entries(rules).find(([, re]) => re.test(v));
  for (let i = 0; i < rows.length; i++) {
    const { text, score } = rows[i];
    if (
      !Number.isFinite(score) ||
      text.length > 800 ||
      /[<>\x00-\x1f]/.test(text) ||
      patientMarker.test(text)
    )
      continue;
    const form = licence && formPattern.exec(text);
    if (
      licence &&
      i < 12 &&
      /^(?=.{10,160}$)(?=.*\b(?:drug|pharmaceutical|medicines?)\b)[a-z &.,()-]+\blicen[cs]ing authority$/i.test(
        text,
      )
    ) {
      found.push({ key: "authority", value: text, confidence: score });
      continue;
    }
    if (licence && /^licen[cs]ing authority$/i.test(text) && i >= 12) continue;
    if (form) {
      found.push({
        key: "category",
        value: form[1]
          .toUpperCase()
          .match(/20[BFG]?|21B?/g)!
          .map((v) => "Form " + v)
          .join(" & ")
          .replaceAll(" & Form ", " & "),
        confidence: score,
      });
      continue;
    }
    if (!licence && /^[a-z .&]{3,90} pharmacy council$/i.test(text)) {
      found.push({ key: "authority", value: text, confidence: score });
      continue;
    }
    const match = label(text);
    if (!match) continue;
    const [key, re] = match;
    let value = text
        .replace(re, "")
        .replace(/^[\s:–#.-]+/, "")
        .trim(),
      confidence = score;
    for (
      let j = i + 1;
      j < rows.length &&
      j <= i + 2 &&
      (!value ||
        (key === "premises" &&
          (/[,;-]$/.test(value) ||
            /^(?:near|opposite|floor|sector|district|plot|block|road|street|pin code)\b/i.test(
              rows[j].text,
            ))));
      j++
    ) {
      const next = rows[j];
      if (
        label(next.text) ||
        /[:<>]|^form\b/i.test(next.text) ||
        patientMarker.test(next.text) ||
        !Number.isFinite(next.score)
      )
        break;
      value = (value + " " + next.text).trim();
      confidence = Math.min(confidence, next.score);
    }
    if (!value || value.length > (key === "premises" ? 250 : 120)) continue;
    if (key === "number") {
      const ids = value
        .split(/\s+(?:and|&)\s+|[,;]|\s+\/\s+(?=[a-z]+[-.]\w*\d)/i)
        .map((x) =>
          x
            .trim()
            .replace(/\s*([.-])\s*/g, "$1")
            .replace(/\s*\/\s*/g, " / "),
        );
      if (
        ids.every(
          (id) =>
            /^[a-z0-9][a-z0-9 ./-]{1,98}[a-z0-9]$/i.test(id) && /\d/.test(id),
        )
      )
        for (const id of ids)
          found.push({
            key,
            value: id,
            confidence:
              /\b(?:date|issued|form|pharmacist|registration|validity)\b/i.test(
                id,
              )
                ? Math.min(confidence, 70)
                : confidence,
          });
      continue;
    }
    if (key === "pharmacist") {
      const reg =
        /^(.+?)(?:,\s*R\.?\s*Ph\.?)?\s*\(\s*(?:reg(?:istration|n)?\.?)\s*(?:no\.?|number|#)\s*[:.-]?\s*([a-z0-9./-]{3,80})\s*\)$/i.exec(
          value,
        );
      if (reg && /\d/.test(reg[2])) {
        found.push(
          { key, value: reg[1].trim(), confidence },
          { key: "pharmacistRegistration", value: reg[2], confidence },
        );
      } else found.push({ key, value, confidence });
      continue;
    }
    if (key === "validityPeriod") {
      const [start, end] = value
        .replace(/^from\s+/i, "")
        .split(/\s+(?:to|until|till|through|–|-)\s+/i);
      const a = dateValue(start),
        b = end && dateValue(end);
      if (a && (end || /^valid from/i.test(text) || /^from\s/i.test(value)))
        found.push({ key: "validFrom", value: a, confidence });
      if (a && b && a <= b) found.push({ key: "due", value: b, confidence });
      continue;
    }
    if (["issued", "due", "renewal"].includes(key)) {
      const iso = dateValue(value);
      if (!iso) continue;
      value = iso;
    } else if (value.length < 2 || !/\p{L}/u.test(value)) continue;
    found.push({ key, value, confidence });
  }
  const unique = [
    ...new Map(
      found
        .sort((a, b) => a.confidence - b.confidence)
        .map((h) => [h.key + "|" + h.value, h]),
    ).values(),
  ];
  const multiple = unique.filter((h) => h.key === "number").length > 1;
  return unique.map((h) =>
    unique.some(
      (x) =>
        x !== h &&
        (x.key === h.key ||
          (["due", "renewal"].includes(x.key) &&
            ["due", "renewal"].includes(h.key))),
    ) ||
    (multiple && ["issued", "due", "renewal", "category"].includes(h.key))
      ? { ...h, confidence: Math.min(h.confidence, 70) }
      : h,
  );
}
export async function credentialSuggestions(
  bytes: Buffer,
  mime: string,
  licence: boolean,
  progress?: (n: number) => Promise<void>,
  phase?: (s: Phase) => Promise<void>,
) {
  const ext = Object.keys(types).find(
    (k) => ["png", "webp", "jpg", "pdf"].includes(k) && types[k].includes(mime),
  );
  if (!ext || bytes.length > 2 * limit) throw new ScanFailure("damaged");
  const lines = await scan(bytes, ext, progress ?? (async () => {}), {
    licence,
    phase,
  });
  await phase?.("identifying");
  return credentialFields(lines, licence);
}
