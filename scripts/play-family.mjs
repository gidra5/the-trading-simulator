import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { beginWork } from "./start-city.mjs";

const output = "test-results/capital-city";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const button = (name) => page.getByRole("button", { name, exact: true });
const click = (name) => button(name).click();
const photo = (name) => page.screenshot({ path: output + "/" + name + ".png" });
page.setDefaultTimeout(60000);

try {
  await page.goto(process.argv[2] ?? "http://127.0.0.1:4182/game");
  await beginWork(page);
  await click("Pause");
  await click("Learn Handwork · $2.00");
  const papers = page.locator('[data-job="papers"] button').last();
  const work = (count) =>
    papers.evaluate((button, n) => {
      for (let i = 0; i < n; i++) button.click();
    }, count);
  await work(20);
  await button("Become a partner").waitFor();
  await photo("union");
  await click("Become a partner");
  assert.match(await papers.innerText(), /1.38/);
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  await page.reload();
  await papers.waitFor();
  assert.match(await papers.innerText(), /1.38/);
  await work(170);
  await click("Collect honor");
  await click("Start a new generation · $50.00");
  await photo("heir");
  await page.getByRole("dialog").locator("input").fill("Rose");
  await click("Pass on the business");
  await page.getByText("Rose · 10 shifts").waitFor();
  assert.equal(await page.locator(".money").innerText(), "$50.00");
  assert.equal(await page.locator(".city-map").count(), 0);
  assert.match(await papers.innerText(), /1.10/);
  await click("Settings");
  await page.getByText("Rose · Generation 2").waitFor();
  await page.getByText("Handwork", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log("First Avenue, union offer, reload, mastery, inheritance and family album passed");
} catch (e) {
  console.error(errors, (await page.locator("body").innerText()).slice(0, 2000));
  await photo("family-failure");
  throw e;
} finally {
  await browser.close();
}
