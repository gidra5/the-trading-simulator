import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { controls } from "./career-controls.mjs";

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  locale: "en-US",
  reducedMotion: "reduce",
});
page.setDefaultTimeout(120000);
page.setDefaultNavigationTimeout(180000);
const errors = [];
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.error(e.message);
});
const out = "test-results/capital-city/integrity";
await mkdir(out, { recursive: true });
const { skip, button, click, cash, tab } = controls(page);
const photo = (name) => page.screenshot({ path: out + "/" + name + ".png" });
const press = (regex) => page.getByRole("button", { name: regex }).first().click();
const reload = async () => {
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  await page.reload();
  await button("Resume").waitFor();
};
const banking = async () => {
  await tab("Company");
  await tab("Bank & City Hall");
};
try {
  await page.goto(process.argv[2] ?? "http://127.0.0.1:5173/game");
  await click("Choose a scenario");
  await page.locator(".mode-pick").last().click();
  await page.getByLabel("City seed").fill("64");
  await click("Found this city");
  await click("Pause");
  await tab("Goods");
  for (const name of ["Food", "Timber"]) {
    const card = page
      .locator(".commodity")
      .filter({ has: page.getByRole("heading", { name: new RegExp("^" + name) }) });
    for (let i = 0; i < 4; i++) await card.locator("button.purchase").last().click();
  }
  await skip(6);
  await tab("Neighbors");
  assert.equal(await page.getByRole("button", { name: /^Sell on credit/ }).count(), 0);
  await press(/^Sell Food/);
  await skip(36);
  const wallet = await cash();
  await press(/^Sell on credit/);
  await page.getByText("Invoice outstanding").waitFor();
  assert.equal(await cash(), wallet);
  await skip(30);
  await page.getByRole("heading", { name: "Buyer in default" }).waitFor();
  await photo("default");
  await press(/^File a claim/);
  await reload();
  await tab("Neighbors");
  await page.getByRole("heading", { name: "Collection order" }).waitFor();
  await skip(36);
  await page.getByRole("heading", { name: "Funds ready" }).waitFor();
  const collect = page.getByRole("button", { name: /^Collect \$/ });
  const amount = Number((await collect.innerText()).split("$")[1]);
  await collect.click();
  assert.equal(await cash(), wallet + Math.round(amount * 100));
  await tab("Company");
  await page.getByLabel("Company name").fill("Vega Independent");
  await click("Register for free");
  await tab("Bank & City Hall");
  await click("Open sealed report");
  const original = await cash();
  await press(/^Insider trade/);
  assert.equal(await cash(), original - 2000);
  await skip(36);
  await page.getByText("Under investigation").waitFor();
  await reload();
  await banking();
  await page.getByText("Under investigation").waitFor();
  await page.locator(".disclosure-desk").scrollIntoViewIfNeeded();
  await photo("hearing");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator(".disclosure-desk").scrollIntoViewIfNeeded();
  await photo("phone");
  assert.ok(await page.locator(".disclosure-desk").evaluate((el) => el.scrollWidth <= el.clientWidth));
  await press(/^Settle now/);
  await page.getByText("Settled voluntarily").waitFor();
  assert.equal(await cash(), original - 400);
  await page.setViewportSize({ width: 1440, height: 900 });
  await skip(120);
  await skip(96);
  await click("Open sealed report");
  const before = await cash();
  await press(/^Report to board/);
  assert.equal(await cash(), before + 300);
  await page.getByText("Reported", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Supplied a rival on credit, recovered a default after reload, settled an insider case, checked mobile layout and made a public disclosure.",
  );
} catch (e) {
  console.error((await page.locator("body").innerText()).slice(0, 2000));
  await photo("failure");
  throw e;
} finally {
  await browser.close();
}
