import { chromium, firefox } from "playwright";
import { mkdir, readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { controls } from "./career-controls.mjs";

const output = "test-results/capital-city";
await mkdir(output, { recursive: true });
const browser = await (process.env.CITY_BROWSER === "firefox" ? firefox : chromium).launch();
const page = await browser.newPage({
  viewport: { width: 1366, height: 768 },
  reducedMotion: "reduce",
  locale: "en-US",
});
const errors = [];
page.on("pageerror", (error) => {
  errors.push(error.message);
  console.error(error.stack?.slice(0, 400));
});
page.on("dialog", (dialog) => dialog.accept());
page.setDefaultTimeout(45000);
const { button, click, tab, cash, shifts } = controls(page);
const photo = (name) => page.screenshot({ path: output + "/actions-" + name + ".png" });
try {
  await page.goto(process.argv[2] ?? "http://127.0.0.1:5173/game");
  await click("Start working");
  if (!process.argv.includes("--import-only")) {
    await click("Work for wages");
    await click("Pause");
    await shifts("papers", 1);
    const receipt = page.locator(".action-receipt");
    const earned = await cash();
    assert.ok(earned > 0);
    assert.ok((await receipt.innerText()).includes("+$" + (earned / 100).toFixed(2)));
    await photo("shift");
    // Unlock Crafting before looking for it in the action finder.
    await shifts("papers", 179);
    await tab("Career");
    await page.locator(".catalogue-controls select").first().selectOption("Crafting");
    const craft = page.locator('article[data-node="Crafting"]');
    await craft.locator(".skill-details").click();
    await craft.locator(".license-actions button").last().click();
    await craft.locator(".apprentice").click();
    const balance = await cash();
    await page.keyboard.press("/");
    const input = page.getByRole("combobox", { name: "Find an action" });
    await input.waitFor();
    assert.ok(await input.evaluate((el) => document.activeElement === el));
    assert.equal(await page.locator(".find-results").getByText("City", { exact: true }).count(), 0);
    await input.fill("crafting");
    await photo("search");
    await input.press("Enter");
    await button("Grow food").waitFor();
    await click("Find an action");
    await input.fill("Grow food");
    await input.press("Enter");
    await page.locator(".found-action").waitFor();
    assert.ok(await button("Grow food").evaluate((el) => document.activeElement === el));
    assert.equal(await cash(), balance);
    await page.keyboard.press("Enter");
    await receipt.getByText(/Food/).first().waitFor();
    await photo("crafted");
    await page.setViewportSize({ width: 360, height: 800 });
    await click("Find an action");
    await input.fill("zzzzz");
    await page.getByText(/^No match/).waitFor();
    await input.press("Escape");
    await input.waitFor({ state: "detached" });
    await photo("phone");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.setViewportSize({ width: 1366, height: 768 });
  }
  const file = process.argv[3] || "release/Riverside.json";
  const expected = JSON.parse(await readFile(file, "utf8")).district;
  await click("Settings");
  const chooser = page.waitForEvent("filechooser");
  await click("Import");
  await (await chooser).setFiles(file);
  await click("Confirm");
  await page.getByText("Save imported.").waitFor();
  await tab("City");
  await page.locator(".city-view").waitFor();
  await photo("resumed");
  await click("Settings");
  const download = page.waitForEvent("download");
  await click("Export");
  const actual = JSON.parse(await readFile(await (await download).path(), "utf8")).district;
  assert.deepEqual(actual.plots, expected.plots);
  assert.deepEqual(actual.roads, expected.roads);
  assert.deepEqual(errors, []);
  console.log(
    "Restored and re-exported",
    Object.keys(actual.plots).length,
    "buildings and",
    actual.roads.length,
    "roads.",
  );
} catch (error) {
  console.error((await page.locator("body").innerText()).slice(0, 900));
  await photo("failure");
  throw error;
} finally {
  await browser.close();
}
