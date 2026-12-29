import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { controls } from "./career-controls.mjs";

const target = process.argv[2] ?? "http://127.0.0.1:4182/game";
const server =
  target === "dist"
    ? await preview({
        configFile: false,
        build: { outDir: target },
        preview: { host: "127.0.0.1", port: 4369, strictPort: true },
      })
    : null;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: "en-US" });
const { button, click, tab, meter, cash, milestone, repeat, shifts, skip } = controls(page);
const output = "test-results/capital-city/first-shift";
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const photo = (name) => page.screenshot({ path: output + "/" + name + ".png" });
page.setDefaultTimeout(90000);
await mkdir(output, { recursive: true });
try {
  await page.goto(server ? "http://127.0.0.1:4369/game" : target);
  await click("Start working");
  const tabs = page.locator("nav").getByRole("radio");
  assert.deepEqual(await tabs.allTextContents(), []);
  assert.equal(await page.locator(".first-offer").count(), 2);
  await photo("choice");
  await click("Start crafting");
  await click("Pause");
  assert.equal(await cash(), 0);
  assert.deepEqual(await tabs.allTextContents(), ["Crafting", "After hours", "Career"]);
  await page.keyboard.press("2");
  assert.equal(await meter("Calm"), 100);
  assert.ok(await button("Eat food").isDisabled());
  await click("Open Crafting");
  assert.equal(await page.getByRole("radio", { name: "Workshop" }).count(), 0);
  assert.equal(await page.locator(".hand-item").count(), 1);
  assert.equal(await page.locator(".make-batch button").count(), 1);
  assert.equal(await page.locator(".workspace .button-primary:visible").innerText(), "Grow food");
  for (let n = 0; n < 6; n++) await click("Grow food");
  assert.equal(await meter("Calm"), 82);
  await photo("crafting");
  await tab("After hours");
  await click("Eat food");
  assert.equal(await meter("Calm"), 84);
  await photo("after-hours");
  await click("Take a break");
  await page.locator("dialog[aria-modal=true]").waitFor({ state: "hidden" });
  assert.equal(await meter("Calm"), 100);
  assert.equal(await cash(), 0);
  await page.keyboard.press("Escape");
  const sell = page.locator(".hand-item .cash-sale");
  await sell.click();
  assert.ok((await cash()) > 0);
  assert.deepEqual(await milestone("Crafts"), { value: 6, max: 40 }, "selling and eating are not crafts");
  await page.locator(".practice-strip").click();
  const branch = page.locator(".catalogue-controls select").first();
  const queue = (node) => page.locator(`[data-node="${node}"] .license-actions button`).last().click();
  await branch.selectOption("Crafting");
  await queue("Forestry");
  await branch.selectOption("Handwork");
  const wage = page.locator('article[data-node="Handwork"]');
  await wage.locator(".skill-details").click();
  assert.ok(await wage.locator(".apprentice").isDisabled());
  assert.ok(await wage.locator(".license-actions button").first().isDisabled());
  await queue("Duty");
  await queue("Library");
  await tab("Crafting");

  // Rest between harvests. The queued goal tracks batches, independently
  // of variable batch yields, spare food sold, meals and rest.
  for (let made = 6; made < 39; made += 11) {
    await repeat(button("Grow food"), 11);
    await tab("After hours");
    await click("Take a break");
    await page.locator("dialog[aria-modal=true]").waitFor({ state: "hidden" });
    await tab("Crafting");
    assert.deepEqual(await milestone("Crafts"), { value: made + 11, max: 40 });
  }
  assert.equal(await page.locator(".hand-item").count(), 1);
  const clock = page.locator(".game-shell > footer time");
  const before = await clock.innerText();
  await click("Grow food");
  assert.equal(await page.locator(".hand-item").count(), 2);
  assert.equal(await page.getByRole("radio", { name: "Work", exact: true }).count(), 0);
  const food = async () => Number(await page.locator(".hand-item > b span").first().innerText());
  const harvest = await food();
  assert.ok(harvest >= 30);
  await page.locator(".practice-strip").click();
  const lunch = page.locator(".agenda-next .apprentice");
  assert.ok(await lunch.isEnabled());
  assert.equal(await lunch.getAttribute("data-attention"), "ready");
  assert.equal(await page.locator(".apprentice.button-primary").count(), 1);
  assert.ok(await wage.locator(".license-actions button").first().isDisabled());
  await lunch.click();
  await tab("Crafting");
  assert.equal(Math.round((harvest - (await food())) * 100), 3000);
  await tab("Work");
  assert.equal(await clock.innerText(), before);
  assert.deepEqual(await milestone("Handwork"), { value: 0, max: 180 });
  assert.equal(await page.locator("[data-job]").count(), 1);
  assert.equal(await page.locator("[data-job=papers] .job-actions button").count(), 1);
  const old = await cash();
  await page.locator("[data-job=papers] .job-actions button").click();
  assert.ok((await cash()) > old);
  await shifts("papers", 178);
  assert.deepEqual(await milestone("Handwork"), { value: 179, max: 180 });
  assert.equal(await button("Clock in").count(), 0);
  await shifts("papers", 1);
  assert.equal(await clock.innerText(), before);
  assert.deepEqual(await milestone("Handwork"), { value: 180, max: 300 });
  await click("Clock in");
  await skip(12);
  assert.equal((await milestone("Handwork")).value, 182, "two paid automatic shifts count like two manual shifts");
  await click("Clock out");
  await skip(12);
  assert.equal((await milestone("Handwork")).value, 182, "time off duty earns no shifts");
  await shifts("papers", 300 - 182);
  await shifts("library", 1);
  await page.setViewportSize({ width: 390, height: 844 });
  await tab("Crafting");
  await photo("phone");
  await tab("After hours");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.keyboard.press("Escape");
  await page.locator(".hand-workshop").waitFor();
  await click("Settings");
  const download = page.waitForEvent("download");
  await click("Export");
  const { actor, district } = JSON.parse(await readFile(await (await download).path(), "utf8"));
  const { metrics } = actor.progression;
  assert.equal(metrics.Crafts, 40);
  assert.equal(metrics.Handwork, 301);
  assert.equal(metrics.LibraryShifts, 1);
  assert.equal(metrics.FoodSales, 1);
  assert.equal(metrics.Sales, 0);
  assert.equal(metrics.Meals, 1);
  assert.equal(metrics.LunchOrders, 1);
  assert.equal(metrics.Studies, 0);
  assert.equal(district.academy.points, 4, "only the single library shift earned study points");
  assert.ok(!("points" in actor.progression || "practice" in actor.progression));
  assert.deepEqual(errors, []);
  console.log("Crafting, meals, sales, apprenticeship, paid shifts and library study tracked independently.");
} catch (error) {
  console.error(error, errors, (await page.locator("body").innerText()).slice(0, 2000));
  await photo("failure");
  throw error;
} finally {
  await browser.close();
  await server?.close();
}
