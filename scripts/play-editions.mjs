import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { controls } from "./career-controls.mjs";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
page.setDefaultTimeout(90000);
page.setDefaultNavigationTimeout(180000);
const errors = [];
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.error(e.message);
});
const out = "test-results/capital-city/editions";
await mkdir(out, { recursive: true });
const { button, click, tab, cash, skip } = controls(page);
const photo = async (locator, name) => {
  await locator.evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.screenshot({ path: out + "/" + name + ".png" });
};
const workshop = async () => {
  await tab("Crafting");
  await tab("Workshop");
};
const release = page.locator(".edition-release");
const active = page.locator(".edition-active");
const primary = page.locator(".fabrication .button-primary:visible");
const plan = page.locator(".bench-card").filter({ hasText: "Bakery loaves ·" }).getByRole("button", { name: "Plan" });
const make = (item, count) =>
  page
    .locator(".bench-card")
    .filter({ hasText: item + " ·" })
    .getByRole("button", { name: /^Make \d+$/ })
    .evaluate((el, n) => {
      for (let i = 0; i < n; i++) el.click();
    }, count);
try {
  await page.goto(process.argv[2] ?? "http://127.0.0.1:5173/game");
  await button("Choose a scenario").waitFor({ timeout: 120000 });
  await click("Choose a scenario");
  await page.locator(".mode-pick").last().click();
  await page.getByLabel("City seed").fill("64");
  await click("Found this city");
  await click("Pause");
  await tab("Goods");
  await page
    .locator(".commodity")
    .filter({ has: page.getByRole("heading", { name: /^Food/ }) })
    .locator("button.purchase")
    .last()
    .evaluate((el) => {
      for (let i = 0; i < 16; i++) el.click();
    });
  await tab("Work");
  await page
    .locator('[data-job="library"]')
    .getByRole("button", { name: /Take a shift/ })
    .evaluate((el) => {
      for (let i = 0; i < 10; i++) el.click();
    });
  await tab("Career");
  await tab("Institute");
  await click("Study · 28 pts");
  await workshop();
  await make("Milled flour", 19);
  await make("Bakery loaves", 4);
  assert.equal(await release.count(), 0);
  await make("Fresh cream", 1);
  assert.match(await primary.innerText(), /^Make \d+$/);
  await click("Limited editions · Plan release #1");
  await tab("Radio");
  assert.match(await primary.innerText(), /^Release 8/);
  await plan.click();
  assert.match(await primary.innerText(), /^Make next/);
  await click("Close plan");
  assert.match(await primary.innerText(), /^Release 8/);
  await photo(release, "launch");
  const launch = release.getByRole("button", { name: /^Release 8/ });
  const amount = Number((await launch.innerText()).split("$")[1]);
  const before = await cash();
  await launch.click();
  assert.equal(await cash(), before - Math.round(100 * amount));
  await active.getByRole("heading", { name: /Market Street Rye/i }).waitFor();
  await skip(12);
  await active.getByText("Visits left · 11").waitFor();
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  await page.reload();
  await button("Resume").waitFor({ timeout: 120000 });
  await workshop();
  await active.getByText("Visits left · 11").waitFor();
  await active.getByRole("button", { name: /Cut price/ }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await photo(active, "markdown");
  assert.ok(await active.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await skip(120);
  await skip(24);
  await button("Archive release").waitFor();
  await plan.click();
  assert.equal(await primary.innerText(), "Archive release");
  await click("Close plan");
  await photo(active, "close");
  assert.ok((await cash()) > before);
  await click("Archive release");
  await click("Limited editions · Plan release #2");
  await release.getByRole("button", { name: /^Plan 4/ }).click();
  await page
    .locator(".bench-plan")
    .getByRole("button", { name: /^Make next/ })
    .click();
  await page
    .locator(".bench-plan")
    .getByRole("button", { name: /^Make next/ })
    .click();
  await release.getByRole("button", { name: /^Release 4/ }).waitFor();
  assert.match(await primary.innerText(), /^Release 4/);
  await photo(release, "restock");
  assert.ok(await release.evaluate((el) => el.scrollWidth <= el.clientWidth));
  assert.deepEqual(errors, []);
  console.log(
    "Mastered the bakery, released eight numbered loaves by radio, saved, marked down, cleared stock and prepared the next run on mobile.",
  );
} catch (error) {
  console.error((await page.locator("body").innerText()).slice(0, 2000));
  await page.screenshot({ path: out + "/failure.png" });
  throw error;
} finally {
  await browser.close();
}
