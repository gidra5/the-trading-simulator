import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { controls } from "./career-controls.mjs";
import { startCity } from "./start-city.mjs";

const output = "test-results/capital-city/endgame";
await mkdir(output, { recursive: true });
const server = await preview({
  configFile: false,
  build: { outDir: process.argv[2] ?? "dist" },
  preview: { host: "127.0.0.1", port: 4312, strictPort: true },
});
const desktop = { width: 1440, height: 1000 };
const phone = { width: 390, height: 844 };
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: desktop, locale: "en-US", reducedMotion: "reduce" });
page.setDefaultTimeout(12000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (e) => {
  if (e.type() === "error") errors.push(e.text());
});
const { click, tab, cash } = controls(page);
const photo = async (name) => page.screenshot({ path: output + "/" + name + ".png", animations: "disabled" });
async function inspect(viewport, selector) {
  await page.setViewportSize(viewport);
  await page.evaluate(() => document.fonts.ready);
  await page
    .locator(selector)
    .first()
    .evaluate((el) => {
      el.scrollIntoView({ block: "start" });
    });
  const overflow = await page.evaluate((selector) => {
    const nodes = [
      document.documentElement,
      ...document.querySelectorAll(".workspace,.workspace > main,.workspace > aside"),
    ];
    for (const panel of document.querySelectorAll(selector)) nodes.push(panel, ...panel.querySelectorAll("*"));
    return nodes
      .filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth && el.getClientRects().length)
      .map((el) => [el.className, el.scrollWidth, el.clientWidth]);
  }, selector);
  assert.deepEqual(overflow, []);
  assert.deepEqual(errors, []);
  console.log(viewport.width, selector, "no overflow");
}
async function exportSave() {
  await click("Settings");
  const download = page.waitForEvent("download");
  await click("Export");
  return JSON.parse(await readFile(await (await download).path(), "utf8"));
}
async function develop(save) {
  // Advance a real exported founder to the funding gate. Keep the public accounts balanced.
  const { actor, district } = save;
  actor.inventory.circulation.balances.bank -= 6000 - actor.inventory.resources.Money;
  Object.assign(actor.inventory.resources, {
    Money: 6000,
    Commodities: 60,
    Tools: 40,
    Engines: 12,
    Food: 48,
    Medicine: 40,
  });
  Object.assign(district, { deliveries: 40, stage: 3 });
  district.metro.open = ["riverside", "foundry"];
  district.metro.levels.foundry = 3;
  district.league.round = 1;
  district.work.honors = ["Entrepreneur", "Science"];
  const chooser = page.waitForEvent("filechooser");
  await click("Import");
  await (
    await chooser
  ).setFiles({ name: "Founder.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(save)) });
  await click("Confirm");
  await page.getByText("Save imported.").waitFor();
  await tab("City");
  await click("Landmarks");
  await click("Map layers");
  await tab("Zoning");
  const lot = page.locator('.map-survey [data-lot="275"]');
  assert.equal(await lot.count(), 0);
  await click("Garden Suburb");
  await click("Enact · $120.00");
  assert.equal(await lot.getAttribute("data-zone"), "ideal");
  await click("Map layers");
  await click("Fund stage 1 · $1,200.00");
  assert.equal(await cash(), 468000);
  await page.getByText("Riverside · Garden Suburb", { exact: true }).waitFor();
  assert.equal(await page.locator(".megaprojects option:checked").innerText(), "Transcontinental Terminal · 1/2");
}
const names = ["Founding Patron", "House of Letters", "Civic Laureate", "Golden Lineage"];
try {
  await page.goto("http://127.0.0.1:4312/game");
  await startCity(page);
  await click("Pause");
  await page.locator(".plan").filter({ hasText: "Market garden" }).click();
  await click("Lot 275 · Vacant lot");
  await develop(await exportSave());
  const works = ".ordinances,.megaprojects";
  await inspect(desktop, works);
  await photo("ordinances-wonders");
  await inspect(phone, works);
  await photo("phone");
  await page.setViewportSize(desktop);
  await click("Settings");
  await page.locator(".chronicle").getByText("Transcontinental Terminal opened stage 1").waitFor();
  const album = page.locator(".family-album");
  await album.locator(".hint-trigger").click();
  assert.equal(await page.locator(".hint-sheet").getByText("Upcoming", { exact: true }).count(), 4);
  await page.keyboard.press("Escape");
  await tab("City");
  await click("Landmarks");
  await page.getByRole("button", { name: /Found a new city/ }).click();
  await page.getByLabel("Your child’s name").fill("Morgan");
  await click("Pass on the business");
  await click("Pause");
  await tab("Career");
  await album.getByText("Morgan · Generation 2").waitFor();
  await album.locator(".hint-trigger").click();
  assert.equal(await page.locator(".hint-sheet").getByText("Inherited", { exact: true }).count(), 4);
  await page.keyboard.press("Escape");
  for (const name of names) await album.getByText(name, { exact: true }).waitFor();
  const heir = await exportSave();
  assert.equal(heir.district.campaign.ancestors.length, 1);
  assert.equal(heir.district.metro.ordinances.riverside, null);
  assert.equal(heir.district.metro.wonders.transcontinental, 0);
  // Public projects belong to a city. Fund them again in the heir's new city.
  await develop(heir);
  await tab("Career");
  await click("Active build & bonuses");
  const ledger = page.locator(".build-groups");
  const summary = await ledger.innerText();
  for (const name of [...names, "Riverside · Garden Suburb", "Transcontinental Terminal · 1/2"])
    assert.ok(summary.includes(name), summary);
  const family = ".build-ledger,.family-album";
  await inspect(phone, family);
  await inspect(desktop, family);
  await photo("dynasty");
  await click("Main menu");
  await click("New city");
  await page.locator(".mode-pick").filter({ hasText: "Open City" }).click();
  await click("Found this city");
  await click("Confirm");
  await click("Pause");
  await tab("City");
  await click("Landmarks");
  const before = await cash();
  await click("Industrial District");
  await click("Enact · Free");
  await page.getByText("Riverside · Industrial District", { exact: true }).waitFor();
  assert.equal(await cash(), before);
  assert.deepEqual(errors, []);
  console.log(
    "Paid and free ordinances, terminal, Chronicle, succession, four inherited crests and active ledger verified. Zero console or page errors.",
  );
} catch (error) {
  console.error(errors, (await page.locator("body").innerText()).slice(-2500));
  await photo("failure");
  throw error;
} finally {
  await browser.close();
  await server.close();
}
