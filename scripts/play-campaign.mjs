import { startCity } from "./start-city.mjs";
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";

// Reach the landmark from a blank profile. Use only visible player controls,
// with no imported save, clock manipulation or direct simulation access.
const output = "test-results/capital-city";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const button = (name) => page.getByRole("button", { name, exact: true });
try {
  await page.goto(process.argv[2] ?? "http://127.0.0.1:4182/game");
  await startCity(page);
  await page.locator(".plan").first().click();
  await button("Lot 275 · Vacant lot").click();
  await button("Simulation speed").click();
  await button("8x").click();
  await button("Deliver").click();
  let result;
  for (let turn = 0; turn < 320; turn++) {
    // Reconsider the build after each production cycle. Resolve actions within a
    // single browser task so a deadline cannot pass between reading and clicking.
    result = await page.evaluate(() => {
      const byText = (selector, pattern) =>
        [...document.querySelectorAll(selector)].find((el) => pattern.test(el.textContent.trim()));
      const press = (selector, pattern) => byText(selector, pattern)?.click();
      const lot = (old) => {
        const index = 250 + ((old - 1) % 4) + 24 * Math.floor((old - 1) / 4);
        return document.querySelector(`.lot[aria-label^="Lot ${index} ·"]`);
      };
      const choose = (index) => lot(index).dispatchEvent(new MouseEvent("click", { bubbles: true }));
      if (document.querySelector("[role=dialog]")) return { finished: true, status: "City celebration" };
      const desk = (name) => document.querySelector(`[data-desk-button=${name}]`)?.click();
      desk("works");
      const goal = byText("aside button", /^Build ·/);
      const target = !goal || goal.textContent.includes("140.00") ? 3 : goal.textContent.includes("480.00") ? 7 : 12;
      desk("freight");
      const deliveries = () => parseInt(byText("aside small", / delivered$/).textContent);
      for (const action of document.querySelectorAll(".manifest button")) {
        if (deliveries() < target && action.isConnected && !action.disabled) action.click();
      }
      press(".specialty", /Manufacturer/);
      for (const [index, name] of [
        [7, "Sawmill"],
        [10, "Pharmacy"],
        [11, "Tool shop"],
        [2, "Market garden"],
        [3, "Sawmill"],
        [9, "Motor works"],
        [5, "Windmill"],
      ]) {
        if (!lot(index).getAttribute("aria-label").endsWith("Vacant lot")) continue;
        const plan = byText(".plan", new RegExp(name));
        if (!plan || plan.disabled) continue;
        plan.click();
        choose(index);
      }
      press(".hiring-hall button", /^Hire for all sites/);
      if (lot(9).getAttribute("aria-label").endsWith("Motor works")) {
        choose(11);
        press(".construction-bar button", /^Upgrade · \$250/);
        document.querySelector('.construction-bar [aria-label="Close"]').click();
      }
      press("[role=radio]", /^Goods$/);
      const reserves = target === 3 ? [16, 20, 16, 16, 16] : target === 7 ? [16, 16, 16, 16, 16] : [40, 16, 24, 16, 16];
      document.querySelectorAll(".commodity").forEach((panel, i) => {
        const stock = parseInt(panel.querySelector("strong").textContent);
        const sell = [...panel.querySelectorAll("button")].find((b) => b.textContent.includes("Sell 5"));
        if (sell && stock >= reserves[i] + 5) sell.click();
      });
      press("[role=radio]", /^City$/);
      const status =
        document.querySelector(".stockbar").innerText.replaceAll("\n", " ") +
        " · " +
        deliveries() +
        " deliveries · " +
        target +
        " needed";
      desk("works");
      press("aside button", /^Build ·/);
      return { finished: !!document.querySelector("[role=dialog]"), status };
    });
    if (turn % 10 === 0 || result.finished) console.log(turn, result.status);
    if (result.finished) break;
    await page.waitForTimeout(750);
  }
  assert.ok(result.finished, "The city did not finish Exchange Tower");
  await button("Keep playing").click();
  await button("Pause").click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.screenshot({ path: output + "/campaign.png" });
  assert.deepEqual(errors, []);
  console.log("Fresh city campaign passed");
} catch (error) {
  console.error(errors, await page.locator("body").innerText());
  await page.screenshot({ path: output + "/campaign-failure.png" });
  throw error;
} finally {
  await browser.close();
}
