import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { controls } from "./career-controls.mjs";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
page.setDefaultTimeout(120000);
page.setDefaultNavigationTimeout(180000);
const errors = [];
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.error(e.message);
});
const out = "test-results/capital-city";
await mkdir(out, { recursive: true });
const { button, click, tab, cash, meter, skip } = controls(page);
try {
  await page.goto(process.argv[2] ?? "http://localhost:4195/game");
  await click("Choose a scenario");
  await page.locator(".mode-pick").last().click();
  await click("Found this city");
  await click("Pause");
  await tab("After hours");
  assert.equal(await page.locator(".home-supplies").count(), 0);
  await tab("Goods");
  const buy = async (name, count) => {
    const card = page
      .locator(".commodity")
      .filter({ has: page.getByRole("heading", { name: new RegExp("^" + name) }) });
    for (let i = 0; i < count; i++) await card.locator("button.purchase").last().click();
  };
  await buy("Food", 7);
  await buy("Medicine", 2);
  assert.equal(await page.getByRole("radio", { name: "Workshop", exact: true }).count(), 0);
  await page.getByRole("radio", { name: "Crafting", exact: true }).waitFor();
  await tab("Crafting");
  await button("Grow food").waitFor();
  await tab("Workshop");
  const recipe = (name) => page.locator(".bench-card").filter({ hasText: name + " ·" });
  const flour = recipe("Milled flour");
  const bread = recipe("Bakery loaves");
  assert.equal(await page.locator(".bench-card").count(), 2);
  assert.equal(await page.getByText("Fruit preserves").count(), 0);
  const make = (card, units = 2) => card.getByRole("button", { name: "Make " + units, exact: true });
  assert.ok(await make(bread).isDisabled());
  for (let i = 0; i < 4; i++) {
    await make(flour).click();
    await make(bread).click();
  }
  await click("Specialize in Bakery");
  await page.screenshot({ path: out + "/bakery.png" });
  await click("Open After hours");
  await page.getByText("Bakery loaves ×8").waitFor();
  await tab("Work");
  await page
    .locator('[data-job="library"]')
    .getByRole("button", { name: /Take a shift/ })
    .evaluate((el) => {
      for (let i = 0; i < 65; i++) el.click();
    });
  await tab("Career");
  await tab("Institute");
  for (const points of [28, 110, 120]) await click("Study · " + points + " pts");
  await tab("Crafting");
  for (let i = 0; i < 4; i++) await click("Gather up to five batches of Timber");
  await tab("Workshop");
  await make(recipe("Fruit preserves"), 3).click();
  await tab("Laboratory");
  for (let i = 0; i < 2; i++) await make(recipe("Dried herbs"), 3).click();
  for (let i = 0; i < 2; i++) await make(recipe("Solvent")).click();
  await make(recipe("Hand soap"), 3).click();
  await make(recipe("First aid kits")).click();
  await click("Open After hours");
  assert.equal(await page.locator(".supply-pack").count(), 4);
  assert.equal(await page.evaluate(() => document.activeElement?.id), "household-supplies");
  await skip(120);
  await page.locator(".home-supplies").screenshot({ path: out + "/household-supplies.png" });
  const use = async (action, need, stock) => {
    const value = await meter(need);
    await click(action);
    assert.ok((await meter(need)) > value, action + " should restore " + need);
    await page.getByText(stock, { exact: true }).waitFor();
    assert.match(await page.locator(".home-supplies output").innerText(), /\+\d+/);
  };
  await use("Open a jar", "Food", "Fruit preserves ×2");
  await use("Eat a loaf", "Calm", "Bakery loaves ×7");
  await use("Wash up", "Calm", "Hand soap ×2");
  await use("Use a first aid kit", "Calm", "First aid kits ×1");
  await page.setViewportSize({ width: 390, height: 844 });
  await button("Wash up").scrollIntoViewIfNeeded();
  await page.screenshot({ path: out + "/household-phone.png" });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.setViewportSize({ width: 1366, height: 768 });
  await tab("Crafting");
  await tab("Workshop");
  await tab("Bakery");
  const before = await cash();
  await bread.getByRole("button", { name: /^Sell 7/ }).click();
  assert.ok((await cash()) > before);
  await tab("Rail works");
  assert.ok(await recipe("Steel plate").isVisible());
  assert.equal(await page.locator(".bench-card").count(), 1);
  assert.equal(await page.getByText("Copper coils").count(), 0);
  await page.locator(".fabrication .article-title .hint-trigger").click();
  const hint = await page.locator(".hint-sheet").innerText();
  assert.match(hint, /research|Institute/i);
  assert.doesNotMatch(hint, /Copper coils/);
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: out + "/railshop.png", fullPage: true });
  assert.deepEqual(errors, []);
  console.log(
    "Baked eight loaves, specialized, researched new recipes, used four household products, sold seven loaves and inspected rail research.",
  );
} catch (error) {
  console.error((await page.locator("body").innerText()).slice(0, 1700));
  await page.screenshot({ path: out + "/bench-failure.png" });
  throw error;
} finally {
  await browser.close();
}
