import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { controls } from "./career-controls.mjs";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
page.setDefaultTimeout(75000);
const errors = [];
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.error(e.message);
});
const out = "test-results/capital-city";
await mkdir(out, { recursive: true });
const { button, click, tab, cash } = controls(page);
try {
  await page.goto(process.argv[2] ?? "http://localhost:4195/game");
  await click("Choose a scenario");
  await page.locator(".mode-pick").last().click();
  await click("Found this city");
  await click("Pause");
  await tab("Goods");
  const food = page.locator(".commodity").filter({ hasText: "Food" }).first();
  for (let i = 0; i < 5; i++) await food.locator("button.purchase").last().click();
  assert.equal(await page.getByRole("radio", { name: "Workshop", exact: true }).count(), 0);
  await page.getByRole("radio", { name: "Crafting", exact: true }).waitFor();
  await tab("Crafting");
  await button("Grow food").waitFor();
  await tab("Workshop");
  const flour = page.locator(".bench-card").filter({ hasText: "Milled flour ·" });
  const bread = page.locator(".bench-card").filter({ hasText: "Bakery loaves ·" });
  const make = (card) => card.getByRole("button", { name: "Make 2", exact: true });
  assert.ok(await make(bread).isDisabled());
  for (let i = 0; i < 4; i++) {
    await make(flour).click();
    await make(bread).click();
  }
  await click("Specialize in Bakery");
  await page.screenshot({ path: out + "/bakery.png" });
  const before = await cash();
  await bread.getByRole("button", { name: /^Sell 8/ }).click();
  assert.ok((await cash()) > before);
  await tab("Rail works");
  await page
    .getByText(/Research Electrical engineering/)
    .first()
    .waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: out + "/railshop.png", fullPage: true });
  assert.deepEqual(errors, []);
  console.log(
    "Bought grain supplies, milled flour, baked eight loaves, specialized, sold them and inspected rail research.",
  );
} catch (error) {
  console.error((await page.locator("body").innerText()).slice(0, 1700));
  await page.screenshot({ path: out + "/bench-failure.png" });
  throw error;
} finally {
  await browser.close();
}
