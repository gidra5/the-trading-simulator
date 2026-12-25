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
