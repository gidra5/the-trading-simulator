import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { controls } from "./career-controls.mjs";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
const dst = "test-results/capital-city";
await mkdir(dst, { recursive: true });
page.setDefaultTimeout(75000);
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.error(e.message);
});
const { click, skip, button, tab } = controls(page);
const cell = (i) => page.locator(`[data-cell="${i}"]`).click();
const build = async (i, name) => {
  await cell(i);
  await page.locator(".plan").filter({ hasText: name }).click();
};
try {
  await page.goto(process.argv[2] ?? "http://localhost:4192/game");
  await click("Choose a scenario");
  await page.locator(".mode-pick").last().click();
  await click("Found this city");
  await click("Pause");
  await click("Map layers");
  await page.locator('[data-layer="resources"]').waitFor();
  await page.screenshot({ path: dst + "/survey.png" });
  await click("Map layers");
  await build(274, "Market garden");
  await build(275, "Pharmacy");
  await build(299, "Freight depot");
  await cell(274);
  await click("Route output");
  await cell(275);
  await page.getByText("To Pharmacy · lot 276").waitFor();
  await click("Map layers");
  await page.locator(".map-key").getByRole("radio", { name: "Workers" }).click();
  await page.getByRole("button", { name: "Find a problem · 1" }).click();
  assert.equal(await page.evaluate(() => document.activeElement.dataset.cell), "275");
  await page.screenshot({ path: dst + "/worker-layer.png" });
  await page.locator(".map-key").getByRole("radio", { name: "Freight" }).click();
  await page.locator(".survey-line").waitFor();
  await page.screenshot({ path: dst + "/freight-layer.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  const legend = await page.locator(".map-key").boundingBox();
  assert.ok(legend.x >= 0 && legend.x + legend.width <= 390);
  await page.screenshot({ path: dst + "/freight-layer-phone.png" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await click("Map layers");
  await cell(275);
  await click("Hire · $1.00 per batch");
  await skip(6);
  await page.getByText("On the way to work", { exact: true }).waitFor();
  await page.screenshot({ path: dst + "/commuting.png" });
  await skip(24);
  await page.getByText("On shift", { exact: true }).waitFor();
  await page.screenshot({ path: dst + "/pipeline.png" });
  const stock = async () =>
    Number(await page.locator(".stockbar span").filter({ hasText: "Medicine" }).locator("b").innerText());
  assert.ok((await stock()) > 0);
  await cell(281);
  await click("Sign supply contract");
  await cell(299);
  await button("Disconnect").waitFor();
  await skip(60);
  await page.screenshot({ path: dst + "/supply.png" });
  await tab("Goods");
  await tab("Logistics");
  await page.locator(".dispatch-ledger").first().waitFor();
  await page.screenshot({ path: dst + "/dispatch.png" });
  const visibility = page.getByRole("combobox", { name: "Show", exact: true });
  const allSites = await page.locator(".dispatch-ledger article").count();
  await visibility.selectOption("attention");
  assert.ok((await page.locator(".dispatch-ledger article").count()) < allSites);
  await visibility.selectOption("routes");
  const linked = await page.locator(".dispatch-ledger article").count();
  assert.ok(linked >= 3 && linked <= allSites);
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.locator(".dispatch-office").evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  await page.screenshot({ path: dst + "/dispatch-mobile.png" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page
    .locator(".dispatch-ledger article")
    .filter({ hasText: "Remedies" })
    .first()
    .getByRole("button", { name: "Find on map" })
    .click();
  await button("Disconnect").waitFor();
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  await page.reload();
  await page.locator(".city-map").waitFor();
  await cell(281);
  await button("Disconnect").waitFor();
  await click("Disconnect");
  await page.getByText("Sign supply contract", { exact: true }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: dst + "/supply-mobile.png" });
  assert.deepEqual(errors, []);
  console.log(
    "Built and staffed a pharmacy, supplied it by cart, signed a neighbor contract and reloaded the live route.",
  );
} catch (error) {
  console.error((await page.locator("body").innerText()).slice(0, 2000));
  await page.screenshot({ path: dst + "/network-failure.png" });
  throw error;
} finally {
  await browser.close();
}
