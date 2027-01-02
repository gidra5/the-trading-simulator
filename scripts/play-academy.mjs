import { chromium } from "playwright";
import { mkdir, readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { openCity } from "./start-city.mjs";
import { controls } from "./career-controls.mjs";

const url = process.argv[2] ?? "http://127.0.0.1:4182/game";
const output = "test-results/capital-city/institute";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  locale: "en-US",
  reducedMotion: "reduce",
});
page.setDefaultTimeout(45000);
page.setDefaultNavigationTimeout(120000);
const errors = [];
page.on("pageerror", (err) => {
  errors.push(err.message);
  console.error(err.message);
});
const { tab, click, shifts, skip } = controls(page);
const open = async () => {
  await tab("Career");
  await tab("Institute");
};
const shot = async (selector, file) => {
  await page.locator(selector).evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.screenshot({ path: output + "/" + file + ".png" });
};
const checked = async (id) => assert.equal(await page.locator('[data-tech="' + id + '"].known').count(), 1);
const points = async (tree) => parseFloat(await page.locator(`[data-balance=${tree}]`).innerText());
const desk = page.locator(".school-desk button").first();
const catalog = page.locator(".school-sources");
const chooseCopy = async (section, id) => {
  const panel = catalog.locator(":scope > button");
  if ((await panel.getAttribute("aria-expanded")) === "false") await panel.click();
  await tab(section);
  await catalog.getByRole("combobox").selectOption(id);
};
const buy = async (section, id) => {
  await chooseCopy(section, id);
  await catalog.getByRole("button", { name: /^Buy copy/ }).click();
  await catalog.getByText("Copy held · −25%", { exact: true }).waitFor();
};
try {
  await page.goto(url);
  await openCity(page);
  await open();
  assert.equal(await page.locator(".syllabus article").count(), 3);
  await shot(".academy", "orientation");
  await shifts("library", 9);
  await open();
  assert.equal(await points("science"), 36);
  assert.equal(await points("engineering"), 0);
  await tab("Science");
  await click("Study · 32 pts");
  await click("Preview Mechanical dynamics");
  const dynamics = page.locator('[data-theory="dynamics"]');
  await dynamics.getByText(/Needs Machine tools/).waitFor();
  await desk.click();
  assert.equal(await points("science"), 14);
  await tab("Engineering");
  assert.ok(await desk.isDisabled());
  await skip(6);
  await desk.click();
  assert.equal(await points("engineering"), 12);
  await buy("Engineering books", "machining");
  await page.locator('[data-tech="machining"]').getByText("Develop · 36 pts").waitFor();
  await tab("Science");
  await dynamics.getByText("Study · 80 pts").waitFor();
  await tab("Graph");
  assert.equal(await page.locator(".progression-graph-node").count(), 12);
  await page.locator('[data-node="dynamics"]').click();
  await page.locator(".subject-inspector[data-theory=dynamics]").waitFor();
  await shot(".subject-inspector", "science");
  console.log("Desks share a cooldown. A book supplies a prerequisite across trees and discounts its own subject.");
  await shifts("library", 7);
  await open();
  await tab("Science");
  await click("Publish paper · 40 study pts");
  assert.equal(await points("science"), 2);
  await tab("Work");
  await page.locator("#career-sender").filter({ hasText: "Dr. Mae Bell" }).waitFor();
  await click("Become a partner");
  await shifts("library", 10);
  await open();
  assert.equal(await points("science"), 82);
  await chooseCopy("Skill manuals", "Engineering");
  await catalog.getByRole("button", { name: "Publish manual · 40 study pts" }).click();
  await buy("Engineering books", "library");
  await click("Preview Machine tools");
  await click("Plan · 36 pts");
  await page.locator(".curriculum").waitFor();
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  await page.reload();
  await open();
  await page.locator(".curriculum").waitFor();
  await shot(".academy", "program");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot(".curriculum", "phone");
  assert.ok(await page.locator(".academy").evaluate((el) => el.scrollWidth <= el.clientWidth));
  for (let n = 0; n < 2; n++) {
    await skip(6);
    await desk.click();
  }
  await checked("machining");
  assert.equal(await points("engineering"), 0);
  await click("Publish book · 40 study pts");
  assert.equal(await points("science"), 2);
  console.log("The engineering plan completed after a checkpoint. Published a journal paper, manual and book.");

  // Supply late-game experience to test automatic study across several tiers.
  // Leave the science tree unchanged so the plan has to wait for each paper.
  await click("Settings");
  const download = page.waitForEvent("download");
  await click("Export");
  const save = JSON.parse(await readFile(await (await download).path(), "utf8"));
  assert.deepEqual(save.district.academy.manuals, ["Engineering"]);
  assert.deepEqual(save.district.academy.books, ["machining"]);
  assert.deepEqual(save.district.academy.papers, ["physics"]);
  save.district.academy.engineering = 1500;
  const chooser = page.waitForEvent("filechooser");
  await click("Import");
  await (
    await chooser
  ).setFiles({
    name: "Institute.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(save)),
  });
  await click("Confirm");
  await page.getByText("Save imported.").waitFor();
  await open();
  await page.getByRole("button", { name: /^Show future subjects/ }).click();
  assert.equal(await page.locator(".syllabus article").count(), 27);
  await click("Preview Industrial robotics");
  await shot('[data-tech="robotics"]', "advanced");
  await page
    .locator('[data-tech="robotics"]')
    .getByRole("button", { name: /^Plan ·/ })
    .click();
  await checked("switchyard");
  for (const [id, label] of [
    ["dynamics", "Mechanical dynamics"],
    ["mathematics", "Mathematics"],
    ["electromagnetism", "Electromagnetism"],
  ]) {
    await page
      .locator(".curriculum")
      .getByText("Needs " + label)
      .waitFor();
    await buy("Science journals", id);
  }
  await checked("robotics");
  assert.equal(await page.locator(".curriculum").count(), 0);
  assert.ok(await page.locator(".academy").evaluate((el) => el.scrollWidth <= el.clientWidth));
  await shot('[data-tech="robotics"]', "robotics-phone");
  await tab("Science");
  assert.equal(await page.locator("[data-theory].known").count(), 1);
  assert.deepEqual(errors, []);
  console.log("Engineering plan resumed from three purchased papers without granting theory mastery.");
} catch (err) {
  console.error(err, errors, (await page.locator("body").innerText()).slice(0, 2000));
  await page.screenshot({ path: output + "/failure.png" });
  throw err;
} finally {
  await browser.close();
}
