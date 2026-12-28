const {
  chromium,
} = require("../../../.turbo/browser/node_modules/playwright-core");
const { fixture } = require("./fixture.ts");
const { random } = require("../src/common/utilities/tokens.ts");
const assert = require("node:assert/strict");
let step = "bootstrap";
async function main() {
  const { app, cleanup, email, admin, auth, mail, db } = await fixture();
  let b;
  try {
    await app.listen(3401, "127.0.0.1");
    b = await chromium.launch({ channel: "chrome" });
    const pass = random(),
      origin = "http://localhost:3400";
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
      let errors = 0,
        denial = false;
      p.on("pageerror", (e) => {
        console.log("err", e.name);
        errors++;
      });
      p.on("console", (m) => {
        if (m.type() === "error" && !(denial && m.text().includes("403")))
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
      await inspect("admin", "Rose Hill Pharmacy");
      const path = new URL(p.url()).pathname;
      await landingAction("Go to dashboard", path);
      await p.getByText("Welcome to pharmacy administration").waitFor();
      console.log(path, slug, "console errors", errors);
      assert.equal(errors, 0);
      await click("Toggle theme");
      await inspect("dark", "Rose Hill Pharmacy");
      await p.getByLabel("Account security").click();
      await click("Sign out");
      await p.waitForURL("**/login");
      await p.goto(origin + path);
      await p.waitForURL("**/login");
      await login(path.slice(1));
      await p.getByText("Welcome to pharmacy administration").waitFor();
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
    await cleanup();
  }
}
main().catch((e) => {
  console.log("failed at", step, e.name);
  process.exitCode = 1;
});
