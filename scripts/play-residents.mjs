import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { beginWork } from "./start-city.mjs";
import { controls } from "./career-controls.mjs";

const url = process.argv[2] ?? "http://127.0.0.1:5173/game";
const output = "test-results/capital-city";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  locale: "en-US",
  reducedMotion: "reduce",
});
page.setDefaultTimeout(30000);
page.setDefaultNavigationTimeout(120000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const { tab, click, cash, make, skip } = controls(page);
const photo = (name) => page.screenshot({ path: output + "/residents-" + name + ".png" });
try {
  await page.goto(url);
  await beginWork(page);
  await click("Pause");
  await click("Learn Trading · $5.00");
  await make("Food", 15);
  await tab("Goods");
  await tab("Residents");
  await page.getByText("Pharmacy · Build or resume").waitFor();
  await page.getByText("Institute · Build or resume").waitFor();
  const retail = page.getByRole("checkbox", { name: /Sell workshop goods/ });
  await page.getByText(/Sell workshop goods/).click();
  assert.ok(await retail.isChecked());
  await page.getByText(/Bakery loaves.*Table radio/).waitFor();
  await page.locator(".grocery select").first().selectOption("2");
  const opening = await cash();
  await skip(24);
  assert.ok((await cash()) > opening);
  await photo("households");
  assert.equal(await page.locator(".resident-line").count(), 6);
  await click("Follow Reed");
  await page.locator(".receipts>div").first().waitFor();
  assert.ok((await page.locator(".receipts").innerText()).includes("Reed"));
  await photo("trace");
  await tab("Balances");
  const numbers = await page.locator(".money-summary > div > p:nth-child(2)").allInnerTexts();
  assert.equal(numbers.length, 3);
  assert.equal(numbers[0], numbers[2]);
  await photo("books");
  await tab("Households");
  await page.setViewportSize({ width: 360, height: 800 });
  await photo("phone");
  await page.locator(".grocery").evaluate((store) => store.scrollIntoView({ block: "center" }));
  await photo("phone-store");
  assert.ok(await page.locator(".residents").evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  assert.deepEqual(errors, []);
  console.log("Six families traded, followed Reed, reconciled cash and checked mobile.");
} catch (error) {
  console.log(errors);
  await photo("failure");
  throw error;
} finally {
  await browser.close();
}
