const assert = require("node:assert/strict");
const sharp = require("sharp");
const { PDFDocument } = require("pdf-lib");
module.exports = async function manage(p, url) {
  const png = await sharp({
    create: { width: 96, height: 96, channels: 3, background: "#2563eb" },
  })
    .png()
    .toBuffer();
  const pdf = await PDFDocument.create();
  pdf.addPage();
  const doc = Buffer.from(await pdf.save());
  const button = (name) => p.getByRole("button", { name, exact: true }).first();
  const click = (name) => button(name).click();
  const field = (name) => p.getByLabel(name, { exact: true }).first();
  const fill = (name, value) => field(name).fill(value);
  const confirm = () => p.once("dialog", (d) => d.accept());
  const wait = (text) => p.getByText(text, { exact: false }).first().waitFor();
  const shot = async (name) => {
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name + " overflows",
    );
    await p.screenshot({
      path: "../../docs/screenshots/module06/" + name + ".png",
      fullPage: true,
    });
    console.log(name, "OK");
  };
  const widths = async (name) => {
    for (const w of [320, 375, 768, 1024, 1920, 1440]) {
      await p.setViewportSize({ width: w, height: 900 });
      await p.waitForTimeout(200);
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name + " " + w + " overflow",
      );
      if (w === 375 || w === 1440) await shot(name + w);
    }
  };
  const upload = async (slot, image = true) => {
    await field("Choose " + slot).setInputFiles(
      image
        ? { name: "sample.png", mimeType: "image/png", buffer: png }
        : { name: "sample.pdf", mimeType: "application/pdf", buffer: doc },
    );
    await click("Upload");
    await wait("Uploaded privately.");
  };
  const nav = async (section) => {
    await p.goto(url + "/" + section);
    await p.locator("main h1").first().waitFor();
  };
  p.setDefaultTimeout(30000);
  await nav("profile");
  assert.equal(
    await field("Pharmacy display name").inputValue(),
    "Rose Hill Pharmacy",
  );
  await fill("Pharmacy display name", "Unsaved");
  confirm();
  await click("Discard");
  assert.equal(
    await field("Pharmacy display name").inputValue(),
    "Rose Hill Pharmacy",
  );
  await fill("Business phone", "1");
  await click("Save changes");
  await wait("10-digit Indian");
  await fill("Business phone", "9876543210");
  await fill("Established in", "9999");
  const bad = p.waitForResponse(
    (r) => r.url().endsWith("/profile") && r.request().method() === "PATCH",
  );
  await click("Save changes");
  assert.equal((await bad).status(), 400);
  await wait("Enter an establishment year");
  await fill("Established in", "");
  await fill("Business phone", "9876543210");
  await fill("Registered business name", "Rose Hill Health");
  await field("Monday schedule").selectOption("ALL_DAY");
  await click("Save changes");
  await wait("Profile saved.");
  await widths("profile-dark");
  await click("Toggle theme");
  await shot("profile-light");
  await p
    .getByRole("heading", { name: "Weekly opening hours" })
    .locator("..")
    .screenshot({ path: "../../docs/screenshots/module06/hours.png" });
  await upload("logo");
  await p.locator("main img").first().waitFor();
  await shot("logo");
  confirm();
  await click("Remove");
  await wait("File removed.");
  await nav("licences");
  await wait("No matching records");
  await click("Add Licence");
  await fill("Licence number", "DEMO-101");
  await fill("Category or form", "Form 20");
  await fill("Licence holder", "Rose Hill Health");
  await field("Validity type").selectOption("RENEWAL");
  await fill("Retention or renewal date", "2030-07-08");
  await widths("licence-form");
  await click("Save Licence");
  await wait("Licence saved.");
  await upload("certificate", false);
  const download = p.waitForEvent("download");
  await click("Download");
  const stream = await (await download).createReadStream(),
    chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  assert.deepEqual(Buffer.concat(chunks), doc);
  await shot("licence-documents");
  await click("Edit");
  await fill("Issuing state", "Uttar Pradesh");
  await click("Save Licence");
  await wait("Licence saved.");
  confirm();
  await click("Archive");
  await wait("Record archived.");
  await p.getByRole("combobox", { name: "Lifecycle" }).selectOption("true");
  await click("View & files");
  await wait("sample.pdf");
  confirm();
  await click("Restore");
  await wait("Record restored.");
  await p.getByRole("combobox", { name: "Lifecycle" }).selectOption("false");
  await fill("Search records", "demo");
  await click("Search");
  await p.getByRole("combobox", { name: "Category" }).selectOption("Form 20");
  await wait("DEMO-101");
  await widths("licences");
  await nav("pharmacists");
  await click("Add Pharmacist");
  await fill("Full name", "Sample Pharmacist");
  await fill("Registration number", "DEMO-RX-1");
  await fill("Registration council or authority", "Example Council");
  await fill("Qualification", "B.Pharm");
  await widths("pharmacist-form");
  await click("Save Pharmacist");
  await wait("Pharmacist saved.");
  await upload("photo");
  await shot("pharmacist-details");
  confirm();
  await click("Set primary");
  await p.getByText("Primary", { exact: true }).waitFor();
  await shot("primary");
  await click("Edit");
  await field("Association status").selectOption("INACTIVE");
  confirm();
  await click("Save Pharmacist");
  await wait("Owner-reported · INACTIVE");
  await click("Edit");
  await field("Association status").selectOption("ACTIVE");
  await click("Save Pharmacist");
  await wait("Owner-reported · ACTIVE");
  confirm();
  await click("Set primary");
  await p.getByText("Primary", { exact: true }).waitFor();
  await click("Back to list");
  await wait("DEMO-RX-1");
  await widths("pharmacists");
  await p.goto(url);
  await wait("Sample Pharmacist");
  await widths("dashboard");
  await click("Toggle theme");
  await shot("dashboard-dark");
};
