import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import QRCode from "qrcode";
import { PDFDocument, PageSizes } from "pdf-lib";
import type { QrSettings } from "../../../../packages/types/qr";
import { light } from "./rules";
import { InputError } from "../management/scope";

export interface Identity {
  name: string;
  url: string;
  phone: string;
  email: string;
  logo?: string;
  primary: string;
  accent: string;
}
let fonts: Promise<void> | undefined;
async function register() {
  const decoder = createRequire(__filename)("wawoff2") as {
    decompress: (data: Buffer) => Promise<Uint8Array>;
  };
  for (const [family, subset, alias] of [
    ["inter", "latin", "StudioLatin"],
    ["noto-sans-devanagari", "devanagari", "StudioHindi"],
  ]) {
    for (const weight of [400, 700]) {
      const file = join(
        dirname(require.resolve("@fontsource/" + family)),
        "files",
        family + "-" + subset + "-" + weight + "-normal.woff2",
      );
      const data = await decoder.decompress(await readFile(file));
      if (!GlobalFonts.register(Buffer.from(data), alias + weight))
        throw Error("Poster typeface unavailable");
    }
  }
}
// Use the same integer module grid in the raster downloads and the printed poster.
export function symbol(url: string, s: QrSettings) {
  const { modules } = QRCode.create(url, { errorCorrectionLevel: "H" });
  const count = modules.size,
    margin = 5;
  function draw(size: number) {
    const canvas = createCanvas(size, size),
      ctx = canvas.getContext("2d");
    const scale = Math.floor(size / (count + 2 * margin)),
      offset = Math.floor((size - count * scale) / 2);
    if (scale < 2)
      throw new InputError(
        "url",
        "The public address is too long for a clear code.",
      );
    ctx.fillStyle = s.background;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = s.foreground;
    for (let y = 0; y < count; y++)
      for (let x = 0; x < count; x++)
        if (modules.get(y, x))
          ctx.fillRect(offset + x * scale, offset + y * scale, scale, scale);
    return canvas;
  }
  async function svg() {
    return Buffer.from(
      await QRCode.toString(url, {
        type: "svg",
        width: s.size,
        margin,
        errorCorrectionLevel: "H",
        color: { dark: s.foreground, light: s.background },
      }),
    );
  }
  return { draw, svg };
}

export async function poster(
  p: Identity,
  s: QrSettings,
  code: ReturnType<typeof symbol>,
  print: boolean,
) {
  await (fonts ??= register());
  const width = print ? 2480 : 840,
    height = print ? 3508 : 1188,
    scale = width / 840;
  const canvas = createCanvas(width, height),
    c = canvas.getContext("2d");
  c.scale(scale, scale);
  const plain = s.template === "minimal",
    branded = s.template === "branded",
    split = s.layout === "split";
  const brand = plain ? "#000000" : branded ? p.primary : "#713B85";
  const accent = plain ? "#000000" : branded ? p.accent : "#D8B4FE";
  const ink = plain ? "#000000" : "#24172E",
    onBrand = light(brand) > 0.179 ? "#000000" : "#FFFFFF";
  const hi = s.language === "hi",
    weight = s.heading === "bold" ? 700 : 400;
  c.fillStyle = "#FFFFFF";
  c.fillRect(0, 0, 840, 1190);
  if (s.border !== "none") {
    c.strokeStyle = brand;
    c.lineWidth = 3;
    c.strokeRect(32, 32, 776, 1124);
    if (s.border === "double") {
      c.lineWidth = 1;
      c.strokeRect(40, 40, 760, 1108);
    }
  }
  if (!plain) {
    c.fillStyle = brand;
    c.beginPath();
    c.roundRect(54, 54, 732, branded ? 254 : 236, 24);
    c.fill();
    c.fillStyle = accent;
    if (branded) {
      c.fillRect(54, 337, 9, 524);
      c.fillRect(777, 337, 9, 524);
    } else {
      c.beginPath();
      c.roundRect(344, 304, 152, 7, 4);
      c.fill();
    }
  } else {
    c.fillStyle = ink;
    c.fillRect(90, 290, 660, 2);
  }
  function text(
    value: string,
    x: number,
    y: number,
    max: number,
    size: number,
    fill: string,
    bold = 400,
    lines = 1,
  ) {
    c.fillStyle = fill;
    c.textAlign = "center";
    c.textBaseline = "middle";
    const original = value
      .replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, " ")
      .trim();
    let group: string[] = [];
    for (; size >= 12; size--) {
      c.font =
        bold + " " + size + "px StudioLatin" + bold + ", StudioHindi" + bold;
      group = [""];
      const pieces = original.split(/(\s+|(?<=[./-]))/u);
      for (const word of pieces) {
        const last = group.length - 1;
        if (group[last] && c.measureText(group[last] + word).width > max)
          group.push(word.trimStart());
        else group[last] += word;
      }
      if (
        group.length <= lines &&
        group.every((line) => c.measureText(line).width <= max)
      )
        break;
    }
    if (size < 12) {
      group = [original];
      size = 12;
    }
    group.forEach((line, i) =>
      c.fillText(
        line.trim(),
        x,
        y + (i - (group.length - 1) / 2) * size * 1.25,
        max,
      ),
    );
  }
  const top = !!p.logo && s.logo === "top";
  if (p.logo) {
    const logo = await loadImage(Buffer.from(p.logo.split(",")[1], "base64"));
    const y = top ? 117 : 1063,
      x = top ? 420 : 134,
      ratio = 72 / Math.max(logo.width, logo.height);
    c.fillStyle = "#FFFFFF";
    c.beginPath();
    c.roundRect(x - 43, y - 43, 86, 86, 16);
    c.fill();
    c.drawImage(
      logo,
      x - (logo.width * ratio) / 2,
      y - (logo.height * ratio) / 2,
      logo.width * ratio,
      logo.height * ratio,
    );
  }
  text(
    p.name,
    420,
    top ? 218 : 174,
    660,
    top ? 39 : 48,
    plain ? ink : onBrand,
    weight,
    top ? 2 : 3,
  );
  const qrWidth = split ? 396 : 474;
  const qr = code.draw(Math.round(qrWidth * scale));
  c.save();
  c.resetTransform();
  c.imageSmoothingEnabled = false;
  c.drawImage(
    qr,
    Math.round((split ? 82 : 183) * scale),
    Math.round((split ? 382 : 335) * scale),
  );
  c.restore();
  const instruction = hi
    ? "फ़ार्मेसी की जानकारी और दवाओं की उपलब्धता देखने के लिए स्कैन करें।"
    : "Scan to view pharmacy information and medicine availability.";
  text(
    instruction,
    split ? 626 : 420,
    split ? 582 : 874,
    split ? 242 : 670,
    split ? 28 : 30,
    ink,
    weight,
    split ? 7 : 2,
  );
  text(p.url, 420, split ? 867 : 966, 674, 22, ink, 700, 2);
  const bottom = !!p.logo && !top;
  c.fillStyle = accent;
  c.fillRect(88, 1006, 664, 3);
  text(p.phone, bottom ? 476 : 420, 1048, bottom ? 520 : 660, 26, ink, 700);
  text(p.email, bottom ? 476 : 420, 1090, bottom ? 520 : 660, 20, ink);
  const png = await canvas.encode("png");
  if (!print) return png;
  const pdf = await PDFDocument.create();
  const page = pdf.addPage(PageSizes.A4);
  page.drawImage(await pdf.embedPng(png), {
    x: 0,
    y: 0,
    width: page.getWidth(),
    height: page.getHeight(),
  });
  return Buffer.from(await pdf.save());
}
