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
page.setDefaultTimeout(90000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const { cash, click, tab } = controls(page);
const workspace = page.locator(".workspace");

async function primary(selector) {
  const gold = workspace.locator("button.button-primary:visible");
  assert.equal(await gold.count(), 1, JSON.stringify(await gold.allInnerTexts()));
  assert.ok(await gold.isEnabled());
  assert.ok(await gold.evaluate((el, match) => el.matches(match), selector), selector);
  assert.deepEqual(await workspace.locator("button[data-attention]:not(.button-primary):visible").allInnerTexts(), []);
}

async function load(save) {
  const chooser = page.waitForEvent("filechooser");
  await click("Import");
  await (
    await chooser
  ).setFiles({
    name: "Focus.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(save)),
  });
  await click("Confirm");
  await page.getByText("Save imported.").waitFor();
}

try {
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
  const workshop = structuredClone(save);
  const { actor, district } = save;
  // Two ready courses in one branch, plus a handbook and enough points for machining.
  actor.progression.completed = actor.progression.completed.filter((id) => !["Hardworking", "Story"].includes(id));
  Object.assign(actor.progression.metrics, { Handwork: 600, FreightShifts: 100 });
  Object.assign(actor.needs.needs, { Food: 50, Stress: 50 });
  actor.inventory.resources.Food = 18;
  Object.assign(district.neighbors.firms.riverside, { active: true, made: 12, stock: 12 });
  Object.assign(district.academy, {
    tech: ["apprentices", "library", "coldStorage", "agronomy"],
    books: ["agronomy"],
    points: 60,
  });
  await load(save);
  await primary("main button");
  await tab("Exchange");
  await page.locator(".broker-desk").waitFor();
  await primary(".broker-desk button[data-attention=ready]");
  await tab("After hours");
  await primary(".focus-card button[data-attention=ready]");
  await tab("Career");
  await page.locator(".catalogue-controls select").first().selectOption("Handwork");
  await primary("[data-ready-skill=Hardworking][data-attention=ready]");
  assert.equal(await page.locator(".license-actions button[aria-label^=Learn]:enabled").count(), 2);
  await page.locator("[data-ready-skill=Story]").click();
  assert.equal(await page.locator("[data-ready-skill]").count(), 1);
  await tab("Tree");
  await page.locator(".tree-controls select").last().selectOption("Hardworking");
  await primary(".career-inspector button[data-attention=ready]");
  await tab("Institute");
  await page.locator(".study-path > button[aria-expanded=false]").click();
  await primary("[data-tech=machining] button[data-attention=ready]");
  await page.locator("[data-tech=machining] .course-price button").click();
  await primary(".study-path button[data-attention=ready]");

  await click("Settings");
  await load({ ...save, district: { ...district, earned: 250 } });
  await tab("Career");
  await tab("Institute");
  await page.locator(".academy .opportunities").waitFor();
  await page.locator(".study-path > button[aria-expanded=false]").click();
  await page.locator(".study-path .line button:enabled").first().waitFor();
  assert.equal(await page.locator(".academy .study-path .button-primary").count(), 0);

  await click("Settings");
  // Use the original city so a ready skill in the sidebar doesn't take priority over the bench.
  Object.assign(workshop.district.academy, { tech: ["coldStorage"], points: 36 });
  workshop.actor.inventory.resources.Food = 18;
  await load(workshop);
  await tab("Career");
  await tab("Institute");
  await tab("Graph");
  await primary(".subject-inspector[data-tech=apprentices] button[data-attention=ready]");

  await tab("Crafting");
  await tab("Workshop");
  const plan = (name) =>
    page
      .locator(".bench-card")
      .filter({ hasText: name + " ·" })
      .getByRole("button", { name: "Plan" })
      .click();
  await plan("Milled flour");
  await primary(".bench-plan button");
  await page.locator(".bench-plan .button-primary").click();
  await page.getByText("Plan complete", { exact: true }).waitFor();
  await primary(".bench-card button");
  await click("Close plan");
  // Flour is in stock, but preserves also require timber.
  await plan("Fruit preserves");
  assert.ok(
    await page
      .locator(".bench-plan")
      .getByRole("button", { name: /^Make next/ })
      .isDisabled(),
  );
  await primary(".bench-card button");

  await click("Settings");
  actor.needs.needs.Stress = 20;
  await load(save);
  const urgent = ".focus-card button[data-attention=urgent]";
  await primary(urgent);
  await click("Account profile");
  await primary(urgent);
  // Wait for each desk, including lazy-loaded components, before counting the sidebar and main actions together.
  for (const [name, content, owner] of [
    ["Work", ".workplace", urgent],
    ["Crafting", ".bench-break", ".bench-break button[data-attention=urgent]"],
    ["After hours", ".night-counter", ".night-counter button[data-attention=urgent]"],
    ["Career", ".ready-skills", urgent],
    ["City", ".city-map", urgent],
    ["Goods", ".wholesale", urgent],
    ["Exchange", ".broker-desk", urgent],
    ["City Hall", ".city-hall", urgent],
    ["Invest", ".bank-ticket", urgent],
    ["Company", ".company-page", urgent],
    ["Neighbors", ".neighbor-exchange", urgent],
  ]) {
    await tab(name);
    await workspace.locator(content).first().waitFor();
    await primary(owner);
  }

  await click("Settings");
  actor.inventory.circulation.balances.bank += actor.inventory.resources.Money;
  actor.inventory.resources.Money = 0;
  await load(save);
  await tab("Invest");
  await page.locator(".bank-ticket").first().waitFor();
  await primary(urgent);

  await click("Settings");
  actor.inventory.circulation.balances.bank -= 123.45;
  actor.inventory.resources.Money = 123.45;
  actor.needs.needs.Health = 0;
  await load(save);
  const recovery = page.getByRole("dialog", { name: "Your shift ended in the infirmary" });
  await recovery.waitFor();
  assert.equal(await recovery.locator("button.button-primary[data-attention=urgent]:enabled").count(), 1);
  await recovery.getByRole("button").click();
  await recovery.waitFor({ state: "hidden" });
  assert.equal(await cash(), 11110);
  assert.deepEqual(errors, []);
  console.log("Single primary across 13 tabs, ready skills, research and seminar handoff passed.");
} finally {
  await browser.close();
  await server.close();
}
