import assert from "node:assert/strict";
import { controls } from "./career-controls.mjs";

export async function openCity(page) {
  const { click } = controls(page);
  await click("Choose a scenario");
  await page.locator(".mode-pick").filter({ hasText: "Open City" }).click();
  await page.getByLabel("City seed").fill("17");
  await click("Found this city");
  await click("Pause");
}

export async function beginWork(page) {
  const { click, tab, shifts } = controls(page);
  await click("Start working");
  assert.equal(await page.locator("nav [role=radio]").count(), 0);
  await click("Work for wages");
  await shifts("papers", 6);
  await tab("Career");
}

export async function startCity(page) {
  const { click, tab, milestone, repeat, shifts } = controls(page);
  const clock = page.locator(".game-shell > footer time");
  await beginWork(page);
  await click("Pause");
  const before = await clock.innerText();
  // Planning a business adds Wholesale first. A full shift milestone
  // supplies the stock but never advances the queued sale counter.
  await page.locator(".catalogue-controls select").first().selectOption("Entrepreneur");
  await page.locator('[data-node="Entrepreneur"] .license-actions button').last().click();
  await shifts("papers", 180 - 6);
  assert.deepEqual(await milestone("FoodSales"), { value: 0, max: 30 });
  const sell = page.locator(".cash-sale");
  await repeat(sell, 29);
  assert.deepEqual(await milestone("FoodSales"), { value: 29, max: 30 });
  const goods = page.getByRole("radio", { name: "Goods", exact: true });
  assert.equal(await goods.count(), 0);
  await sell.click();
  assert.ok(await goods.isVisible());

  const city = page.getByRole("radio", { name: "City", exact: true });
  assert.equal(await city.count(), 0);
  await tab("Career");
  const agenda = page.locator(".agenda-next");
  assert.match(await agenda.locator('[data-metric="Sales"]').innerText(), /0\s*\/\s*8/);
  const turnover = agenda.locator('[data-metric="Turnover"]');
  assert.match(await turnover.innerText(), /100/);
  await agenda.locator(".next-step").click();
  const food = page.locator(".commodity").first();
  // Eight tiny orders meet the transaction count alone. Only actual
  // turnover on Goods orders counts towards the second requirement.
  await click("×1");
  await repeat(food.locator(".sale"), 8);
  assert.equal(await city.count(), 0);
  await tab("Career");
  assert.equal(await agenda.locator('[data-metric="Sales"]').count(), 0);
  assert.ok(await turnover.isVisible());
  await agenda.locator(".next-step").click();
  await page.locator(".wholesale-lot input").fill("24");
  await food.locator(".purchase").click();
  await food.locator(".sale").click();
  if (!(await city.count())) await food.locator(".purchase").click();
  await tab("City");
  await page.locator(".city-map").waitFor();
  assert.equal(await clock.innerText(), before);
  await click("Resume");
}

// Both founders qualify through the market while the shared clock is running.
export async function startTrading(page) {
  const { tab, shifts, repeat } = controls(page);
  await tab("Career");
  await page.locator(".catalogue-controls select").first().selectOption("Entrepreneur");
  for (const skill of ["Entrepreneur", "Neighbors"])
    await page.locator(`[data-node="${skill}"] .license-actions button`).last().click();
  await shifts("papers", 180);
  await repeat(page.locator(".cash-sale"), 30);
  await tab("Goods");
  const food = page.locator(".commodity").first();
  await page.locator(".wholesale-lot input").fill("10");
  for (let n = 0; n < 4; n++) {
    await food.locator(".purchase").click();
    await food.locator(".sale").click();
  }
  await tab("City");
}
