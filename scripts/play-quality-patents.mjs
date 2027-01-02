import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { controls } from "./career-controls.mjs";

const output = "test-results/capital-city/quality-patents";
await mkdir(output, { recursive: true });
const server = await preview({
  configFile: false,
  build: { outDir: process.argv[2] ?? "dist" },
  preview: { host: "127.0.0.1", port: 4299, strictPort: true },
});
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  locale: "en-US",
  reducedMotion: "reduce",
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(45000);
const { click, tab, cash, skip } = controls(page);
const photo = async (name, selector) => {
  const panel = page.locator(selector);
  await panel.evaluate((el) => el.scrollIntoView({ block: "center" }));
  assert.ok(
    await panel.evaluate(
      (el) => el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth,
    ),
    name,
  );
  await page.screenshot({ path: output + "/" + name + ".png" });
};
const institute = async () => {
  await tab("Career");
  await tab("Institute");
};
const craft = async (name) => {
  const card = page.locator(".bench-card").filter({ hasText: name + " ·" });
  await card.getByRole("button", { name: "Plan", exact: true }).click();
  const next = page.getByRole("button", { name: /^Make next/ });
  for (let i = 0; i < 15 && (await next.count()); i++) await next.click();
  await page.getByText("Plan complete", { exact: true }).waitFor();
  await click("Close plan");
};
const license = page.getByRole("combobox", { name: "Patent license" });
const garden = page.locator('[data-cell="276"]');
const gear = page.locator('[data-gear="belt"]');
const points = async () => parseFloat(await page.locator("[data-balance=science]").innerText());
try {
  await page.goto("http://127.0.0.1:4299/game");
  await click("Choose a scenario");
  await page.locator(".mode-pick").last().click();
  await page.getByLabel("City seed").fill("17");
  await click("Found this city");
  await click("Pause");
  await page.locator(".plan").filter({ hasText: "Market garden" }).click();
  await garden.click();
  await tab("Goods");
  for (const name of ["Food", "Timber", "Tools", "Iron ore"]) {
    const card = page
      .locator(".commodity")
      .filter({ has: page.getByRole("heading", { name: new RegExp("^" + name) }) });
    for (let i = 0; i < 3; i++) await card.locator("button.purchase").last().click();
  }
  await tab("Work");
  await page
    .locator('[data-job="library"]')
    .getByRole("button", { name: /Take a shift/ })
    .evaluate((el) => {
      for (let n = 0; n < 150; n++) el.click();
    });
  await institute();
  assert.equal(await page.locator(".field-trials").count(), 0);
  // This scenario exercises production equipment and patent settlement.
  // Fund the engineering desk separately from the study points above.
  await click("Settings");
  const download = page.waitForEvent("download");
  await click("Export");
  const save = JSON.parse(await readFile(await (await download).path(), "utf8"));
  save.district.academy.engineering = 800;
  const chooser = page.waitForEvent("filechooser");
  await click("Import");
  await (
    await chooser
  ).setFiles({
    name: "Workshop.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(save)),
  });
  await click("Confirm");
  await page.getByText("Save imported.").waitFor();
  await institute();
  for (const id of ["apprentices", "library", "printing", "textiles", "machining", "metallurgy"])
    await page
      .locator(`[data-tech="${id}"]`)
      .getByRole("button", { name: /^Develop/ })
      .click();
  assert.equal(await page.locator(".field-trials [data-branch]").count(), 1);
  assert.ok(await page.locator('.field-trials [data-branch="apprentices"]').isVisible());
  await tab("Crafting");
  await tab("Workshop");
  await craft("Bakery loaves");
  await tab("Textile mill");
  await craft("Drive belts");
  await tab("Print shop");
  await craft("Paper rolls");
  await craft("Printing ink");
  await tab("City");
  await garden.click();
  await click("Equip Drive belts ×2");
  assert.match(await gear.innerText(), /Drive belts · \+1 per batch/);
  await photo("gear", ".construction-bar");
  await click("Unequip");
  assert.equal(await gear.count(), 0);
  await click("Equip Drive belts ×2");
  await tab("Goods");
  await tab("Residents");
  await page.getByText(/Sell workshop goods/).click();
  assert.equal(await page.locator(".resident-line .lifestyle").count(), 6);
  assert.deepEqual(await page.locator(".resident-line .lifestyle").allTextContents(), Array(6).fill("Essentials"));
  const catalog = await page.locator(".retail-catalog").innerText();
  for (const name of ["Essentials", "Comfortable", "Affluent", "Bakery loaves", "The City Weekly", "Street atlas"])
    assert.ok(catalog.includes(name), name);
  assert.doesNotMatch(catalog, /Field hospital kit|Fruit preserves|Hand soap/);
  await skip(24);
  await page.getByText(/Sell workshop goods.*1 sold/).waitFor();
  await page.locator(".lifestyle").filter({ hasText: "Comfortable" }).first().waitFor();
  await photo("lifestyle", ".residents");
  await institute();
  await page
    .locator('[data-tech="apprentices"]')
    .getByRole("button", { name: /Publish/ })
    .click();
  await tab("Neighbors");
  await license.selectOption("apprentices");
  const opening = await cash();
  await skip(24);
  // Open City also pays the founder for automatic paper shifts.
  assert.ok((await cash()) - opening >= 2000);
  await photo("patents", ".neighbor-directory");
  await tab("Goods");
  await tab("Wholesale");
  for (const [kind, amount] of [
    ["Patent royalties", "$6.00"],
    ["Book royalties", "$14.00"],
  ])
    await page.locator(".market-journal .entry").filter({ hasText: kind }).getByText(amount, { exact: true }).waitFor();
  await institute();
  const before = await points();
  await click("Test · Arts & letters");
  assert.equal(await points(), before + 60);
  await page.getByText("Next trial in 8 cycles").waitFor();
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  await page.reload();
  await tab("City");
  await garden.click();
  await gear.waitFor();
  await tab("Neighbors");
  assert.equal(await license.inputValue(), "apprentices");
  await tab("Goods");
  await tab("Residents");
  assert.ok(await page.getByRole("checkbox", { name: /Sell workshop goods/ }).isChecked());
  await institute();
  assert.equal(await points(), before + 60);
  await page.getByText("Next trial in 8 cycles").waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await photo("phone", ".field-trials");
  for (const [view, selector] of [
    ["Neighbors", ".neighbor-directory"],
    ["Goods", ".residents"],
    ["City", ".construction-bar"],
  ]) {
    await tab(view);
    if (view === "Goods") await tab("Residents");
    if (view === "City") await garden.click();
    assert.ok(
      await page
        .locator(selector)
        .evaluate((el) => el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth),
      view,
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    "Equipped and recovered belts, opened retail, verified royalties and a field trial, then reloaded on desktop and checked mobile.",
  );
} catch (error) {
  console.error(errors, (await page.locator("body").innerText()).slice(0, 3200));
  await page.screenshot({ path: output + "/failure.png" });
  throw error;
} finally {
  await browser.close();
  await server.close();
}
