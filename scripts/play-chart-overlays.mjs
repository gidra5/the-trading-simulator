import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { controls } from "./career-controls.mjs";

const output = "test-results/capital-city/chart-overlays";
await mkdir(output, { recursive: true });
const server = await preview({
  configFile: false,
  build: { outDir: process.argv[2] ?? "dist" },
  preview: { host: "127.0.0.1", port: 4326, strictPort: true },
});
const browser = await chromium.launch();
const desktop = { width: 1440, height: 940 };
const page = await browser.newPage({ viewport: desktop, locale: "en-US", reducedMotion: "reduce" });
page.setDefaultTimeout(12000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text());
});
const { tab, button, click, cash, skip } = controls(page);
const field = (label) => page.getByLabel(label, { exact: true });
const chart = page.locator(".exchange-floor");
const canvas = chart.locator("canvas").first();
const panel = page.getByRole("button", { name: /^Price Alerts/ });
const levels = chart.locator("[data-level]");
const indicators = ["EMA (12)", "SMA (20)", "Bollinger Bands (20, 2σ)"];
const check = async () => {
  const overflow = await page.evaluate(() =>
    [
      document.documentElement,
      ...document.querySelectorAll(
        ".workspace, .workspace > main, .workspace > aside, .exchange-floor, .broker-desk, .broker-permit",
      ),
    ]
      .filter((el) => el.scrollWidth > el.clientWidth)
      .map((el) => [el.className, el.clientWidth, el.scrollWidth]),
  );
  assert.deepEqual(overflow, []);
  const deposit = await button("Deposit").boundingBox();
  const order = await button("Place Order").boundingBox();
  const alerts = await panel.boundingBox();
  assert.ok(deposit.y < order.y && order.y < alerts.y, "Cash and order entry precede price alerts");
  assert.deepEqual(errors, []);
};
const photo = async (name) => {
  await page.mouse.move(0, 0);
  await check();
  await page.screenshot({ path: output + "/" + name + ".png", animations: "disabled" });
  console.log(name, await levels.allTextContents());
};
const openChart = async () => {
  await canvas.hover();
  await button("EMA (12)").waitFor();
};
const assertIndicators = async () => {
  for (const name of indicators) assert.equal(await button(name).getAttribute("aria-pressed"), "true");
  await chart.locator("polygon").filter({ visible: true }).first().waitFor();
  const lengths = await chart
    .locator("svg svg polyline")
    .evaluateAll((lines) => lines.map((line) => line.points.numberOfItems));
  assert.equal(lengths.length, 4);
  assert.ok(
    lengths.every((n) => n >= 6),
    JSON.stringify(lengths),
  );
  console.log("Indicator point counts", lengths);
};
try {
  await page.goto("http://127.0.0.1:4326/game");
  await click("Choose a scenario");
  await page.locator('.founder-fields input[inputmode="numeric"]').fill("17");
  await page.locator(".mode-pick").filter({ hasText: "Merchant Freeport" }).click();
  await click("Found this city");
  await click("Pause");
  assert.equal(await cash(), 12000);
  await tab("Exchange");
  await field("Amount").fill("40");
  await click("Deposit");
  await skip(72);
  await field("Size").fill("1");
  for (let i = 0; i < 4; i++) await click("Place Order");
  // Merchant Freeport founders know advanced orders and alerts, but not schedules.
  assert.equal(await page.getByRole("radio", { name: "Schedule", exact: true }).count(), 0);
  const skills = page.getByRole("button", { name: /^Exchange skills/ });
  await skills.click();
  await click("Queue Recurring orders");
  await page
    .getByRole("button", { name: /^Queued #/ })
    .first()
    .waitFor();
  await skills.click();
  await click("±2%");
  await openChart();
  for (const name of indicators) await click(name);
  await assertIndicators();
  await click("Price levels");
  assert.equal(await levels.count(), 0);
  await click("Price levels");
  const average = chart.locator("svg svg > polyline").first();
  const linear = await average.getAttribute("points");
  await click("Price scale: Linear");
  await assertIndicators();
  assert.notEqual(await average.getAttribute("points"), linear);
  await click("Price scale: Logarithmic");
  await panel.click();
  const alertPrice = field("Alert price");
  await alertPrice.fill("-1");
  assert.ok(await button("Add alert").isDisabled());
  const add = async (direction, factor) => {
    await tab(direction);
    await click("Quote");
    const quote = Number(await alertPrice.inputValue());
    const mid = quote / (direction === "Above" ? 1.02 : 0.98);
    await alertPrice.fill((mid * factor).toFixed(6));
    await click("Add alert");
    return mid;
  };
  const mid = await add("Above", 1.01);
  await add("Below", 0.99);
  assert.ok(
    Math.abs(
      mid -
        (Number(await chart.locator(".exchange-board .text-success").first().innerText()) +
          Number(await chart.locator(".exchange-board .text-danger").first().innerText())) /
          2,
    ) < 0.000002,
  );
  for (let i = 0; i < 10 && (await levels.count()) < 5; i++) {
    await canvas.hover();
    await page.keyboard.down("Shift");
    await page.mouse.wheel(0, 200);
    await page.keyboard.up("Shift");
    await page.waitForTimeout(100);
  }
  assert.equal(await levels.count(), 5);
  await page.locator(".broker-desk").evaluate((el) => el.scrollIntoView({ block: "start" }));
  await photo("indicators");
  // Automatic exits and resting orders are mutually exclusive in the brokerage.
  await click("Cancel automatic exit");
  await tab("Limit");
  await tab("Post-only");
  await field("Size").fill("0.5");
  for (const [side, factor] of [
    ["Buy", 0.985],
    ["Sell", 1.015],
  ]) {
    await tab(side);
    await field("Limit price").fill((mid * factor).toFixed(6));
    await click("Place Order");
  }
  assert.equal(await chart.locator('[data-level^="order-"]').count(), 2);
  await page
    .getByRole("heading", { name: "Cash Transfer" })
    .evaluate((el) => el.closest("section").scrollIntoView({ block: "start" }));
  await photo("orders");
  await add("Above", 1.00001);
  await add("Below", 0.99999);
  const triggered = page.getByText("Triggered", { exact: true });
  assert.equal(await triggered.count(), 0);
  await click("Quote");
  assert.ok(await button("Add alert").isDisabled());
  await skip(3);
  const toast = page.locator(".city-news").getByText(/Price alert/);
  await toast.waitFor();
  await triggered.first().waitFor();
  console.log("Triggered", await toast.innerText());
  await panel.evaluate((el) => el.scrollIntoView({ block: "start" }));
  await photo("alerts");
  const count = await triggered.count();
  await toast.waitFor({ state: "hidden" });
  await page.setViewportSize({ width: 390, height: 844 });
  await check();
  // Capture the complete stacked phone layout after checking the standard viewport.
  await chart.evaluate((el) => el.scrollIntoView({ block: "start" }));
  const clear = await button("Clear triggered").boundingBox();
  await page.setViewportSize({ width: 390, height: Math.ceil(clear.y + clear.height + 60) });
  await photo("phone");
  await page.setViewportSize(desktop);
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  await page.addInitScript(() => {
    window.duplicateToast = false;
    new MutationObserver(() => {
      if (document.querySelector(".city-news")?.textContent.includes("Price alert")) window.duplicateToast = true;
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
  await page.reload();
  await tab("Exchange");
  await panel.click();
  assert.equal(await triggered.count(), count);
  assert.equal(await page.getByText("Armed", { exact: true }).count(), 4 - count);
  await openChart();
  await assertIndicators();
  assert.equal(await page.evaluate(() => window.duplicateToast), false);
  await click("Clear triggered");
  if (count < 4) {
    await page
      .getByRole("button", { name: /^Remove .* alert at/ })
      .first()
      .click();
    assert.equal(await page.getByText("Armed", { exact: true }).count(), 3 - count);
  }
  assert.equal(await triggered.count(), 0);
  await check();

  await page.goto("http://127.0.0.1:4326/simulation");
  await page.locator("canvas").first().hover();
  for (const name of indicators) {
    assert.equal(await button(name).getAttribute("aria-pressed"), "false");
    await click(name);
    assert.equal(await button(name).getAttribute("aria-pressed"), "true");
  }
  await field("Candle interval, seconds").fill("0.1");
  await page.waitForFunction(() => document.querySelector("svg svg polygon")?.points.numberOfItems >= 12);
  assert.deepEqual(errors, []);
  console.log("Standalone market simulation rendered indicators using independent settings.");
  console.log(
    "Verified persisted settings and alerts, no duplicate toast, console/page errors or horizontal overflow at 1440 and 390 px.",
  );
} catch (error) {
  console.error(errors, (await page.locator("body").innerText()).slice(-3000));
  await page.screenshot({ path: output + "/failure.png" });
  throw error;
} finally {
  await browser.close();
  await server.close();
}
