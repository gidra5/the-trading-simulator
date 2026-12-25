import assert from "node:assert/strict";
import { preview } from "vite";
import { chromium } from "playwright";
import { controls } from "./career-controls.mjs";
import { mkdir } from "node:fs/promises";
const output = "test-results/capital-city/hints";
await mkdir(output, { recursive: true });
const server = await preview({
  configFile: false,
  build: { outDir: process.argv[2] ?? "dist" },
  preview: { host: "127.0.0.1", port: 4368, strictPort: true },
});
const browser = await chromium.launch();
const errors = [];
const url = "http://127.0.0.1:4368/game";
const baseline = process.argv.includes("--baseline");
async function measure() {
  const page = await browser.newPage({
    locale: "en",
    isMobile: true,
    hasTouch: true,
    viewport: { width: 320, height: 568 },
    reducedMotion: "reduce",
  });
  page.on("pageerror", (err) => errors.push(err.message));
  const { tab, click } = controls(page);
  const capture = async (id, control) => {
    await page.locator(control).first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    const metrics = await page.locator(".workspace").evaluate((root, selector) => {
      const target = root.querySelector(selector);
      return {
        words: root.innerText.match(/[\p{L}\p{N}]+/gu)?.length,
        targetBottom: Math.round(target.getBoundingClientRect().bottom - root.getBoundingClientRect().top),
        height: root.scrollHeight,
        overflow: root.scrollWidth - root.clientWidth,
      };
    }, control);
    console.log(id, metrics);
    assert.ok(metrics.overflow <= 1);
    await page.screenshot({
      path: output + "/" + (baseline ? "before-" : "after-") + id + ".png",
      animations: "disabled",
    });
  };
  await page.goto(url);
  await click("Start working");
  await capture("choice", "[data-trade=Crafting]");
  assert.ok(await page.locator(".workspace").evaluate((el) => el.scrollHeight <= el.clientHeight));
  await click("Work for wages");
  await click("Pause");
  if (!baseline) assert.ok(await page.locator(".settling-clock").evaluate((el) => el.scrollWidth <= el.clientWidth));
  await capture("work", "[data-job=papers] .job-actions button");
  await tab("After hours");
  await capture("life", ".after-hours button");
  await tab("Career");
  await capture("career", ".skill-catalogue .license-actions button");
  await click("Settings");
  await capture("settings", "main button");
  await page.close();
}
async function interactions() {
  const page = await browser.newPage({
    locale: "en",
    isMobile: true,
    hasTouch: true,
    viewport: { width: 320, height: 568 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(16000);
  page.on("pageerror", (err) => errors.push(err.message));
  const { click, tab } = controls(page);
  const sheet = page.locator(".hint-sheet");
  const check = async (target, match, exit) => {
    const trigger = page.locator(target + " .hint-trigger").first();
    await trigger.scrollIntoViewIfNeeded();
    assert.equal(await sheet.count(), 0);
    const before = await trigger.boundingBox();
    assert.ok(before.width >= 44 && before.height >= 44, target + " " + JSON.stringify(before));
    await trigger.focus();
    if (exit === "keyboard") await page.keyboard.press("Enter");
    else await trigger.tap();
    await sheet.waitFor();
    assert.match(await sheet.locator(".hint-copy").innerText(), match);
    assert.ok(
      await sheet.evaluate((el) => {
        const id = el.closest("dialog").getAttribute("aria-describedby");
        return id && document.getElementById(id) === el.querySelector(".hint-copy");
      }),
      "the whole hint should be the dialog description",
    );
    assert.ok(
      await sheet.evaluate(
        (el) => el.clientWidth >= el.scrollWidth - 1 && el.getBoundingClientRect().bottom <= innerHeight,
      ),
    );
    await page.keyboard.press("Tab");
    assert.ok(await sheet.evaluate((el) => el.contains(document.activeElement)));
    if (target.startsWith("[data-job")) {
      const meter = page.locator(".shift-progress progress");
      const time = await meter.evaluate((el) => el.value);
      await page.screenshot({ path: output + "/job-hint.png" });
      await page.waitForTimeout(1200);
      assert.equal(await meter.evaluate((el) => el.value), time, "reading a hint should pause solo learning");
    }
    if (exit === "outside") await page.touchscreen.tap(4, 4);
    else if (exit === "keyboard") await page.keyboard.press("Escape");
    else await sheet.getByRole("button", { name: "Close" }).tap();
    await sheet.waitFor({ state: "hidden" });
    assert.ok(await trigger.evaluate((el) => document.activeElement === el), target + " lost focus");
    assert.ok(Math.abs((await trigger.boundingBox()).y - before.y) < 2, target + " moved after dismissal");
  };
  await page.goto(url);
  await click("Start working");
  await check(".first-question", /fourth shift/, "keyboard");
  assert.equal(await page.locator(".first-offer").count(), 2);
  await click("Work for wages");
  assert.equal(await page.locator(".time-card,.career-goal,.career-focus").count(), 0);
  await check("[data-job=papers]", /fourth shift/, "outside");
  const progress = page.locator(".shift-progress progress");
  const time = await progress.evaluate((el) => el.value);
  await page.waitForFunction((previous) => document.querySelector(".shift-progress progress").value > previous, time);
  await click("Pause");
  await page.locator("[data-job=papers] .job-actions button").tap();
  await page.locator(".time-card").getByText("Alex Ellis · 1 shift").waitFor();
  await click("All");
  await check(".tab-sheet", /pins/, "keyboard");
  await page.keyboard.press("Escape");
  await page.locator(".tab-sheet").waitFor({ state: "hidden" });
  await tab("Career");
  await check(".point-bank", /Queue a skill/, "close");
  const row = page.locator("article[data-node=Freight]");
  const toggle = row.locator(".skill-details");
  assert.equal(await toggle.getAttribute("aria-expanded"), "false");
  await toggle.tap();
  assert.ok((await row.locator("p").first().innerText()).length > 0);
  await toggle.tap();
  assert.equal(await row.locator("p").count(), 0);
  await click("Settings");
  assert.equal(await page.locator(".chronicle").count(), 0);
  await check("main", /Autosave keeps/, "keyboard");
  await check(".family-album", /Founding Patron/, "close");
  await click("Multiplayer");
  await check(".world-sheet", /Share one city/, "keyboard");
  await page.keyboard.press("Escape");
  await page.locator(".world-sheet").waitFor({ state: "hidden" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await tab("Work");
  await page.screenshot({ path: output + "/desktop-work.png" });
  await page.goto(url.replace("/game", "/ui-kit"));
  await check("body", /successful actions/, "keyboard");
  console.log("Explicit tap, keyboard, outside dismissal, nested modal, focus, reading pause and inline skills passed");
  await page.close();
}

try {
  await measure();
  if (!baseline) await interactions();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
