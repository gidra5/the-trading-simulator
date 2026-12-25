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
  const { click, tab, skip, shifts } = controls(page);
  const study = async () => {
    for (const seconds of [120, 120, 60]) await skip(seconds);
  };
  await beginWork(page);
  await click("Pause");
  // Plan the end goal before Wholesale is available. Earn each point with
  // a fresh set of shifts and satisfy the trade requirement at the market.
  await page.locator(".catalogue-controls select").first().selectOption("Entrepreneur");
  await page.locator('[data-node="Entrepreneur"] .license-actions button').last().click();
  await tab("Work");
  await study();
  assert.equal(await page.getByRole("radio", { name: "City", exact: true }).count(), 0);
  await shifts("papers", 6);
  await tab("Goods");
  await page.locator(".commodity .sale").first().click();
  await study();
  await tab("City");
  await page.locator(".city-map").waitFor();
  await click("Resume");
}
