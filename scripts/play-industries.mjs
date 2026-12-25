import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { controls } from "./career-controls.mjs";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
page.setDefaultTimeout(120000);
page.setDefaultNavigationTimeout(180000);
const errors = [];
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.error(e.message);
});
const out = "test-results/capital-city/workshop";
await mkdir(out, { recursive: true });
const { button, click, cash, tab, skip, meter } = controls(page);
const photo = (name) => page.screenshot({ path: out + "/" + name + ".png" });
const press = (name) => page.getByRole("button", { name }).click();
const recipe = (name) => page.locator(".bench-card").filter({ hasText: name + " ·" });
const planner = page.locator(".bench-plan");
const guild = page.getByRole("button", { name: /^Guild orders/ });
const study = async (...costs) => {
  await tab("Career");
  await tab("Institute");
  for (const points of costs) await click("Study · " + points + " pts");
};
const workshop = async () => {
  await tab("Crafting");
  await tab("Workshop");
};
const complete = async () => {
  const next = planner.getByRole("button", { name: /^Make next/ });
  for (let steps = 0; await next.count(); steps++) {
    assert.ok(steps < 50 && (await next.isEnabled()), await planner.innerText());
    await next.click();
  }
};
const deliver = async (amount) => {
  await complete();
  const before = await cash();
  await press(/^Deliver ·/);
  assert.equal(await cash(), before + amount * 100);
};
try {
  await page.goto(process.argv[2] ?? "http://127.0.0.1:5173/game");
  await click("Choose a scenario");
  await page.locator(".mode-pick").last().click();
  await page.getByLabel("City seed").fill("64");
  await click("Found this city");
  await click("Pause");
  await tab("Goods");
  for (const [name, n] of [
    ["Food", 9],
    ["Timber", 6],
    ["Tools", 3],
    ["Iron ore", 1],
  ]) {
    const card = page
      .locator(".commodity")
      .filter({ has: page.getByRole("heading", { name: new RegExp("^" + name) }) });
    for (let i = 0; i < n; i++) await card.locator("button.purchase").last().click();
  }
  await tab("Work");
  await page
    .locator('[data-job="library"]')
    .getByRole("button", { name: /Take a shift/ })
    .evaluate((el) => {
      for (let i = 0; i < 96; i++) el.click();
    });
  await workshop();
  await guild.click();
  assert.match(await planner.innerText(), /Community kitchen/i);
  await deliver(84);
  assert.equal(await guild.count(), 0);
  assert.equal(await planner.count(), 0);
  await study(28, 36, 72);
  await workshop();
  await guild.click();
  assert.match(await planner.innerText(), /Riverside shelter/i);
  await photo("study");
  await deliver(260);
  assert.equal(await guild.count(), 0);
  await tab("Textile mill");
  const overalls = recipe("Work overalls");
  await overalls.getByRole("button", { name: "Plan", exact: true }).click();
  await complete();
  await click("Close plan");
  await overalls.getByRole("button", { name: "Fit one" }).click();
  await overalls.getByText("Fitted", { exact: true }).waitFor();
  await page.locator(".bench-trades").scrollIntoViewIfNeeded();
  await photo("textiles");
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  await page.reload();
  await button("Resume").waitFor();
  await workshop();
  await tab("Textile mill");
  await overalls.getByText("Fitted", { exact: true }).waitFor();
  // The next order needs the print shop's paper and ink.
  assert.equal(await guild.count(), 0);
  await study(80, 150);
  await workshop();
  await guild.click();
  await planner.getByText("Orders delivered · 2").waitFor();
  await click("Close plan");
  await tab("Textile mill");
  await page.setViewportSize({ width: 390, height: 844 });
  await recipe("Quilted blanket").getByRole("button", { name: "Plan", exact: true }).click();
  await photo("phone");
  assert.ok(await page.locator(".fabrication").evaluate((el) => el.scrollWidth <= el.clientWidth));
  await complete();
  await click("Open After hours");
  await skip(120);
  const rest = await meter("Sleep");
  await click("Rest under a quilt");
  assert.ok((await meter("Sleep")) > rest);
  assert.deepEqual(errors, []);
  console.log(
    "Delivered two multi-trade commissions, researched five subjects, fitted overalls, verified reload and used a quilt on mobile.",
  );
} catch (error) {
  console.error((await page.locator("body").innerText()).slice(0, 2000));
  await photo("failure");
  throw error;
} finally {
  await browser.close();
}
