// A small seamless noise tile is shared by the moving smoke and the ink arrival field.
type Point = { x: number; y: number };
let tile: Float32Array | undefined;
function noiseTile() {
  if (tile) return tile;
  const pixels = new Float32Array(256 * 256);
  for (let n = 4, weight = 0.54; n <= 256; n *= 2, weight *= 0.56) {
    const grid = Float32Array.from(
      { length: n * n },
      () => Math.random() * 2 - 1,
    );
    for (let y = 0; y < 256; y++) {
      const v = (y * n) / 256,
        j = Math.floor(v),
        a = smooth(v - j),
        row = j * n,
        next = ((j + 1) % n) * n;
      for (let x = 0; x < 256; x++) {
        const u = (x * n) / 256,
          i = Math.floor(u),
          b = smooth(u - i),
          k = (i + 1) % n;
        pixels[y * 256 + x] +=
          weight *
          ((1 - a) * (grid[row + i] * (1 - b) + grid[row + k] * b) +
            a * (grid[next + i] * (1 - b) + grid[next + k] * b));
      }
    }
  }
  tile = pixels;
  return pixels;
}
function smooth(x: number) {
  return x * x * (3 - 2 * x);
}
function clamp(x: number) {
  return Math.min(1, Math.max(0, x));
}
function field(point: Point, ink: boolean) {
  const low = (navigator.hardwareConcurrency || 4) <= 4;
  const scale = Math.min(
    1,
    (ink ? (low ? 260 : 400) : low ? 240 : 420) /
      Math.max(innerWidth, innerHeight),
  );
  const w = Math.ceil(innerWidth * scale),
    h = Math.ceil(innerHeight * scale);
  const noise = noiseTile(),
    at = (x: number, y: number) => noise[((y & 255) << 8) + (x & 255)];
  const arrival = new Float32Array(w * h),
    warp = new Float32Array(w * h);
  const ox = point.x * scale,
    oy = point.y * scale;
  const range = Math.max(
    1,
    Math.hypot(Math.max(ox, w - ox), Math.max(oy, h - oy)),
  );
  let max = 0;
  const seed = Math.random() * 255;
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      const u = (x * 300) / range + seed,
        v = (y * 300) / range;
      const a = at(u, v),
        b = at(v + 71, u - 43);
      const curl = at(u + 54 * b, v + 46 * a);
      const hair = at(u * 2 + curl * 36, v * 2 + b * 24);
      const d = Math.hypot(x - ox, y - oy) / range;
      const veins = 1 - Math.abs(hair + 0.4 * curl);
      const edge = ink
        ? 0.52 * curl + 0.25 * a - 0.38 * veins ** 8
        : 0.42 * a + 0.44 * curl + 0.14 * hair;
      arrival[i] = d * Math.max(0.33, 1 + edge);
      warp[i] = curl;
      max = Math.max(max, arrival[i]);
    }
  return { w, h, arrival, warp, max: Math.max(0.01, max), at };
}
// One alpha atlas lets the compositor reveal the actual next theme snapshot.
export function inkMask(point: Point) {
  const { w, h, arrival, max } = field(point, true);
  const frames = 48,
    columns = 8,
    rows = frames / columns;
  const canvas = document.createElement("canvas");
  canvas.width = w * columns;
  canvas.height = h * rows;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const image = ctx.createImageData(w, h);
  const frameset: Keyframe[] = [];
  for (let f = 0; f < frames; f++) {
    const x = f % columns,
      y = Math.floor(f / columns);
    const head = (max + 0.035) * (1 - (1 - f / (frames - 1)) ** 1.65);
    for (let i = 0; i < arrival.length; i++)
      image.data[4 * i + 3] = 255 * clamp((head - arrival[i]) / 0.025);
    ctx.putImageData(image, x * w, y * h);
    frameset.push({
      maskPosition:
        (x * 100) / (columns - 1) + "% " + (y * 100) / (rows - 1) + "%",
      easing: "steps(1,end)",
    });
  }
  const url = canvas.toDataURL();
  canvas.width = canvas.height = 0;
  return { url, frameset, size: columns * 100 + "% " + rows * 100 + "%" };
}
export function smokeField(
  canvas: HTMLCanvasElement,
  point: Point,
  source: Element,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { w, h, arrival, warp, max, at } = field(point, false);
  canvas.width = w;
  canvas.height = h;
  const probe = document.createElement("i");
  probe.className = "dark";
  probe.style.position = "fixed";
  const brand = getComputedStyle(
    source.closest("[data-site]") ?? document.documentElement,
  ).getPropertyValue("--brand");
  probe.style.setProperty("--smoke-accent", brand);
  document.body.append(probe);
  const rgb = (color: string) => {
    probe.style.backgroundColor = color;
    ctx.fillStyle = getComputedStyle(probe).backgroundColor;
    ctx.fillRect(0, 0, 1, 1);
    return ctx.getImageData(0, 0, 1, 1).data;
  };
  const dark = rgb("var(--background)"),
    light = rgb("var(--muted)"),
    accent = rgb(
      "color-mix(in srgb,var(--background) 70%,var(--smoke-accent))",
    );
  probe.remove();
  const frame = ctx.createImageData(w, h),
    data = frame.data;
  return (p: number, time: number, exit = false) => {
    const head = (max + 0.68) * (1 - (1 - p) ** 1.38) - 0.3;
    for (let y = 0, i = 0; y < h; y++)
      for (let x = 0; x < w; x++, i++) {
        const j = i * 4;
        const d = exit ? max - arrival[i] : arrival[i];
        const a = at(x + warp[i] * 45 + time * 21, y + time * 63);
        const b = at(
          y * 1.6 + time * 48 + a * 48,
          x * 1.65 + time * 12 + warp[i] * 41,
        );
        const plume = 0.6 * a + 0.4 * b;
        const t = clamp(
          (head - d + 0.19 + plume * 0.24 * Math.min(1, p * 5)) / 0.39,
        );
        const alpha = exit ? 1 - smooth(t) : smooth(t);
        data[j + 3] =
          255 * (p === 1 ? (exit ? 0 : 1) : p === 0 ? (exit ? 1 : 0) : alpha);
        if (!data[j + 3]) continue;
        const mist = clamp(0.23 + plume * 0.62 + warp[i] * 0.18),
          tint = clamp(0.16 + b * 0.48);
        for (let c = 0; c < 3; c++)
          data[j + c] =
            dark[c] +
            mist * (light[c] - dark[c]) +
            tint * (accent[c] - dark[c]);
      }
    ctx.putImageData(frame, 0, 0);
  };
}
