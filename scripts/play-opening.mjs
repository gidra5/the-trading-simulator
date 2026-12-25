import assert from "node:assert/strict";
import { chromium } from "playwright";
import { startCity } from "./start-city.mjs";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, locale: "en-US" });
try {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(20000);
  await page.goto(process.argv[2] ?? "http://127.0.0.1:5173/game");
  await startCity(page);
  await page.locator('[data-cell="274"]').click();
  await page.locator(".plan").filter({ hasText: "Market garden" }).click();
  const deliver = page.getByRole("button", { name: "Deliver", exact: true });
  await deliver.click({ timeout: 60000 });
  await page.getByText("1 delivered", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log("Paid work, Wholesale and Enterprise reached the first market garden and delivery through the queue.");
} catch (error) {
  console.error((await page.locator("body").innerText()).slice(0, 1150));
  throw error;
} finally {
  await browser.close();
}
