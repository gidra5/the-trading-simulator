import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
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
const { click, tab, shifts, skip } = controls(page);
const photo = (name) => page.screenshot({ path: output + "/" + name + ".png", animations: "disabled" });
const step = page.locator(".journey-step");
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
  await click("Start working");
  const strip = page.locator(".shift-progress");
  for (const [count, goal, label, extra] of [
    [0, 3, "Freight & automatic duty", 0],
    [2, 3, "Freight & automatic duty", 2],
    [3, 6, "Library & study", 1],
    [6, 10, "First career license · $5", 3],
    [10, 10, "First career license · $5", 4],
  ]) {
    if (extra) await shifts("papers", extra);
    await strip.getByText(label, { exact: true }).waitFor();
    assert.ok((await strip.innerText()).includes(count + "/" + goal + " shifts"));
    assert.deepEqual(await strip.locator("progress").evaluate((el) => [el.value, el.max]), [count, goal]);
    await checkScreens();
    if (count === 2) await photo("work-onboarding");
  }
  await tab("Career");
  await click("Learn Entrepreneurship · $5.00");
  await click("Pause");
  await step.getByText(/Build your first business/).waitFor();
  await plan("Market garden").click();
  await page
    .locator(".construction-bar")
    .getByText(/\$9.00 base per cycle/)
    .waitFor();
  await click("Lot 275 · Vacant lot");
  await step.getByText(/first freight order.*Pharmacy/).waitFor();
  await skip(12);
  await click("Deliver");
  await step.getByText(/second order.*Tool shop/).waitFor();
  await skip(30);
  await page.locator(".manifest.ready button").first().click();
  await step.getByText(/Choose your City Charter/).waitFor();
  await page.locator(".specialty").filter({ hasText: "Manufacturer" }).click();
  await step.getByText(/2\/4 deliveries.*ordinances/).waitFor();
  await checkScreens();
  await page.locator(".city-news [role=status] > div").waitFor({ state: "hidden" });
  await photo("city-milestone");
  await tab("Work");
  assert.equal(await strip.count(), 0);

  // Exercise later unlocks through a real export and import with a matching bank debit.
  await click("Settings");
  const download = page.waitForEvent("download");
  await click("Export");
  const save = JSON.parse(await readFile(await (await download).path(), "utf8"));
  const { inventory } = save.actor;
  inventory.circulation.balances.bank -= 1200 - inventory.resources.Money;
  inventory.resources.Money = 1200;
  save.district.deliveries = 6;
  await load(save);
  await step.getByText(/Exchange Tower.*0\/3/).waitFor();
  assert.equal(await plan("Substation").locator("b").innerText(), "$140.00");
  assert.equal(await plan("Windmill").locator("b").innerText(), "$270.00");
  await plan("Substation").click();
  await page
    .locator(".construction-bar")
    .getByText(/two lots per relay/)
    .waitFor();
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
  assert.equal(await bread.locator(".bench-margin").innerText(), "+$2.50 vs raw · +33% per batch");
  assert.equal(await page.locator(".bench-margin").count(), 6);
  await inspect();
  await photo("crafting-margins");
  await page.setViewportSize(phone);
  await page.locator(".bench-grid").evaluate((el) => el.scrollIntoView({ block: "center" }));
  await inspect();
  await photo("phone");
  await page.setViewportSize(desktop);

  await click("Settings");
  save.district.stage = 3;
  save.district.deliveries = 24;
  await load(save);
  await step.getByText(/1\/4 borough landmarks/).waitFor();
  await click("Settings");
  save.district.metro.open = ["riverside", "foundry", "uptown", "heights"];
  save.district.metro.levels = { foundry: 3, uptown: 3, heights: 3 };
  await load(save);
  await plan("Windmill").waitFor();
  assert.equal(await step.count(), 0);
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
