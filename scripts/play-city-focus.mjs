import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { controls } from "./career-controls.mjs";

const server = await preview({
  configFile: false,
  build: { outDir: process.argv[2] ?? "dist" },
  preview: { host: "127.0.0.1", port: 0 },
});
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  locale: "en-US",
  reducedMotion: "reduce",
});
page.setDefaultTimeout(60000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (e) => {
  if (e.type() === "error") errors.push(e.text());
});
const { click, tab } = controls(page);
const map = page.locator(".city-map");
const bar = page.locator(".construction-bar");
const lot = (i) => page.locator(`[data-cell="${i}"]`);
const coordinates = () => page.locator(".map-coordinates").textContent();

async function openCity() {
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/game`);
  await click("Choose a scenario");
  await page.locator(".mode-pick").filter({ hasText: "Open City" }).click();
  await page.getByLabel("City seed").fill("17");
  await click("Found this city");
  await click("Pause");
  await click("Settings");
  const download = page.waitForEvent("download");
  await click("Export");
  const save = JSON.parse(await readFile(await (await download).path(), "utf8"));
  const { actor, district } = save;
  // Leave Local hiring ready to learn, with a strike and two vacancies behind it.
  actor.progression.completed = actor.progression.completed.filter(
    (id) => !["LocalHiring", "Staffing", "Automation"].includes(id),
  );
  actor.progression.metrics.Builds = 3;
  actor.inventory.circulation.strike = 274;
  Object.assign(actor.inventory.resources, { Food: 12, Commodities: 20 });
  district.deliveries = 3;
  district.contracts = [{ town: "orchard", cargo: { Food: 3 }, reward: 55, due: 0 }];
  district.blueprint = [{ i: 278, kind: "farm" }];
  for (const i of [274, 275, 277]) {
    district.plots[i] = {
      kind: "farm",
      level: 2,
      paused: false,
      paid: 0,
      wear: i === 274 ? 100 : 0,
      gear: null,
      cap: null,
    };
    district.network.shops[i] = {
      shift: i === 274 ? "working" : "vacant",
      wageBand: 0,
      until: 0,
      input: {},
      output: 0,
      batches: 0,
    };
  }
  const chooser = page.waitForEvent("filechooser");
  await click("Import");
  await (
    await chooser
  ).setFiles({ name: "City.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(save)) });
  await click("Confirm");
  await page.getByText("Save imported.").waitFor();
  await tab("City");
  await map.waitFor();
}

async function primary(owner, label) {
  const gold = page.locator(".workspace .button-primary:visible");
  assert.equal(await gold.count(), 1, JSON.stringify(await gold.allTextContents()));
  assert.ok(await gold.isEnabled());
  assert.ok(await gold.evaluate((button, selector) => !!button.closest(selector), owner));
  assert.match(await gold.innerText(), label);
}

async function focus() {
  const card = page.locator(".focus-card");
  assert.match(await card.innerText(), /Learn Local hiring/);
  await primary(".focus-card", /^Learn$/);
  await lot(275).press("Enter");
  await bar.getByText("Learn Local hiring").waitFor();
  await primary(".focus-card", /^Learn$/);
  await card.getByRole("button").click();
  await primary(".focus-card", /^Settle strike/);
  await lot(274).press("Enter");
  await primary(".construction-bar", /^Settle strike/);
  await bar.getByRole("button", { name: /^Settle strike/ }).click();
  await primary(".construction-bar", /^Maintain/);
  await lot(275).press("Enter");
  await primary(".construction-bar", /^Hire ·/);
  await bar.getByRole("button", { name: "Close", exact: true }).click();
  await primary(".construction-bar", /^Build 1/);
  await click("Clear plan");
  await primary(".manifest", /^Deliver$/);

  await page.locator("[data-desk-button=works]").click();
  await primary(".city-side", /^Build ·/);
  await lot(274).press("Enter");
  await primary(".construction-bar", /^Maintain/);
  await lot(276).press("Enter");
  await primary(".city-side", /^Build ·/);
  await page.locator("[data-desk-button=freight]").click();
  await lot(277).press("Enter");
  await primary(".construction-bar", /^Hire ·/);
  await tab("Goods");
  await tab("City");
  await primary(".manifest", /^Deliver$/);
}

async function navigate() {
  const travel = page.locator(".travel");
  const lookup = page.locator(".map-lookup");
  const x = lookup.locator("[name=x]");
  for (const reset of [
    () => lot(853).press("Home"),
    () => click("Return to the center"),
    () => page.locator(".overview").press("Enter"),
  ]) {
    await travel.click();
    await x.fill("37");
    await click("Go to");
    await lookup.waitFor({ state: "hidden" });
    await lot(853).press("+");
    await reset();
    assert.equal(await map.getAttribute("data-borough"), "foundry");
    assert.equal(await coordinates(), "36, 11");
    assert.equal(await map.getAttribute("data-zoom"), "1.00");
  }
  await travel.click();
  const view = await map.getAttribute("viewBox");
  for (const invalid of ["9999999", "1.5", ""]) {
    await x.fill(invalid);
    // Exercise the handler even when HTML range or step validation would stop submission.
    await lookup.evaluate((form) => {
      form.noValidate = true;
      form.requestSubmit();
    });
    assert.equal(await map.getAttribute("viewBox"), view);
    assert.equal(await page.locator(".directory").getAttribute("data-dialog-state"), "open");
  }
  await x.fill("12");
  await click("Go to");
  await lookup.waitFor({ state: "hidden" });
  assert.equal(await coordinates(), "12, 11");

  await click("Map layers");
  await tab("Workers");
  const find = () => click("Find a problem · 2");
  await find();
  assert.equal(await coordinates(), "11, 11");
  // Drag one tile east without changing the last focused problem.
  const { x: left, y, width, height } = await map.boundingBox();
  const scale = await map.evaluate((svg) => svg.getScreenCTM().a);
  await page.mouse.move(left + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(left + width / 2 - 100 * scale, y + height / 2 - 50 * scale);
  await page.mouse.up();
  assert.equal(await coordinates(), "12, 11");
  await find();
  assert.equal(await coordinates(), "13, 11");
  await find();
  assert.equal(await coordinates(), "11, 11");
}

try {
  await openCity();
  await focus();
  await navigate();
  assert.deepEqual(errors, []);
  console.log("City focus, borough resets, coordinate lookup and problem cycling passed.");
} catch (error) {
  console.error(errors, (await page.locator("body").innerText()).slice(0, 2800));
  throw error;
} finally {
  await browser.close();
  await server.close();
}
