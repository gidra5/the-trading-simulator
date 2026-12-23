import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { beginWork } from "./start-city.mjs";
import { controls } from "./career-controls.mjs";

const url = process.argv[2] ?? "http://127.0.0.1:4182/game";
const output = "test-results/capital-city/household";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  locale: "en-US",
  reducedMotion: "reduce",
});
page.setDefaultTimeout(120000);
page.setDefaultNavigationTimeout(120000);
const errors = [];
page.on("pageerror", (error) => {
  errors.push(error.message);
  console.error(error.message);
});
const { button, tab, click, shifts, skip, cash } = controls(page);
const panel = page.locator(".household");
const opener = panel.locator(":scope > button");
const open = async () => {
  await tab("After hours");
  await opener.waitFor();
  if ((await opener.getAttribute("aria-expanded")) === "false") await opener.click();
  await panel.locator(".household-details").waitFor();
};
const shot = async (name) => {
  await panel.evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.screenshot({ path: output + "/" + name + ".png" });
};
const papers = page.locator('[data-job="papers"]');
const displayedWage = async () =>
  Math.round(100 * Number((await papers.locator(".job-actions button:last-child b").innerText()).replace(/[$+]/g, "")));
const supplied = async (count) => assert.match(await opener.innerText(), new RegExp(count + " shifts ready"));
try {
  await page.goto(url);
  await beginWork(page);
  await click("Pause");
  await click("Learn Handwork · $2.00");
  await shifts("papers", 20);
  await tab("After hours");
  assert.equal(await panel.count(), 0);
  await skip(120);
  await tab("Work");
  await click("Take $25.00");
  const base = await displayedWage();
  const before = await cash();
  await open();
  await shot("homes");
  await click("Move in · $7");
  await supplied(8);
  assert.equal(await cash(), before - 700);
  await tab("Work");
  assert.equal(await displayedWage(), base + 35);
  await shifts("papers", 8);
  assert.equal(await displayedWage(), base);
  await open();
  await supplied(0);
  await click("Buy 8 water · $1");
  await click("Wear Library vest · $4");
  await click("Save supplies");
  await shifts("library", 2);
  await open();
  await click("Use supplies");
  await supplied(8);
  await shot("pantry");
  await click("Move to a bigger home");
  await click("Buy apartment · $36");
  await supplied(16);
  console.log("The boarding room, shift bonuses, refill, wardrobe, supplies pause and move all passed.");
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  await page.reload();
  await tab("Work");
  await page.locator('[data-job="library"]').getByRole("button", { name: "Clock in" }).click();
  await tab("Crafting");
  await skip(96);
  await tab("Work");
  await page.locator('[data-job="library"]').getByRole("button", { name: "Clock out" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await open();
  await supplied(0);
  await click("Dig a well");
  await click("Mend clothes · $2");
  await click("Buy 8 water · $1");
  await supplied(16);
  await shot("phone");
  assert.ok(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth));
  assert.equal(await button("Plant a garden").count(), 0);
  await shifts("papers", 2);
  await open();
  await supplied(14);
  assert.deepEqual(errors, []);
  console.log(
    "The apartment and vest survived a reload. Earned a well while working off-tab, then confirmed half water use on mobile.",
  );
} catch (err) {
  console.error(err, errors, (await page.locator("body").innerText()).slice(0, 2000));
  await page.screenshot({ path: output + "/failure.png" });
  throw err;
} finally {
  await browser.close();
}
