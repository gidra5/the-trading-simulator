import { chromium } from "playwright";
import { mkdir, readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const output = "test-results/capital-city";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
const errors = [];
const open = async (now) => {
  const page = await context.newPage();
  page.setDefaultTimeout(45000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => d.accept());
  await page.clock.setFixedTime(now);
  await page.goto(process.argv[2] ?? "http://127.0.0.1:4182/game");
  return page;
};
const now = new Date();
let page = await open(now);
const button = (name) => page.getByRole("button", { name, exact: true });
const click = (name) => button(name).click();
const tab = (name) => page.getByRole("radio", { name, exact: true }).click();
const plan = (kind) => page.locator(".plan").filter({ hasText: kind }).click();
const cell = (i) => page.locator(`[data-cell="${i}"]`).click();
const capture = (name) => page.screenshot({ path: output + "/" + name + ".png" });
const map = () => page.locator(".city-map");
const checkImage = async (selector) => {
  const width = await page.locator(selector).evaluate(async (img) => {
    await img.decode();
    return img.naturalWidth;
  });
  assert.ok(width >= 1024);
};
try {
  await button("Start working").waitFor();
  await checkImage(".city-poster > img");
  await capture("welcome");
  await click("Choose a scenario");
  await page.locator(".mode-pick").last().click();
  await click("Found this city");
  await map().waitFor();
  await click("Pause");
  await click("Zoom in");
  assert.ok(Number(await map().getAttribute("data-zoom")) > 1);
  const before = await map().getAttribute("viewBox");
  const box = await map().boundingBox();
  await page.mouse.move(box.x + 320, box.y + 240);
  await page.mouse.down();
  await page.mouse.move(box.x + 520, box.y + 180, { steps: 5 });
  await page.mouse.up();
  assert.notEqual(await map().getAttribute("viewBox"), before);
  await click("Return to the center");
  await click("Plan layout");
  await plan("Market garden");
  await cell(274);
  await cell(298);
  await plan("Sawmill");
  await cell(275);
  await plan("Road");
  for (const i of [276, 277, 278, 279]) await cell(i);
  await click("Undo last site");
  await button("Build 6 · $0.00").waitFor();
  await cell(279);
  await button("Build 7 · $0.00").waitFor();
  await capture("blueprint");
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  await page.reload();
  await click("Build 7 · $0.00");
  await button("Lot 276 · Sawmill").waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await capture("planned-phone");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await page.setViewportSize({ width: 1440, height: 900 });
  await click("Simulation speed");
  await page.getByLabel("Skip interval").fill("72s");
  await click("Skip time");
  await page.getByRole("dialog").first().waitFor({ state: "hidden" });
  await click("Settings");
  await click("Cycle 10 · $95,000.00");
  await click("Confirm");
  await page.getByText("Time restored. Your city is paused.").waitFor();
  const postcard = page.waitForEvent("download");
  await click("Save postcard");
  const card = await readFile(await (await postcard).path());
  assert.deepEqual([card.readUInt32BE(16), card.readUInt32BE(20)], [1600, 900]);
  await click("Load");
  await click("Confirm");
  await page.getByText("Save imported.").waitFor();
  await tab("City");
  await button("Build 7 · $0.00").waitFor();
  await click("Resume");
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  await page.close();
  page = await open(new Date(now.getTime() + 65000));
  await click("Catch up · 65s");
  await page.getByRole("dialog").first().waitFor({ state: "hidden" });
  await button("Build 7 · $0.00").waitFor();
  await click("Settings");
  await page.getByRole("button", { name: /^Cycle 10 ·/ }).waitFor();
  await tab("Career");
  await click("Learn Handwork · $2.00");
  await page
    .locator('[data-job="papers"] button')
    .last()
    .evaluate((shift) => {
      for (let i = 0; i < 190; i++) shift.click();
    });
  await click("Collect honor");
  await page.getByText("Mastered", { exact: true }).waitFor();
  assert.equal(await page.getByRole("button", { name: /^Start a new generation/ }).count(), 0);
  assert.deepEqual(errors, []);
  console.log("Camera, saved neighborhood, construction, checkpoint, postcard, rewind and optional catch-up passed");
} catch (e) {
  console.error(errors, (await page.locator("body").innerText()).slice(0, 2000));
  await capture("planning-failure");
  throw e;
} finally {
  await browser.close();
}
