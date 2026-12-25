import assert from "node:assert/strict";
import { controls } from "./career-controls.mjs";

export async function beginWork(page) {
  const { click, tab, shifts } = controls(page);
  await click("Start working");
  assert.equal(await page.locator("nav [role=radio]").count(), 0);
  await click("Work for wages");
  await shifts("papers", 6);
  await tab("Career");
}

export async function startCity(page) {
  const { click, tab, practice, shifts } = controls(page);
  const clock = page.locator(".game-shell > footer time");
  await beginWork(page);
  await click("Pause");
  const before = await clock.innerText();
  // Plan the end goal before Wholesale is available. Earn each point with
  // a fresh set of shifts and satisfy the trade requirement at the market.
  await page.locator(".catalogue-controls select").first().selectOption("Entrepreneur");
  await page.locator('[data-node="Entrepreneur"] .license-actions button').last().click();
  await tab("Work");
  const { value, max } = await practice();
  assert.equal(value, 6);
  await shifts("papers", max - value - 1);
  assert.equal((await practice()).value, max - 1);
  const goods = page.getByRole("radio", { name: "Goods", exact: true });
  assert.equal(await goods.count(), 0);
  await shifts("papers", 1);
  assert.equal((await practice()).value, 0);
  assert.ok(await goods.isVisible());

  // The second point is banked until the first sale satisfies Entrepreneur.
  await shifts("papers", max);
  assert.equal((await practice()).value, 0);
  assert.equal(await page.getByRole("radio", { name: "City", exact: true }).count(), 0);
  await tab("Career");
  const agenda = page.locator(".agenda-next");
  assert.equal(await agenda.locator(".point-goal").count(), 0);
  assert.match(await agenda.locator('[data-metric="Sales"]').innerText(), /Buy or sell goods\s*0\/1/);
  await agenda.locator(".next-step").click();
  await page.locator(".commodity .sale").first().click();
  await tab("City");
  await page.locator(".city-map").waitFor();
  assert.equal(await clock.innerText(), before);
  await click("Resume");
}
