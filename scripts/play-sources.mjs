import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { controls } from "./career-controls.mjs";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.setDefaultTimeout(120000);
page.setDefaultNavigationTimeout(120000);
const dir = "test-results/capital-city/sources";
await mkdir(dir, { recursive: true });
const errors = [];
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.error(e.stack);
});
const { click, skip } = controls(page);
const stock = async (item) =>
  Number(await page.locator(".stockbar span[title]").filter({ hasText: item }).locator("b").innerText());
const cell = (i) => page.locator(`[data-cell="${i}"]`).click();
const inspectLot = async (i) => {
  await cell(i);
  const hint = page.locator(".construction-bar [aria-live]");
  assert.match(await hint.innerText(), /Crops \d+\/\d+ · Timber \d+\/\d+ · Iron ore \d+\/\d+/);
  assert.ok(
    await hint.evaluate((el) => el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth),
  );
};
const build = async (i, name) => {
  await inspectLot(i);
  await page.locator(".plan").filter({ hasText: name }).click();
};
const pay = page.getByRole("combobox", { name: "Pay per batch" });
const gauge = page.locator(".land-reserve progress");
const reserve = () => gauge.evaluate((el) => ({ stock: el.value, capacity: el.max }));
const replenishments = page.getByText("Double replenishments left · 3", { exact: true });
const screenshot = (name) => page.screenshot({ path: dir + "/" + name + ".png" });

try {
  await page.goto(process.argv[2] ?? "http://localhost:4192/game");
  await click("Choose a scenario");
  await page.locator(".mode-pick").last().click();
  await page.locator('.founder-fields input[inputmode="numeric"]').fill("17");
  await click("Found this city");
  await click("Pause");
  await build(274, "Market garden");
  await build(275, "Sawmill");
  await build(276, "Tool shop");
  await cell(276);
  assert.equal(await gauge.getAttribute("aria-label"), "Iron ore");
  const vein = await reserve();
  assert.equal(vein.stock, vein.capacity);
  await click("Hire · $1.00 per batch");
  await cell(274);
  const full = await reserve();
  assert.equal(full.stock, full.capacity);
  for (let i = 0; i < 2; i++) await page.getByRole("button", { name: /^Upgrade ·/ }).click();
  await cell(275);
  await page.getByRole("button", { name: /^Upgrade ·/ }).click();
  await click("Hire · $1.00 per batch");
  await pay.selectOption("2");
  assert.equal(await pay.inputValue(), "2");
  await skip(36);
  await page.getByText("On shift", { exact: true }).waitFor();
  await screenshot("wage");
  await cell(274);
  const cut = await reserve();
  assert.ok(cut.stock < full.capacity);
  const food = await stock("Food");
  const timber = await stock("Timber");
  await click("Tend · 2 food + 1 timber");
  assert.equal(await stock("Food"), food - 2);
  assert.equal(await stock("Timber"), timber - 1);
  assert.deepEqual(await reserve(), cut);
  await replenishments.waitFor();
  await cell(276);
  const mined = await reserve();
  assert.ok(mined.stock < vein.stock);
  const tools = await stock("Tools");
  const lumber = await stock("Timber");
  await click("Prospect · 1 tool + 1 timber");
  assert.equal(await stock("Tools"), tools - 1);
  assert.equal(await stock("Timber"), lumber - 1);
  assert.deepEqual(await reserve(), mined);
  await replenishments.waitFor();
  await click("Map layers");
  await page.locator(".reserve-bar").first().waitFor();
  assert.equal(await page.locator(".reserve-bar").count(), 3);
  await screenshot("harvest");
  await page.setViewportSize({ width: 390, height: 844 });
  const legend = await page.locator(".map-key").boundingBox();
  assert.ok(legend.x >= 0 && legend.x + legend.width <= 390);
  await click("Map layers");
  assert.ok(await page.locator(".land-reserve").evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  await screenshot("phone");
  await inspectLot(277);
  await page.setViewportSize({ width: 1440, height: 900 });
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  await page.reload();
  await page.locator(".city-map").waitFor();
  await cell(275);
  assert.equal(await pay.inputValue(), "2");
  await cell(274);
  await replenishments.waitFor();
  assert.deepEqual(await reserve(), cut);
  await cell(276);
  await replenishments.waitFor();
  assert.deepEqual(await reserve(), mined);
  // Move straight from hired to empty to owner-run lots, including via
  // keyboard, so the inspector cannot hold on to the last worker's terms.
  for (let turn = 0; turn < 3; turn++) {
    await page.locator('[data-cell="275"]').press("Enter");
    assert.equal(await pay.inputValue(), "2");
    await page.locator('[data-cell="277"]').press("Enter");
    assert.equal(await gauge.count(), 0);
    await page.locator('[data-cell="274"]').press("Enter");
    assert.equal(await pay.count(), 0);
    assert.deepEqual(await reserve(), cut);
  }
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ full, cut, vein, mined, food, timber, tools, paid: "Premium", saved: true }));
} catch (err) {
  console.error((await page.locator("body").innerText()).slice(-1550));
  await screenshot("failure");
  throw err;
} finally {
  await browser.close();
}
