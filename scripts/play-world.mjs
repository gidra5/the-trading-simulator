import { chromium } from "playwright";
import { mkdir, readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { controls } from "./career-controls.mjs";
import { worldId, worldMin, worldMax } from "../src/economy/world.ts";

const output = "test-results/capital-city";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
page.setDefaultTimeout(75000);
const errors = [];
page.on("pageerror", (error) => {
  errors.push(error.message);
  console.error(error.message);
});
const { click, tab, skip, button } = controls(page);
const photo = (name) => page.screenshot({ path: output + "/world-" + name + ".png" });
const map = page.locator(".city-map");
const cell = (i) => page.locator(`[data-cell="${i}"]`);
const choose = (name) => page.locator(".plan").filter({ hasText: name }).click();
async function checkCenter(x, y) {
  const tile = cell(worldId(x, y));
  await tile.waitFor();
  assert.equal(await page.locator(".map-coordinates").textContent(), x + ", " + y);
  const a = await tile.boundingBox(),
    b = await map.boundingBox();
  assert.ok(
    Math.abs(a.x + a.width / 2 - (b.x + b.width / 2)) < 1 && Math.abs(a.y + a.height / 2 - (b.y + b.height / 2)) < 1,
    "The requested lot must be in the middle of the screen",
  );
}
async function checkMapControls() {
  const hiring = await page.locator(".hiring-hall").boundingBox();
  for (const name of [".map-forecast", ".camera-controls"]) {
    const box = await page.locator(name).boundingBox();
    assert.ok(
      box.y + box.height <= hiring.y || box.x >= hiring.x + hiring.width,
      name + " is obscured by the hiring notice",
    );
  }
  await page.locator(".map-forecast button").click();
  await page.locator(".map-weather-report").waitFor();
  await page.locator(".map-forecast button").click();
}
async function goTo(x, y) {
  await click("City directory");
  await page.getByLabel("X coordinate").fill(String(x));
  await page.getByLabel("Y coordinate").fill(String(y));
  await click("Go to");
  await page.locator(".directory").waitFor({ state: "hidden" });
  await checkCenter(x, y);
}

try {
  await page.goto(process.argv[2] ?? "http://127.0.0.1:4182/game");
  await click("Choose a scenario");
  await page.locator(".mode-pick").last().click();
  await page.getByLabel("City seed").fill("1729");
  await click("Found this city");
  await click("Pause");
  await checkCenter(12, 11);

  const garden = worldId(23, 11),
    pharmacy = worldId(24, 11),
    depot = worldId(25, 11);
  await goTo(23, 11);
  await click("Plan layout");
  await choose("Market garden");
  await cell(garden).click();
  await choose("Pharmacy");
  await cell(garden).focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(await page.evaluate(() => document.activeElement.dataset.cell), String(pharmacy));
  await page.keyboard.press("Enter");
  await choose("Freight depot");
  await cell(depot).click();
  await button("Build 3 · $0.00").waitFor();
  const box = await map.boundingBox();
  const start = { x: box.x + box.width * 0.5, y: box.y + box.height * 0.52 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x - 185, start.y - 91, { steps: 6 });
  await page.mouse.up();
  assert.equal(await map.getAttribute("data-borough"), "foundry");
  assert.equal(await page.locator(".blueprint").count(), 3);
  await click("Build 3 · $0.00");
  await cell(garden).click();
  await click("Route output");
  await cell(pharmacy).click();
  await page.getByText("To Pharmacy · lot 265").waitFor();
  await cell(pharmacy).click();
  await click("Hire · $1.00 per batch");
  await skip(6);
  await page.getByText("On the way to work", { exact: true }).waitFor();
  await page.locator('.map-trip[data-kind="freight"]').first().waitFor();
  await photo("pipeline");
  await skip(54);
  assert.ok(Number(await page.locator(".stockbar span").filter({ hasText: "Medicine" }).locator("b").innerText()) > 0);
  await cell(garden).click();
  await button("Disconnect").waitFor();
  await photo("industry");

  const x = 16 - 5208 * 96,
    y = 11 + 5208 * 96;
  const station = worldId(x, y),
    mill = worldId(x - 1, y);
  await goTo(x, y);
  assert.equal(await cell(station).getAttribute("data-terrain"), "station");
  await click("City directory");
  await page.locator(".city-bookmarks summary").click();
  await page.getByLabel("Name this location").fill("Western timber");
  await click("Save location");
  await page.locator(".city-bookmark button").first().click();
  await cell(mill).click();
  await choose("Sawmill");
  assert.match(await cell(mill).getAttribute("aria-label"), /Sawmill$/);
  await tab("Goods");
  await tab("City");
  await checkCenter(x, y);
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  const file = page.waitForEvent("download");
  await click("Export");
  const { district } = JSON.parse(await readFile(await (await file).path(), "utf8"));
  assert.equal(district.metro.center, station);
  assert.equal(district.plots[mill].kind, "mill");
  assert.equal(Object.keys(district.plots).length, 4);
  assert.ok(district.network.lines.some((line) => line.from === garden && line.to === pharmacy));
  await page.reload();
  await checkCenter(x, y);
  await cell(mill).click();
  await photo("railhead");
  await checkMapControls();
  await click("Close");
  await page.setViewportSize({ width: 390, height: 844 });
  await checkMapControls();
  await photo("railhead-phone");
  await page.setViewportSize({ width: 1440, height: 900 });

  await cell(mill).click();
  await click("Hire · $1.00 per batch");
  await click("Route output");
  await page.locator(".route-targets button").filter({ hasText: "Freight depot" }).first().click();
  await page
    .getByText(/By rail ·/)
    .first()
    .waitFor();
  await skip(24);
  await tab("Goods");
  await tab("Logistics");
  await page.getByText(/aboard/).waitFor();
  await photo("freight-train");
  await tab("City");
  await goTo(worldMin, worldMin);
  await cell(worldId(worldMin, worldMin)).focus();
  await page.keyboard.press("ArrowLeft");
  assert.equal(await page.evaluate(() => document.activeElement.dataset.cell), String(worldId(worldMin, worldMin)));
  await click("City directory");
  await page.locator(".city-bookmarks summary").click();
  await page.locator(".city-bookmark button").filter({ hasText: "Western timber" }).click();
  await checkCenter(x, y);
  await skip(120);
  await skip(60);
  assert.ok(Number(await page.locator(".stockbar span").filter({ hasText: "Timber" }).locator("b").innerText()) > 0);
  await goTo(worldMax, worldMax);
  await photo("corner");
  await page.setViewportSize({ width: 390, height: 844 });
  await click("City directory");
  const directory = page.locator(".directory");
  await directory.waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  assert.ok(await directory.evaluate((d) => d.scrollWidth <= d.clientWidth + 1), "City directory overflows on a phone");
  await photo("phone-directory");
  await directory
    .locator("article")
    .filter({ hasText: "Riverside" })
    .getByRole("button", { name: "Center here" })
    .click();
  await checkCenter(12, 11);
  await photo("phone");
  await click("City directory");
  await directory
    .locator("article")
    .filter({ hasText: "Ironworks" })
    .getByRole("button", { name: "Center here" })
    .click();
  await checkCenter(36, 11);
  await goTo(23, 11);
  await cell(garden).click();
  await button("Disconnect").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Supplied a pharmacy across district lines, saved a remote sawmill, visited both map corners, returned by phone and verified the supply line.",
  );
} catch (error) {
  console.error((await page.locator("body").innerText()).slice(0, 2400));
  await photo("failure");
  throw error;
} finally {
  await browser.close();
}
