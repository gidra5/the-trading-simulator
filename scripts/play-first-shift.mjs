import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { controls } from "./career-controls.mjs";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: "en-US" });
const { button, click, tab, meter, cash, practice, shifts, skip } = controls(page);
const output = "test-results/capital-city/first-shift";
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const photo = (name) => page.screenshot({ path: output + "/" + name + ".png" });
page.setDefaultTimeout(90000);
await mkdir(output, { recursive: true });
try {
  await page.goto(process.argv[2] ?? "http://127.0.0.1:4182/game");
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
  const { max, value } = await practice();
  assert.equal(value, 6 * 3 + 2);
  await page.locator(".practice-strip").click();
  await page.locator(".catalogue-controls select").first().selectOption("Handwork");
  await page.locator('[data-node="Handwork"] .skill-details').click();
  const wage = page.locator('[data-node="Handwork"] .license-actions button');
  assert.ok(await wage.first().isDisabled());
  await wage.last().click();
  await page.locator('[data-node="Duty"] .license-actions button').last().click();
  await tab("Crafting");
  // Sell some of the harvest to leave warehouse space. Rest recovers calm
  // but should never advance the queued skill on its own.
  let earned = value;
  while (earned + 8 < max) {
    if ((await meter("Calm")) < 40) {
      await tab("After hours");
      await click("Take a break");
      await page.locator("dialog[aria-modal=true]").waitFor({ state: "hidden" });
      await tab("Crafting");
      assert.equal((await practice()).value, earned);
    }
    await click("Grow food");
    await click("Grow food");
    await sell.click();
    earned += 8;
  }
  while (earned + 3 < max) {
    await click("Grow food");
    earned += 3;
  }
  assert.equal((await practice()).value, earned);
  assert.equal(await page.getByRole("radio", { name: "Work", exact: true }).count(), 0);
  const clock = page.locator(".game-shell > footer time");
  const before = await clock.innerText();
  await click("Grow food");
  assert.equal((await practice()).value, earned + 3 - max);
  await tab("Work");
  assert.equal(await clock.innerText(), before);
  assert.equal(await page.locator("[data-job]").count(), 1);
  assert.equal(await page.locator("[data-job=papers] .job-actions button").count(), 1);
  const old = await cash();
  await page.locator("[data-job=papers] .job-actions button").click();
  assert.ok((await cash()) > old);
  await shifts("papers", max - (await practice()).value - 1);
  assert.equal(await button("Clock in").count(), 0);
  await shifts("papers", 1);
  assert.equal(await clock.innerText(), before);
  await click("Clock in");
  await skip(12);
  assert.equal((await practice()).value, 2, "two paid automatic shifts count like two manual shifts");
  await click("Clock out");
  await skip(12);
  assert.equal((await practice()).value, 2, "the same time off duty gives no practice");
  await page.setViewportSize({ width: 390, height: 844 });
  await tab("Crafting");
  await photo("phone");
  await tab("After hours");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.keyboard.press("Escape");
  await page.locator(".hand-workshop").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Crafting, sales, rest and immediate skill unlocks passed. Automatic shifts granted practice only on duty.",
  );
} catch (error) {
  console.error(error, errors, (await page.locator("body").innerText()).slice(0, 2000));
  await photo("failure");
  throw error;
} finally {
  await browser.close();
}
