import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { trainSeat } from "../server/partners/fixtures.mjs";
import { startCity } from "./start-city.mjs";
import { controls } from "./career-controls.mjs";

const output = "test-results/capital-city/journey-balance";
await mkdir(output, { recursive: true });
const server = await preview({
  configFile: false,
  build: { outDir: process.argv[2] ?? "dist" },
  preview: { host: "127.0.0.1", port: 4318, strictPort: true },
});
const desktop = { width: 1440, height: 900 };
const phone = { width: 390, height: 844 };
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: desktop, locale: "en-US", reducedMotion: "reduce" });
page.setDefaultTimeout(20000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (e) => {
  if (e.type() === "error") errors.push(e.text());
});
const { click, tab, shifts, skip, milestone, cash } = controls(page);
const photo = (name) => page.screenshot({ path: output + "/" + name + ".png", animations: "disabled" });
async function checkHint(pattern, selector = ".freight-title") {
  await page.locator(selector + " .hint-trigger").click();
  const sheet = page.locator(".hint-sheet");
  if (pattern) assert.match(await sheet.innerText(), pattern);
  else assert.equal(await sheet.locator(".journey-step").count(), 0);
  await page.keyboard.press("Escape");
  await sheet.waitFor({ state: "hidden" });
}
const plan = (name) => page.locator(".blueprints .plan").filter({ hasText: name });

async function inspect() {
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(() =>
    [
      ...document.querySelectorAll(
        "html, .game-shell, .workspace, .workspace > *, .shift-progress, .journey-step, .construction-bar, .bench-card, .bench-row, .bench-margin",
      ),
    ]
      .filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth)
      .map((el) => [el.className, el.scrollWidth, el.clientWidth]),
  );
  assert.deepEqual(overflow, []);
  assert.deepEqual(errors, []);
}

async function checkScreens() {
  await inspect();
  await page.setViewportSize(phone);
  await inspect();
  await page.setViewportSize(desktop);
}

