import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
import { validateHours, completion } from "../src/management/profile";
import {
  validateRecord,
  normalized,
  indicator,
  querySchema,
  windowDates,
} from "../src/management/rules";
import { inspect, imageLimit, documentLimit } from "../src/media/files";
import { days } from "../src/onboarding/dto";
import { setup } from "../src/dashboard/service";
const day = { opens: "09:00", closes: "18:00" },
  overnight = { opens: "22:00", closes: "03:00" };
const week = days.map((dayName) => ({
  day: dayName,
  mode: "OPEN",
  intervals: [day],
}));
test("wraparound overnight and adjacent intervals", () => {
  const copy = structuredClone(week);
  copy[6].intervals.push(overnight);
  expect(validateHours(copy)).toEqual(copy);
  copy[0].intervals.push({ opens: "03:00", closes: "09:00" });
  expect(validateHours(copy)).toEqual(copy);
  copy[0].intervals[1].opens = "02:59";
  expect(() => validateHours(copy)).toThrow();
});
test.each([
  { mode: "CLOSED" },
  { mode: "ALL_DAY" },
  { intervals: [] },
  { intervals: [day, day] },
  { intervals: [{ ...day, opens: "18:00" }] },
  { intervals: [{ ...day, opens: "25:00" }] },
  { intervals: [overnight, { opens: "23:30", closes: "01:00" }] },
  { day: "Sunday" },
])("reject inconsistent day %j", (patch) => {
  expect(() =>
    validateHours([{ ...week[0], ...patch }, ...week.slice(1)]),
  ).toThrow();
});
test("missing fields and optional details", () => {
  const c = completion({ name: "Example" });
  expect(c.completed).toBe(1);
  expect(c.missing).toContain("city");
  expect(c.missing).not.toContain("landmark");
});
test("setup explicitly counts two additional requirements", () => {
  expect(setup(true, true, true)).toMatchObject({
    total: 6,
    completed: 6,
    percentage: 100,
  });
});
const base = {
  name: "Example",
  number: "Reg/12",
  authority: "Council",
  category: "Other",
};
test.each([
  { number: " " },
  { name: "" },
  { validity: "EXPIRY" },
  { validity: "RENEWAL" },
  { validity: "UNKNOWN", due: "2030-01-01" },
  { issued: "2025-02-29" },
  { issued: "2026-01-01", due: "2025-01-01", validity: "EXPIRY" },
  { status: "ARCHIVED" },
  { tenantId: "x" },
  { number: { $ne: "" } },
  { name: "<script>" },
])("reject invalid licence %j", (patch) =>
  expect(() => validateRecord("licences", { ...base, ...patch })).toThrow(),
);
test.each([
  { authority: "" },
  { phone: "100" },
  { start: "2026-02-01", end: "2025-03-01" },
  { email: "bad" },
  { primary: true },
  { status: "CANCELLED" },
])("reject invalid association %j", (patch) =>
  expect(() => validateRecord("pharmacists", { ...base, ...patch })).toThrow(),
);
test("normalization preserves punctuation and handles regional scripts", () => {
  expect(normalized(" र/ ab-12 ")).toBe("र/AB-12");
});
const w = windowDates("Asia/Kolkata", 30, new Date("2026-01-31T18:30:00Z"));
test("pharmacy day uses local midnight", () =>
  expect(w).toEqual({ today: "2026-02-01", until: "2026-03-03" }));
test.each([
  ["2026-01-31", "Passed"],
  ["2026-02-01", "Soon"],
  ["2026-03-03", "Soon"],
  ["2026-03-04", "Upcoming"],
  ["", "Unknown"],
])("indicator at %s", (due, status) =>
  expect(indicator({ validity: due ? "RENEWAL" : "UNKNOWN", due }, w)).toBe(
    status,
  ),
);
test("unspecified is distinct from unknown", () =>
  expect(indicator({ validity: "NONE" }, w)).toBe("Unspecified"));
test.each([
  { limit: "101" },
  { page: "0" },
  { sortBy: "__proto__" },
  { search: { $regex: "." } },
  { archived: "anything" },
])("invalid list options %j", (q) =>
  expect(querySchema.safeParse(q).success).toBe(false),
);
test.each(["png", "jpeg", "webp"] as const)(
  "accept and strip metadata %s",
  async (fmt) => {
    const buffer = await sharp({
      create: { width: 800, height: 400, channels: 3, background: "blue" },
    })
      .toFormat(fmt)
      .withMetadata()
      .toBuffer();
    const result = await inspect(
      { buffer, originalname: "demo." + fmt, mimetype: "image/" + fmt },
      false,
    );
    const meta = await sharp(result.data).metadata();
    expect(meta.width).toBe(640);
    expect(meta.height).toBe(320);
    expect(meta.exif).toBeUndefined();
  },
);
test.each([
  [".svg", "image/svg+xml", "<svg>"],
  [".png", "image/png", "<html>"],
  [".jpg", "image/png", "wrong"],
  [".js", "text/javascript", "alert()"],
  [".pdf", "application/pdf", "%PDF-1.4\nnot a document"],
  [".exe", "application/octet-stream", "MZ"],
])("reject unsafe %s", async (ext, mimetype, value) => {
  await expect(
    inspect(
      { buffer: Buffer.from(value), originalname: "test" + ext, mimetype },
      true,
    ),
  ).rejects.toThrow();
});
test.each([true, false])(
  "bounded upload %s",
  async (doc) =>
    await expect(
      inspect(
        {
          buffer: Buffer.alloc((doc ? documentLimit : imageLimit) + 1),
          originalname: "large.png",
          mimetype: "image/png",
        },
        doc,
      ),
    ).rejects.toThrow(),
);
test("reject PDF scripts and accept simple document", async () => {
  const pdf = await PDFDocument.create();
  pdf.addPage();
  const send = async () =>
    inspect(
      {
        originalname: "sample.pdf",
        mimetype: "application/pdf",
        buffer: Buffer.from(await pdf.save()),
      },
      true,
    );
  await expect(send()).resolves.toMatchObject({ ext: "pdf" });
  pdf.addJavaScript("demo", "void 0");
  await expect(send()).rejects.toThrow();
});
test("reject a real PNG mislabelled as JPEG", async () => {
  const buffer = await sharp({
    create: { width: 8, height: 8, channels: 3, background: "blue" },
  })
    .png()
    .toBuffer();
  await expect(
    inspect(
      { originalname: "demo.jpg", mimetype: "image/jpeg", buffer },
      false,
    ),
  ).rejects.toThrow();
});
test("reject excessive image dimensions", async () => {
  const buffer = await sharp({
    create: { width: 6001, height: 1, channels: 3, background: "blue" },
  })
    .png()
    .toBuffer();
  await expect(
    inspect({ originalname: "demo.png", mimetype: "image/png", buffer }, false),
  ).rejects.toThrow();
});
