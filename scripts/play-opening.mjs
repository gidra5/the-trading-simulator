import assert from "node:assert/strict";
import { chromium } from "playwright";
import { beginWork } from "./start-city.mjs";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(90000);
  await page.goto(process.argv[2] ?? "http://127.0.0.1:5173/game");
  await beginWork(page);
  await page.getByText("No time pressure").waitFor();
  await page.waitForTimeout(1700);
  assert.equal(await page.locator("footer time").textContent(), "00:00");
  await page.getByRole("button", { name: "Learn Entrepreneurship · $5.00" }).click();
  await page.locator(".city-map").waitFor();
  await page.getByText(/before daily needs start/).waitFor();
  await page.waitForFunction(() => document.querySelector("footer time").textContent !== "00:00");
  assert.deepEqual(errors, []);
  console.log("The clock held through training. First license started the city with needs covered.");
} finally {
  await browser.close();
}
