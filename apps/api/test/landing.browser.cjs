const {
  chromium,
} = require("../../../.turbo/browser/node_modules/playwright-core");
const assert = require("node:assert/strict");
const origin = "http://localhost:3400";
async function main() {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const width of [1440, 390, 1024, 768, 320]) {
      const mobile = width < 768;
      const p = await browser.newPage({
        viewport: { width, height: mobile ? 844 : 960 },
        isMobile: mobile,
        hasTouch: mobile,
        reducedMotion: width === 320 ? "reduce" : "no-preference",
        colorScheme: "light",
      });
      p.setDefaultTimeout(6000);
      let errors = 0;
      p.on("pageerror", () => errors++);
      p.on("console", (m) => {
        if (m.type() === "error") errors++;
      });
      p.on("response", (r) => {
        if (r.status() >= 400) {
          errors++;
          console.log(new URL(r.url()).pathname, r.status());
        }
      });
      const click = (name) =>
        p.getByRole("button", { name, exact: true }).click();
      const shot = async (name, fullPage = false) => {
        if ([390, 1440].includes(width))
          await p.screenshot({
            path: "../../.turbo/" + name + width + ".png",
            fullPage,
          });
      };
      await p.goto(origin, { waitUntil: "networkidle" });
      await p.evaluate(() => document.fonts.ready);
      console.log(
        width,
        await p.evaluate(() => ({
          load: Math.round(
            performance.getEntriesByType("navigation")[0].loadEventEnd,
          ),
          fcp: Math.round(
            performance.getEntriesByName("first-contentful-paint")[0]
              ?.startTime,
          ),
          transfer: performance
            .getEntriesByType("resource")
            .reduce((n, r) => n + r.transferSize, 0),
        })),
      );
      const fits = async () =>
        assert.ok(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
      await shot("hero");
      await fits();
      assert.equal(await p.locator("h1").count(), 1);
      assert.ok(
        await p.evaluate(
          () =>
            [...document.images].every(
              (i) => i.complete && i.naturalWidth > 0 && i.alt,
            ) &&
            [...document.querySelectorAll("button,input,a")].every(
              (e) => e.innerText.trim() || e.ariaLabel,
            ),
        ),
      );
      if (width === 320)
        assert.equal(
          await p.evaluate(
            () => getComputedStyle(document.documentElement).scrollBehavior,
          ),
          "auto",
        );
      if (width < 1024) {
        await click("Open menu");
        await p.keyboard.press("Escape");
        await p.getByLabel("Open menu").waitFor();
        await click("Open menu");
      }
      await p
        .locator("header")
        .getByText("Features", { exact: true })
        .filter({ visible: true })
        .click();
      await p.waitForTimeout(1050);
      assert.ok(
        Math.abs((await p.locator("#features").boundingBox()).y - 76) < 6,
      );
      await shot("features");
      for (const id of ["preview", "how", "faq"]) {
        await p.evaluate(
          (id) =>
            document.getElementById(id).scrollIntoView({ behavior: "instant" }),
          id,
        );
        await p.waitForTimeout(650);
      }
      await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await shot("landing", true);
      await click("Mobile preview");
      for (const color of ["Teal", "Emerald", "Slate", "Royal blue"]) {
        await click(color);
        assert.equal(
          await p
            .getByLabel(color, { exact: true })
            .getAttribute("aria-pressed"),
          "true",
        );
      }
      await click("Desktop preview");
      await p.getByRole("searchbox").fill("cetir");
      assert.equal(await p.getByText("Paracetamol").count(), 0);
      await p.getByText("Cetirizine").waitFor();
      await p.getByRole("searchbox").fill("");
      await p.evaluate(() =>
        document
          .getElementById("preview")
          .scrollIntoView({ behavior: "instant" }),
      );
      await p.waitForTimeout(550);
      await shot("demo");
      const faqs = p.locator("#faq button");
      assert.equal(await faqs.count(), 9);
      for (const q of await faqs.all()) {
        await q.focus();
        await p.keyboard.press("Enter");
        assert.equal(await q.getAttribute("aria-expanded"), "true");
      }
      await fits();
      await click("Toggle theme");
      await p.locator("html.dark").waitFor();
      await p.waitForTimeout(350);
      await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await shot("night");
      await click("Toggle theme");
      assert.equal(
        await p.locator("main a").first().getAttribute("href"),
        "/register",
      );
      assert.equal(await p.locator('footer a[href="/login"]').count(), 1);
      if (width === 1440) {
        const links = await p
          .locator("a")
          .evaluateAll((list) => list.map((a) => a.getAttribute("href")));
        for (const path of new Set([
          ...links,
          "/share.png",
          "/sitemap.xml",
          "/robots.txt",
          "/forgot-password",
          "/reset-password",
          "/verify-email",
          "/account/security",
          "/super-admin",
          "/onboarding",
        ])) {
          if (path.startsWith("#")) {
            assert.equal(await p.locator(path).count(), 1);
            continue;
          }
          const r = await p.request.get(origin + path);
          assert.equal(r.status(), 200, path);
          if (
            [
              "/login",
              "/register",
              "/onboarding",
              "/account/security",
              "/super-admin",
              "/forgot-password",
              "/reset-password",
              "/verify-email",
            ].includes(path)
          )
            assert.match(r.headers()["x-robots-tag"], /noindex/);
          if (["/privacy", "/terms"].includes(path))
            assert.match(await r.text(), /legal review/);
        }
      }
      await p.locator("main a").first().click();
      await p.waitForURL("**/register");
      await p.goto(origin);
      await p.locator('footer a[href="/login"]').click();
      await p.waitForURL("**/login");
      assert.equal(errors, 0);
      console.log(width, "PASS");
      await p.close();
    }
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.log(
    e.message.slice(0, 420),
    e.stack
      .split("\n")
      .filter((s) => s.includes("landing.browser"))
      .join(""),
  );
  process.exitCode = 1;
});
