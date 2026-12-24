import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { controls } from "./career-controls.mjs";

const dir = "test-results/capital-city/infrastructure";
await mkdir(dir, { recursive: true });
const server = await preview({
  configFile: false,
  build: { outDir: process.argv[2] || "dist" },
  preview: { host: "127.0.0.1", port: 4299 },
});
const origin = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
page.setDefaultTimeout(45000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.stack));
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text());
});
const { click, skip, tab, cash } = controls(page);
const cell = (i) => page.locator(`[data-cell="${i}"]`);
const inspect = (i) => cell(i).press("Enter");
const bar = page.locator(".construction-bar");
const build = async (i, title) => {
  await inspect(i);
  await page.locator(".plan").filter({ hasText: title }).click();
  assert.ok((await cell(i).getAttribute("aria-label")).endsWith(title));
};
const shot = async (name) => {
  await page.mouse.move(0, 0);
  await page.screenshot({ path: dir + "/" + name + ".png" });
  assert.ok(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        [...document.querySelectorAll(".map-key,.construction-bar,.blueprints,.workplace-meta")].every(
          (e) => e.scrollWidth <= e.clientWidth + 1,
        ),
    ),
    name,
  );
};
const forecast = async (rule) => {
  const button = page.locator(".map-forecast button");
  await button.click();
  const report = page.locator(".map-weather-report");
  assert.match(await report.innerText(), rule);
  const sky = await page.locator(".city-map").getAttribute("data-weather");
  const rules = {
    clear: /normal rates/,
    showers: /1 extra food/,
    heat: /parks or Cold Vaults/,
    wind: /working windmill/,
    snow: /Off-road carts take 1 extra cycle/,
  };
  assert.match(await report.locator("p").nth(1).innerText(), rules[sky]);
  await button.click();
};
const zone = (i) => page.locator(`.map-survey [data-lot="${i}"]`).getAttribute("data-zone");
const names = ["Cold Vault", "Rail Switchyard", "Power Substation", "Union Hall"];
try {
  await page.goto(origin + "ui-kit");
  for (const title of names) {
    const model = page.getByRole("img", { name: title, exact: true });
    await model.waitFor();
    assert.ok(
      await model.locator(".workshop").evaluate((g) => {
        const { x, y, width, height } = g.getBBox();
        return width > 100 && height > 85 && x >= -92 && x + width <= 92 && y >= -116 && y + height <= 46;
      }),
      title,
    );
  }
  await page
    .getByRole("img", { name: names[0], exact: true })
    .locator("../..")
    .screenshot({ path: dir + "/ui-kit.png" });
  assert.deepEqual(errors, []);
  await page.goto(origin + "game");
  await click("Choose a scenario");
  await page.locator(".mode-pick").last().click();
  await page.getByLabel("City seed").fill("17");
  await click("Found this city");
  await click("Pause");
  await forecast(/Spring.*25%/s);
  await build(276, "Sawmill");
  await build(272, "Windmill");
  await build(274, names[2]);
  await build(250, names[0]);
  await build(300, names[1]);
  await build(277, "Apartments");
  await build(253, names[3]);
  await inspect(275);
  assert.match(await bar.innerText(), /Grid.*Livability -2/s);
  await inspect(276);
  assert.match(await bar.innerText(), /\+1 Power/);
  await shot("buildings");
  await click("Map layers");
  await tab("Zoning");
  assert.equal(await zone(276), "conflict");
  assert.equal(await zone(277), "conflict");
  assert.equal(await zone(274), "grid");
  assert.equal(await zone(275), "grid");
  const conflicts = page.locator('.map-survey [data-zone="conflict"]');
  assert.equal(await conflicts.count(), 2);
  await shot("zoning");
  await build(301, "City park");
  await inspect(277);
  assert.match(await bar.innerText(), /Park buffer/);
  assert.equal(await zone(277), "ideal");
  assert.equal(await zone(276), "grid");
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await conflicts.count(), 0);
  assert.equal(await zone(275), "grid");
  await shot("phone");
  await page.setViewportSize({ width: 1440, height: 900 });
  await click("Map layers");
  await inspect(276);
  const upgrade = page.getByRole("button", { name: /^Upgrade ·/ });
  await upgrade.click();
  await skip(6);
  assert.match(await bar.innerText(), /Wear 2%/);
  await upgrade.click();
  for (let i = 0; i < 6 && !(await bar.innerText()).includes("Worn"); i++) await skip(i ? 18 : 102);
  assert.match(await bar.innerText(), /Level 3.*Worn/s);
  await shot("maintenance");
  const before = await cash();
  await click("Maintain · $8");
  assert.equal(await cash(), before - 800);
  assert.match(await bar.innerText(), /Wear 0%/);
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  await page.reload();
  await inspect(276);
  assert.match(await bar.innerText(), /Level 3.*Wear 0%/s);
  for (const [j, i] of [250, 300, 274, 253].entries())
    assert.ok((await cell(i).getAttribute("aria-label")).endsWith(names[j]));
  for (const [season, rule] of [
    ["summer", /50%/],
    ["fall", /10%/],
    ["winter", /12%.*blankets/s],
  ]) {
    for (let i = 0; i < 5 && (await page.locator(".city-map").getAttribute("data-season")) !== season; i++)
      await skip(72);
    assert.equal(await page.locator(".city-map").getAttribute("data-season"), season);
    await forecast(rule);
    const sky = season === "summer" ? "heat" : season === "winter" ? "snow" : null;
    if (sky && (await page.locator(".city-map").getAttribute("data-weather")) !== sky) {
      await skip(72);
      assert.equal(await page.locator(".city-map").getAttribute("data-weather"), sky);
      await forecast(rule);
    }
  }
  assert.match(await bar.innerText(), /Wear 100%.*Needs overhaul/s);
  await build(275, "Market garden"); // A second workshop unlocks the Logistics ledger.
  await tab("Goods");
  await tab("Logistics");
  await page.getByRole("combobox", { name: "Show", exact: true }).selectOption("attention");
  const mill = page.locator(".dispatch-ledger article").filter({ hasText: "Sawmill" });
  assert.equal(await mill.count(), 1);
  assert.match(await mill.innerText(), /Needs overhaul/);
  await mill.getByRole("button", { name: "Find on map" }).click();
  await click("Maintain · $8");
  await tab("Goods");
  await tab("Logistics");
  await page.getByRole("combobox", { name: "Show", exact: true }).selectOption("attention");
  assert.equal(await mill.count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Infrastructure, UI kit, zoning, seasons, maintenance and reload passed. No page errors or horizontal overflow.",
  );
} catch (error) {
  console.error(errors, (await page.locator("body").innerText()).slice(0, 1500));
  await page.screenshot({ path: dir + "/failure.png" });
  throw error;
} finally {
  await browser.close();
  await server.close();
}
