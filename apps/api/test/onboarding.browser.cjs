const {
  chromium,
} = require("../../../.turbo/browser/node_modules/playwright-core");
const isolated = process.env.DASHBOARD_BROWSER === "1";
if (isolated) process.env.FRONTEND_URL = "http://localhost:3450";
const { fixture } = require("./fixture.ts");
const { random } = require("../src/common/utilities/tokens.ts");
const assert = require("node:assert/strict");
let step = "bootstrap";
async function main() {
  const { app, cleanup, email, admin, auth, mail, db } = await fixture();
  let b;
  try {
    await app.listen(isolated ? 3451 : 3401, "127.0.0.1");
    b = await chromium.launch({ channel: "chrome" });
    const pass = random(),
      origin = isolated ? "http://localhost:3450" : "http://localhost:3400";
    let first = "";
    for (const width of [1440, 390]) {
      const mobile = width === 390,
        user = mobile ? admin : email;
      await auth.register({
        email: user,
        fullName: "Test Owner",
        password: pass,
        confirmPassword: pass,
      });
      await auth.verifyEmail(mail.inbox.get(user).split("#").pop());
      const p = await b.newPage({
        viewport: { width, height: mobile ? 844 : 960 },
        isMobile: mobile,
        hasTouch: mobile,
      });
      p.setDefaultTimeout(14000);
      if (isolated)
        await p.route("**/api/v1/**", async (route) => {
          const url = new URL(route.request().url());
          url.port = "3451";
          await route.fulfill({
            response: await route.fetch({ url: url.href }),
          });
        });
      let simulated = false,
        errors = 0,
        denial = false;
      p.on("pageerror", (e) => {
        console.log("err", e.name);
        errors++;
      });
      p.on("console", (m) => {
        if (
          m.type() === "error" &&
          !(simulated && m.text().includes("503")) &&
          !(
            step === "management" &&
            m.text().includes("400") &&
            m.location().url.endsWith("/profile")
          ) &&
          !(denial && m.text().includes("403"))
        )
          errors++;
      });
      p.on("response", (r) => {
        if (r.status() >= 400)
          console.log(new URL(r.url()).pathname, r.status());
      });
      const fill = async (values) => {
        for (const [id, v] of Object.entries(values))
          await p.locator("#" + id).fill(v);
      };
      const click = async (name) =>
        p.getByRole("button", { name, exact: true }).click();
      const login = async (target) => {
        step = "login";
        await p.goto(origin + "/login");
        await fill({ email: user, password: pass });
        await click("Sign in");
        await p.waitForURL("**/" + target);
      };
      const inspect = async (name, title) => {
        step = name;
        await p.getByRole("heading", { name: title }).first().waitFor();
        await p.waitForTimeout(450);
        assert.ok(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
        await p.screenshot({
          path: "../../.turbo/" + name + width + ".png",
          fullPage: true,
        });
        console.log(width, name, "OK");
      };
      await login("onboarding");
      async function landingAction(label, target) {
        await p.goto(origin);
        const action = p
          .locator("main")
          .getByRole("link", { name: label })
          .first();
        await action.waitFor();
        assert.equal(await action.getAttribute("href"), target);
        assert.ok(!(await p.locator("body").innerText()).includes(user));
        await action.click();
        await p.waitForURL(origin + target);
      }
      await landingAction("Continue setup", "/onboarding");
      await inspect("pharmacy", "Tell us");
      await click("Next");
      await p
        .getByText("Enter at least two characters", { exact: false })
        .waitFor();
      await fill({ name: "Rose Hill Pharmacy" });
      await p.getByText("Saved", { exact: true }).waitFor();
      await p.reload();
      await p.locator("#name").waitFor();
      assert.equal(await p.locator("#name").inputValue(), "Rose Hill Pharmacy");
      await click("Next");
      await inspect("location", "Where is");
      await fill({
        addressLine1: "4 Lake Road",
        locality: "Green Park",
        city: "Lucknow",
        district: "Lucknow",
        pinCode: "226001",
      });
      await click("Save and continue later");
      await p.waitForURL("**/login");
      await login("onboarding");
      assert.equal(await p.locator("#city").inputValue(), "Lucknow");
      await click("Next");
      await inspect("contact", "Business contact");
      await click("Use my verified email");
      assert.equal(await p.locator("#businessEmail").inputValue(), user);
      await fill({
        businessEmail: "hello@example.invalid",
        businessPhone: "9876543210",
      });
      await click("Next");
      await p.getByLabel("Sunday schedule").selectOption("CLOSED");
      await p.getByLabel("Saturday schedule").selectOption("ALL_DAY");
      await inspect("hours", "Set your");
      await click("Next");
      await p.getByText("Available", { exact: true }).waitFor();
      await inspect("website", "Choose your");
      await click("Previous");
      await p.getByText("Set your opening hours").waitFor();
      await click("Next");
      await p.getByText("Available", { exact: true }).waitFor();
      const slug = await p.locator("#slug").inputValue();
      await click("Next");
      await inspect("review", "Review your");
      assert.ok(
        await p.getByRole("button", { name: "Create pharmacy" }).isDisabled(),
      );
      await p.getByRole("checkbox").check();
      await click("Create pharmacy");
      await inspect("created", "Pharmacy created");
      await p.waitForURL(/\/\d{6}\/admin$/);
      await inspect("admin", "Test Owner");
      await p.getByText("Rose Hill Pharmacy", { exact: true }).last().waitFor();
      await p.getByText("Pharmacy onboarding completed").waitFor();
      assert.ok(
        await p
          .getByRole("button", { name: "View Website" })
          .last()
          .isDisabled(),
      );
      step = "dashboard";
      if (!mobile) {
        await p
          .context()
          .grantPermissions(["clipboard-read", "clipboard-write"], { origin });
        await click("Copy Website Link");
        await p.getByText("Reserved link copied.").waitFor();
        assert.equal(
          await p.evaluate(() => navigator.clipboard.readText()),
          "https://pharmora.in/" + slug,
        );
        await click("Collapse sidebar");
        await click("Expand sidebar");
        for (const w of [320, 375, 768, 1024, 1920, 1440]) {
          await p.setViewportSize({ width: w, height: 900 });
          await p.evaluate(() => window.scrollTo(0, 0));
          await inspect("dashboard" + w + "-", "Test Owner");
        }
      } else {
        await click("Open navigation");
        await p.keyboard.press("Escape");
        assert.ok(
          await p
            .getByLabel("Open navigation")
            .evaluate((el) => el === document.activeElement),
        );
        await click("Open navigation");
      }
      const profileLink = p.getByRole("link", {
        name: "Medicine Inventory · Coming soon",
        exact: true,
      });
      await profileLink.click();
      await p.getByRole("heading", { name: "Medicine Inventory" }).waitFor();
      if (mobile) await click("Open navigation");
      assert.equal(await profileLink.getAttribute("aria-current"), "page");
      if (mobile) await click("Close navigation");
      await p.getByRole("link", { name: "Back to Dashboard" }).click();
      await p.getByText("Pharmacy onboarding completed").waitFor();
      const path = new URL(p.url()).pathname;
      await landingAction("Go to dashboard", path);
      await p.getByText("Pharmacy onboarding completed").waitFor();
      console.log(path, slug, "console errors", errors);
      assert.equal(errors, 0);
      await click("Toggle theme");
      await inspect("dark", "Test Owner");
      await p.getByLabel("Account menu").click();
      await p.locator("details").getByText("Account security").click();
      await p.getByRole("heading", { name: "Account security" }).waitFor();
      await click("Sign out");
      await p.waitForURL("**/login");
      await p.goto(origin + path);
      await p.waitForURL("**/login");
      await login(path.slice(1));
      await p.getByText("Pharmacy onboarding completed").waitFor();
      if (!mobile) {
        await p.getByLabel("Account menu").click();
        await p.locator("details").getByText("Sign out").click();
        await p.waitForURL("**/login");
        await login(path.slice(1));
        await p.getByText("Pharmacy onboarding completed").waitFor();
      }
      if (!mobile) {
        step = "management";
        await require("./management.browser.cjs")(p, origin + path);
        step = "empty and retry";
        const owner = await db.users.findOne({ email: user }).orFail();
        const tenant = await db.tenants
          .findOne({ createdByUserId: owner._id })
          .orFail();
        await db.websites.deleteOne({ tenantId: tenant._id });
        await db.logs.deleteMany({ tenantId: tenant._id, userId: owner._id });
        await p.reload();
        await p.getByText("No pharmacy activity yet.").waitFor();
        await p
          .getByText("Website details are unavailable.", { exact: false })
          .waitFor();
        let release;
        const gate = new Promise((resolve) => {
          release = resolve;
        });
        await p.route(
          "**/dashboard",
          async (route) => {
            await gate;
            await route.fulfill({ status: 503 });
          },
          { times: 1 },
        );
        await p.reload();
        await p.getByText("Loading dashboard").waitFor();
        simulated = true;
        release();
        await click("Retry");
        await p.getByText("No pharmacy activity yet.").waitFor();
        simulated = false;
      }
      console.log("login errors", errors);
      assert.equal(errors, 0);
      if (first) {
        denial = true;
        await p.goto(origin + first);
        await p
          .getByRole("alert")
          .filter({ hasText: "Unable to access" })
          .waitFor();
      } else first = path;
      step = "public";
      assert.equal((await p.request.get(origin + "/" + slug)).status(), 404);
      step = "invalid";
      const invalid = await p.request.get(origin + "/012345/admin");
      console.log("invalid code", invalid.status());
      assert.equal(invalid.status(), 404);
      if (mobile) {
        step = "authorized switch";
        const member = await db.users.findOne({ email: user }).orFail();
        const original = await db.users.findOne({ email }).orFail();
        const other = await db.tenants
          .findOne({ createdByUserId: original._id })
          .orFail();
        await db.memberships.create({
          userId: member._id,
          tenantId: other._id,
          status: "ACTIVE",
          role: "PHARMACY_OWNER",
        });
        await login("account/security");
        await p.locator('a[href="' + first + '"]').click();
        await p.waitForURL(origin + first);
        await p
          .getByText("Sample Pharmacist", { exact: true })
          .first()
          .waitFor();
        await p.getByLabel("Account menu").click();
        await p.getByText("Switch pharmacy", { exact: true }).click();
        await p.locator('a[href="' + path + '"]').click();
        await p.waitForURL(origin + path);
        await p.getByText("Pharmacy onboarding completed").waitFor();
        assert.equal(
          await p.getByText("Sample Pharmacist", { exact: true }).count(),
          0,
        );
        console.log("authorized workspace selection OK");
        await db.users.updateOne(
          { email: user },
          { platformRole: "SUPER_ADMIN" },
        );
        await login("super-admin");
        await landingAction("Go to dashboard", "/super-admin");
        await p.getByText("Super-admin access confirmed").waitFor();
      }
      assert.equal(errors, 0);
      await p.close();
    }
  } finally {
    await b?.close();
    try {
      const cloud = app.get(require("../src/media/cloud.ts").Cloud);
      const ids = await db.users
        .find({ email: { $in: [email, admin] } })
        .distinct("_id");
      const owners = await db.tenants
        .find({ createdByUserId: { $in: ids } })
        .distinct("_id");
      for (const file of await db.assets
        .find({ tenantId: { $in: owners }, by: { $in: ids } })
        .select("key")) {
        assert.ok(file.key.includes("/test/"));
        await cloud.drop(file.key);
      }
    } finally {
      await cleanup();
    }
  }
}
main().catch((e) => {
  console.log(
    "failed at",
    step,
    e.name,
    e.message.slice(0, 320),
    e.stack
      .split("\n")
      .filter((s) => s.includes("browser.cjs"))
      .join(" "),
  );
  process.exitCode = 1;
});