async function load(save) {
  const chooser = page.waitForEvent("filechooser");
  await click("Import");
  await (
    await chooser
  ).setFiles({ name: "Journey.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(save)) });
  await click("Confirm");
  await page.getByText("Save imported.").waitFor();
  if (save.district.metro.levels.heights === 3) await click("Keep playing");
  await tab("City");
}

try {
  await page.goto("http://127.0.0.1:4318/game");
  await startCity(page);
  await click("Pause");
  await checkHint(/Buy a garden or sawmill/);
  const budget = await cash();
  assert.equal(await plan("Market garden").locator("b").innerText(), "$32.00");
  assert.equal(await plan("Sawmill").locator("b").innerText(), "$36.00");
  await plan("Market garden").click();
  await page
    .locator(".construction-bar")
    .getByText(/\$9.00 base per cycle.*Owner operated/)
    .waitFor();
  await click("Lot 275 · Vacant lot");
  assert.equal(await cash(), budget - 3200);
  await page.getByRole("button", { name: /Apartments · 0\/2/ }).click();
  await page.locator("article[data-node=Housebuilding] [data-metric=Shipments]").first().waitFor();
  await tab("City");
  await checkHint(/first freight order.*Pharmacy/);
  await skip(36);
  await click("Deliver");
  await checkHint(/second order.*Tool shop/);
  const firstSale = await cash();
  await plan("Sawmill").click();
  await page
    .locator(".construction-bar")
    .getByText(/base per cycle.*Unstaffed/)
    .waitFor();
  await click("Lot 276 · Vacant lot");
  assert.equal(await cash(), firstSale - 3600);
  await page.setViewportSize({ width: 320, height: 740 });
  await page.locator(".hiring-hall button").filter({ hasText: "Sawmill" }).click();
  await inspect();
  await photo("vacancy");
  await click("Stop");
  assert.equal(await page.locator(".hiring-hall").count(), 0);
  await click("Start");
  await page.locator(".hiring-hall button").filter({ hasText: "Sawmill" }).waitFor();
  assert.equal(await page.getByRole("button", { name: /^Hire ·/ }).count(), 0);
  await click("Learn Local hiring");
  await click("Hire · $1.00 per batch");
  await page.locator(".workplace-meta").getByText("Leaving home next cycle").waitFor();
  assert.equal(await page.locator(".workplace-meta select").count(), 0);
  await inspect();
  await page.setViewportSize(desktop);
  await click("Close");
  // Queue Charters before the second delivery. Extra paper shifts
  // cannot substitute for delivering the next order.
  assert.equal(await page.locator(".specialty").count(), 0);
  await tab("Career");
  await page.locator(".catalogue-controls select").first().selectOption("Entrepreneur");
  await page.locator("article[data-node=Charters] .license-actions button").last().click();
  assert.match(await page.locator(".agenda-next [data-metric=Shipments]").innerText(), /1\s*\/\s*2/);
  await shifts("papers", 12);
  assert.deepEqual(await milestone("Shipments"), { value: 1, max: 2 });
  await checkScreens();
  await photo("work-onboarding");
  await tab("City");
  await skip(36);
  await page.locator(".manifest.ready button").first().click();
  await click("Learn Housebuilding");
  assert.equal(await plan("Apartments").locator("b").innerText(), "$96.00");
  const beforeHomes = await cash();
  await plan("Apartments").click();
  await click("Lot 277 · Vacant lot");
  assert.equal(await cash(), beforeHomes - 9600);
  await click("Lot 277 · Apartments");
  const site = page.locator(".construction-bar");
  await site.getByText(/food due in/).waitFor();
  await skip(24);
  await site.getByText(/^[1-9]\d* \/ \d+ tenants/).waitFor();
  await checkScreens();
  await photo("apartments");
  await click("Close");
  await checkHint(/Choose your City Charter/);
  await tab("Goods");
  assert.equal(await page.locator(".specialty,.desk-tools").count(), 0);
  // Unclaimed skills take priority over the specialty in the shared card.
  const focus = page.locator(".focus-card");
  await focus.getByText("Learn Freight shifts").waitFor();
  await tab("City");
  await page.locator(".specialty").filter({ hasText: "Manufacturer" }).click();
  await checkHint(/Exchange Tower.*0\/3/);
  await checkScreens();
  await page.locator(".city-news [role=status] > div").waitFor({ state: "hidden" });
  await photo("city-milestone");
  await tab("Work");
  await page.locator(".practice-strip").waitFor();

  // Exercise later unlocks through a real export and import with a matching bank debit.
  await click("Settings");
  const download = page.waitForEvent("download");
  await click("Export");
  const save = JSON.parse(await readFile(await (await download).path(), "utf8"));
  assert.deepEqual(save.actor.progression.completed, [
    "Handwork",
    "Wholesale",
    "Entrepreneur",
    "LocalHiring",
    "Charters",
    "Housebuilding",
  ]);
  assert.ok(save.district.network.shops[275].batches > 0);
  // Check the specialty shortcut once the earlier skills have been learned.
  const specialty = structuredClone(save);
  specialty.district.charter = null;
  trainSeat(specialty, "Freight", "Duty", "Blueprints", "Renovations", "Neighbors", "Trading", "Investment");
  await load(specialty);
  await tab("Goods");
  await focus.getByText("Permanent specialty").waitFor();
  await focus.getByRole("button", { name: "Open City" }).click();
  await page.locator(".city-side[data-desk=freight] .specialty").first().waitFor();
  assert.equal(await focus.locator("button").count(), 0);
  await click("Settings");

  // A letter, two honors and a specialty are ready on the same paused save.
  const late = structuredClone(specialty);
  trainSeat(late, "Honors", "Mentoring", "Listing");
  const { work, finance, academy, company } = late.district;
  Object.assign(late.district, { stage: 3, earned: 400, charter: "maker", contracts: [] });
  work.shifts.papers = late.actor.progression.metrics.Handwork = 500;
  work.honors = ["Handwork"];
  work.deals = { Handwork: "partner", Investment: "cash" };
  academy.points = 60;
  finance.income = 100;
  company.name = "Union Works";
  const { balances } = late.actor.inventory.circulation;
  balances.industry += balances.bank - 99.5;
  balances.bank = 99.5;
  await load(late);
  await tab("Work");
  const primary = page.locator(".workspace .button-primary:visible");
  assert.equal(await primary.innerText(), "Become a partner");
  await primary.click();
  for (const id of ["Entrepreneur", "Investment"]) {
    assert.equal(await primary.getAttribute("data-attention"), "ready");
    assert.equal(await primary.evaluate((button) => button.closest("[data-honor]").dataset.honor), id);
    await primary.click();
  }
  assert.match(await primary.innerText(), /Choose a specialty/);

  // A deposit supplies the last fifty cents of the bank's $100 offering.
  await tab("Invest");
  const listing = page.getByRole("button", { name: /Go public/ });
  assert.ok(await listing.isDisabled());
  assert.equal(await primary.innerText(), "Deposit $0.50");
  await primary.click();
  assert.ok(await listing.isEnabled());
  assert.match(await primary.innerText(), /Go public/);
  await primary.click();
  assert.equal(await primary.innerText(), "Confirm public offering");
  await primary.click();
  await page.getByText(/Public company ·/).waitFor();
  await click("Settings");

  // A single delivery can unlock several trained plans, even when dispatched outside City.
  const freight = structuredClone(save);
  trainSeat(freight, "Warehousing", "Engineering");
  freight.actor.inventory.resources.Food = 3;
  freight.district.trucks.orchard = 0;
  freight.district.contracts = [
    { town: "orchard", cargo: { Food: 3 }, reward: 55, due: 0 },
    { town: "quarry", cargo: { Tools: 8 }, reward: 66, due: freight.district.cycle + 2 },
    { town: "station", cargo: { Tools: 8 }, reward: 66, due: freight.district.cycle + 10 },
  ];
  await load(freight);
  assert.equal(await primary.innerText(), "Learn");
  await tab("Crafting");
  assert.equal(await primary.innerText(), "Learn");
  await tab("Workshop");
  assert.equal(await primary.innerText(), "Learn");
  await tab("Goods");
  assert.equal(await page.locator(".city-side-compact .manifest").count(), 2);
  assert.equal(await page.locator(".manifest.urgent button:disabled").count(), 1);
  assert.equal(await page.locator(".manifest .button-primary").count(), 0);
  await page.locator(".manifest.ready button").click();
  await page
    .locator(".city-news")
    .getByText(/Freight depot · Cold Vault unlocked/)
    .waitFor();
  await click("Settings");

  // Keep the untimed order first in the list while the closest deadline gets the highlight.
  const stocked = structuredClone(freight);
  trainSeat(stocked, "Reading");
  const { circulation, resources } = stocked.actor.inventory;
  resources.Tools = 8;
  stocked.district.trucks = { orchard: 0, quarry: 0, station: 0 };
  stocked.actor.needs.needs.Stress = 7;
  circulation.plots.Food = 0;
  circulation.balances.bank += circulation.balances.wholesale;
  circulation.balances.wholesale = 0;
  await load(stocked);
  assert.equal(await page.locator(".manifest.ready button:enabled").count(), 3);
  assert.equal(await page.locator(".manifest .button-primary").count(), 0);
  assert.equal(await primary.innerText(), "Take a break");
  await tab("Crafting");
  assert.equal(await primary.innerText(), "Take a break");
  assert.equal(await primary.getAttribute("data-attention"), "urgent");

  // Simulate stale clicks after the allotment, buyer or reader runs out.
  const staleClick = async (control) => {
    assert.ok(await control.isDisabled());
    await control.evaluate((button) => {
      button.disabled = false;
      button.click();
    });
  };
  const food = page.locator('.hand-item[data-good="Food"]');
  await staleClick(food.locator(".make-batch button").first());
  await staleClick(food.locator(".cash-sale"));
  assert.equal(await page.locator(".hand-workshop output").count(), 0);
  await tab("After hours");
  await staleClick(page.locator(".routine-options button").last());
  assert.equal(await page.locator(".daily-routine output").count(), 0);
  await click("Settings");

  stocked.actor.needs.needs.Stress = 90;
  trainSeat(stocked, "Freight", "Duty", "Blueprints", "Renovations", "Neighbors", "Trading", "Investment");
  await load(stocked);
  assert.equal(await primary.innerText(), "Deliver");
  assert.equal(await primary.getAttribute("data-attention"), "urgent");
  assert.equal(await page.locator(".manifest.urgent .button-primary").count(), 1);
  await primary.click();
  assert.equal(await primary.getAttribute("data-attention"), "ready");
  await click("Settings");

  trainSeat(save, "Power", "Clinics");
  const { inventory } = save.actor;
  inventory.circulation.balances.bank -= 1200 - inventory.resources.Money;
  inventory.resources.Money = 1200;
  save.district.deliveries = 6;
  await load(save);
  await checkHint(/Exchange Tower.*0\/3/);
  assert.equal(await plan("Substation").locator("b").innerText(), "$140.00");
  assert.equal(await plan("Windmill").locator("b").innerText(), "$270.00");
  await plan("Substation").click();
  await checkHint(/two lots per relay/, ".construction-bar .layout-line");
  await plan("Pharmacy").click();
  await page
    .locator(".construction-bar")
    .getByText(/\+\$6.00 net per cycle/)
    .waitFor();
  await checkScreens();
  await tab("Crafting");
  await tab("Workshop");
  const bread = page.locator(".bench-card").filter({ hasText: "Bakery loaves" });
  await bread.locator(".bench-margin").waitFor();
  // The earlier unlock can land on the bakery demand bonus. Two loaves
  // have a combined raw cost of $7.50 at either price.
  const inDemand = await bread.getByText("In demand · +35%").isVisible();
  assert.equal(
    await bread.locator(".bench-margin").innerText(),
    inDemand ? "+$6.50 vs raw · +87% per batch" : "+$2.50 vs raw · +33% per batch",
  );
  // Flour and bread are the only bakery recipes before research.
  assert.equal(await page.locator(".bench-margin").count(), 2);
  await inspect();
  await photo("crafting-margins");
  await page.setViewportSize(phone);
  await page.locator(".bench-grid").evaluate((el) => el.scrollIntoView({ block: "center" }));
  await inspect();
  await photo("phone");
  await page.setViewportSize(desktop);

  await click("Settings");
  trainSeat(save, "CityPlanning");
  save.district.stage = 3;
  save.district.deliveries = 24;
  await load(save);
  await checkHint(/1\/4 borough landmarks/);
  await click("Settings");
  save.district.metro.open = ["riverside", "foundry", "uptown", "heights"];
  save.district.metro.levels = { foundry: 3, uptown: 3, heights: 3 };
  await load(save);
  await plan("Windmill").waitFor();
  await checkHint(null);
  await inspect();
  console.log(
    "Shifts, freight, charter, landmarks, blueprints and batch margins passed. No errors or overflow at 1440px and 390px.",
  );
} catch (error) {
  console.error(errors, (await page.locator("body").innerText()).slice(0, 2800));
  await photo("failure");
  throw error;
} finally {
  await browser.close();
  await server.close();
}
