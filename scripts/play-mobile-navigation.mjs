import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { controls } from "./career-controls.mjs";

const output = "test-results/capital-city/mobile-tabs";
await mkdir(output, { recursive: true });
const server = await preview({
  configFile: false,
  build: { outDir: process.argv[2] ?? "dist" },
  preview: { host: "127.0.0.1", port: 4351, strictPort: true },
});
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  locale: "en-US",
  reducedMotion: "reduce",
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(15000);
const { click, tab } = controls(page);
const strip = page.locator(".mobile-tabs");
const menu = page.getByRole("dialog", { name: "All tabs" });
const workspace = page.locator(".workspace");
const shot = (name) => page.screenshot({ path: output + "/" + name + ".png", animations: "disabled" });
const active = async (name) => {
  await strip.getByRole("radio", { name, exact: true, checked: true }).waitFor();
  await page.waitForFunction(() => {
    const button = document.querySelector(".mobile-tabs [aria-checked=true]");
    const box = button.getBoundingClientRect(),
      parent = button.parentElement.getBoundingClientRect();
    return box.left >= parent.left - 1 && box.right <= parent.right + 1;
  });
};
try {
  await page.goto("http://127.0.0.1:4351/game");
  await click("Choose a scenario");
  await page.locator('.founder-fields input[inputmode="numeric"]').fill("17");
  await page.locator(".mode-pick").filter({ hasText: "Merchant Freeport" }).click();
  await click("Found this city");
  await click("Pause");
  await active("City");
  for (const width of [320, 375, 390, 430]) {
    await page.setViewportSize({ width, height: 844 });
    const result = await page.evaluate(() => {
      const q = (selector) => document.querySelector(selector);
      const rect = (selector) => q(selector).getBoundingClientRect();
      const tabs = Array.from(q(".mobile-tabs").querySelectorAll("[role=radio]"), (button) =>
        button.getBoundingClientRect(),
      );
      return {
        header: q(".topbar").clientHeight,
        workspace: q(".workspace").clientHeight,
        rows: new Set(tabs.map((t) => t.top)).size,
        minTouch: Math.min(...tabs.map((t) => Math.min(t.height, t.width))),
        edge: innerHeight - tabs[0].top - tabs[0].height / 2,
        gap: rect(".game-tools").left - rect(".brand").right,
        overflow: q(".game-shell").scrollWidth - innerWidth,
      };
    });
    console.log(width, result);
    assert.equal(result.rows, 1);
    assert.ok(result.gap >= 0);
    assert.ok(result.edge <= 40 && result.minTouch >= 44);
    assert.equal(result.overflow, 0);
    await shot("freeport-" + width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await tab("Work");
  await workspace.evaluate((el) => (el.scrollTop = 250));
  const position = await workspace.evaluate((el) => el.scrollTop);
  assert.ok(position > 0);
  await click("Settings");
  await tab("Work");
  assert.equal(await workspace.evaluate((el) => el.scrollTop), position);
  await tab("City");
  await tab("Work");
  assert.equal(await workspace.evaluate((el) => el.scrollTop), position);
  await tab("Work");
  assert.equal(await workspace.evaluate((el) => el.scrollTop), 0);
  await click("All");
  await menu.getByRole("button", { name: "Pin Career", exact: true }).tap();
  await menu.getByRole("button", { name: "Pin Career", pressed: true }).waitFor();
  await shot("pinned");
  await menu.getByRole("button", { name: "Career", exact: true }).tap();
  await menu.waitFor({ state: "hidden" });
  await active("Career");
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  await page.reload();
  await active("City");
  assert.equal(await strip.getByRole("radio").first().innerText(), "Career");
  await tab("Goods");
  await tab("Trade desk");
  await tab("Work");
  await tab("Goods");
  await page.getByRole("radio", { name: "Trade desk", exact: true, checked: true }).waitFor();
  await tab("Exchange");
  await active("Exchange");
  await click("All");
  await menu.getByRole("button", { name: "Pin Career", pressed: true }).tap();
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "hidden" });
  assert.equal(await strip.getByRole("radio").first().innerText(), "Work");
  await click("All");
  await page.setViewportSize({ width: 1440, height: 900 });
  await menu.waitFor({ state: "hidden" });
  assert.equal(await strip.count(), 0);
  await tab("Work");
  await page.setViewportSize({ width: 390, height: 844 });
  await active("Work");
  // Two pins stay reachable even when the selected tab is at the far end of the bar.
  const pin = async (name) => menu.getByRole("button", { name: "Pin " + name, exact: true }).tap();
  const openAll = async () => {
    await strip.getByRole("button", { name: "All" }).tap();
    await menu.waitFor();
  };
  const select = async (name) => {
    await menu.getByRole("button", { name, exact: true }).tap();
    await menu.waitFor({ state: "hidden" });
  };
  const reachable = async (name) => {
    const button = strip.getByRole("radio", { name, exact: true });
    await button.waitFor();
    assert.ok(
      await button.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return (
          r.left >= 0 &&
          r.right <= innerWidth &&
          [r.left + 5, r.right - 5].every((x) => el.contains(document.elementFromPoint(x, r.top + r.height / 2)))
        );
      }),
      name + " is obscured",
    );
  };
  await page.setViewportSize({ width: 320, height: 568 });
  await openAll();
  await pin("Settings");
  await pin("Account Profile");
  await select("Career");
  await active("Career");
  await reachable("Settings");
  await reachable("Account Profile");
  await reachable("Career");
  // Tap the rendered pin. Locator.tap() would scroll the strip before the tap.
  const touchPin = async (name) => {
    const box = await strip.getByRole("radio", { name, exact: true }).boundingBox();
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await active(name);
  };
  await touchPin("Account Profile");
  await reachable("Career");
  await touchPin("Settings");
  await shot("pinned-tools");
  await openAll();
  await pin("Account Profile");
  await pin("Settings");
  await select("Work");
  await active("Work");
  // Freeport shows five counts on the toolbar and all eight goods in Inventory.
  await tab("City");
  await page.locator(".blueprints .plan").first().tap();
  const lot = page.locator('[data-cell="274"]');
  await lot.tap();
  await lot.tap();
  await page.locator(".land-reserve").waitFor();
  await tab("Work");
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [740, 360],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await active("Work");
    const stats = await page.locator(".stockbar").evaluate((el) => ({
      height: el.clientHeight,
      fits: el.scrollWidth <= el.clientWidth,
      counts: Array.from(el.querySelectorAll("button b"), (n) => n.innerText),
    }));
    assert.ok(stats.height <= 44 && stats.fits);
    assert.equal(stats.counts.length, 5);
    await page.getByRole("button", { name: "Inventory", exact: true }).tap();
    const details = page.locator(".stock-details");
    await details.waitFor();
    const inventory = await details.locator("b").allInnerTexts();
    assert.equal(inventory.length, 8);
    assert.deepEqual(inventory.slice(0, 5), stats.counts);
    assert.match(await page.locator(".stockbar button").innerText(), /\+3/);
    assert.match(await details.innerText(), /Stone[\s\S]*Iron ore[\s\S]*Native copper/);
    assert.match(await details.innerText(), /storage per item/);
    const box = await details.boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= width && box.y + box.height <= height);
    await shot("stock-" + width);
    await page.keyboard.press("Escape");
    await details.waitFor({ state: "hidden" });
    await openAll();
    assert.ok(
      await menu
        .locator(".tab-sheet")
        .evaluate((el) => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1),
    );
    await select("Work");
    await active("Work");
  }
  assert.deepEqual(errors, []);
  console.log("Pinned tabs, scroll restoration, touch, resize and desktop navigation passed");
} catch (e) {
  await shot("failure");
  console.log(errors, (await page.locator("body").innerText()).slice(-800));
  throw e;
} finally {
  await browser.close();
  await server.close();
}
