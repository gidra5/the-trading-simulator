import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { trainSeat } from "../server/partners/fixtures.mjs";
import { controls } from "./career-controls.mjs";

const input = process.argv[2] ?? "dist";
const browser = await chromium.launch();
const errors = [];
const start = async (origin) => {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    locale: "en-US",
    reducedMotion: "reduce",
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(7500);
  await page.route("https://skills.test/**", (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/api/partners") return route.fulfill({ json: { rooms: [] } });
    if (pathname === "/version.json") return route.fulfill({ status: 404 });
    return route.fulfill({ path: input + (pathname === "/game" ? "/index.html" : pathname) });
  });
  await page.goto("https://skills.test/game");
  const { click } = controls(page);
  await click("Start working");
  await page.locator(`[data-trade=${origin}]`).click();
  await click("Pause");
  return page;
};

try {
  const crafter = await start("Crafting");
  assert.equal(await crafter.locator(".hand-item").count(), 1);
  assert.equal(await crafter.getByRole("radio", { name: "Work", exact: true }).count(), 0);
  await crafter.close();

  const page = await start("Handwork");
  const { click, button, shifts, tab } = controls(page);
  const radio = (name) => page.getByRole("radio", { name, exact: true });
  const absent = async (locator) => assert.equal(await locator.count(), 0, String(locator));
  const shown = async (locator) => assert.ok(await locator.isVisible(), String(locator));
  const jobs = () => page.locator("[data-job]").evaluateAll((rows) => rows.map((row) => row.dataset.job));
  const duty = page.locator("[data-job=papers] [aria-pressed]");
  assert.deepEqual(await jobs(), ["papers"]);
  await absent(duty);
  await absent(radio("Crafting"));
  await tab("After hours");
  await absent(page.locator(".routine-options"));
  await shifts("papers", 6);
  await page.locator(".practice-strip").click();
  const freight = page.locator("article[data-node=Freight]");
  await shown(freight.locator("[data-metric=Handwork]"));
  await freight.locator(".license-actions button").last().click();
  await shifts("papers", 113);
  assert.deepEqual(await jobs(), ["papers"]);
  await shifts("papers", 1);
  assert.deepEqual(await jobs(), ["papers", "freight"]);
  await shifts("freight", 1);
  await absent(duty);
  console.log("Both openings and immediate queued unlock passed.");

  // Start with just the entry skills of several branches. Reuse the save
  // with further training so the same desks can be checked in both states.
  const snapshot = async () => {
    await click("Settings");
    const file = page.waitForEvent("download");
    await click("Export");
    return JSON.parse(await readFile(await (await file).path(), "utf8"));
  };
  const load = async (save) => {
    const chooser = page.waitForEvent("filechooser");
    await click("Import");
    await (
      await chooser
    ).setFiles({
      name: "Skills.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(save)),
    });
    await click("Confirm");
    await page.getByText("Save imported.").waitFor();
    await tab("Work");
  };
  const study = async (...nodes) => {
    const save = await snapshot();
    trainSeat(save, ...nodes);
    await load(save);
  };
  // A delivery from another founder is visible even with no local copper market.
  const delivery = await snapshot();
  trainSeat(delivery, "Neighbors");
  delivery.actor.inventory.resources.Copper = 2;
  await load(delivery);
  const copper = page.locator(".stockbar .stock-item").filter({ hasText: "Native copper" });
  assert.equal(await copper.locator("b").innerText(), "2");
  await tab("Goods");
  await page.locator(".commodity").first().waitFor();
  await absent(page.locator(".commodity").filter({ hasText: "Native copper" }));
  const road = page.locator(".plan-road");
  const layout = button("Plan layout");
  const priceAlerts = page.locator(".broker-permit > button").filter({ hasText: "Price Alerts" });
  const accountSidebar = page.locator(".workspace > aside");
  await study("Entrepreneur", "Management", "Engineering", "Barter", "PersonalDevelopment", "Government");
  await tab("City");
  assert.equal(await page.locator(".blueprints .plan").count(), 2);
  await absent(road);
  await absent(layout);
  await tab("Crafting");
  await tab("Workshop");
  await shown(page.locator(".bench-card").first());
  await shown(radio("Bakery"));
  await shown(radio("Materials"));
  await absent(radio("Laboratory"));
  await tab("Materials");
  await shown(page.locator('[data-good="Tools"]'));
  await absent(page.locator('[data-good="Food"]'));
  await tab("After hours");
  assert.equal(await page.locator(".routine-options button").count(), 1);
  await tab("Company");
  await page.locator(".registration input").fill("Harbor Works");
  await click("Register for free");
  await shown(page.locator(".crew-hall"));
  await absent(radio("Staff & projects"));
  await tab("City Hall");
  await page.locator(".ward-join").first().click();
  await shown(page.locator(".ward-meeting"));
  await absent(page.locator(".ward-bills"));
  await tab("Goods");
  await tab("Trade desk");
  await shown(page.locator(".trade-desk"));
  await absent(radio("Standing order"));
  await tab("Crafting");
  await shown(page.getByRole("radio", { name: "Materials", exact: true, checked: true }));
  await tab("Goods");
  await shown(page.getByRole("radio", { name: "Trade desk", exact: true, checked: true }));
  await tab("Career");
  const views = page.locator(".course-picker [role=radio]");
  assert.equal(await views.count(), 2);
  await absent(radio("Institute"));
  await tab("Exchange");
  await absent(radio("Limit"));
  await absent(priceAlerts);
  await click("Account profile");
  assert.ok(await accountSidebar.isHidden());
  console.log("Entry-level City, Workshop, Life, Company and Exchange passed.");

  await study("Blueprints", "Hiring", "Laboratory", "PriceAlerts", "TradeDesk", "Duty", "Science", "Legislation");
  await shown(duty);
  await tab("City");
  await shown(road);
  await shown(layout);
  await tab("Crafting");
  await tab("Workshop");
  await tab("Laboratory");
  await tab("After hours");
  assert.equal(await page.locator(".routine-options button").count(), 2);
  await tab("Company");
  await tab("Staff & projects");
  await shown(page.locator(".payroll"));
  await absent(page.locator(".benefit"));
  await tab("City Hall");
  await shown(page.locator(".ward-bills"));
  await tab("Goods");
  await tab("Trade desk");
  await tab("Standing order");
  await shown(page.locator(".desk-presets"));
  await tab("Career");
  assert.equal(await views.count(), 3);
  await tab("Institute");
  await absent(page.locator(".study-path").filter({ hasText: "Publishing desk" }));
  await tab("Exchange");
  await shown(radio("Limit"));
  await shown(priceAlerts);
  await click("Account profile");
  await shown(accountSidebar);
  await study("Publishing");
  await tab("Career");
  await tab("Institute");
  await shown(page.locator(".study-path").filter({ hasText: "Publishing desk" }));
  assert.deepEqual(errors, []);
  console.log("Trained controls, journal, legislation, standing orders and publishing passed.");
} finally {
  await browser.close();
}
