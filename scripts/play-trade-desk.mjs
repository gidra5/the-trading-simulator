import { chromium } from "playwright";
import { mkdir, readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { trainSeat } from "../server/partners/fixtures.mjs";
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
page.setDefaultTimeout(20000);
page.setDefaultNavigationTimeout(120000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const { tab, click, cash, make, skip } = controls(page);
const photo = (name) => page.screenshot({ path: output + "/desk-" + name + ".png" });
const field = (name) => page.locator('form.desk-column input[name="' + name + '"]');
const choose = (label, choice) =>
  page.getByRole("combobox", { name: label, exact: true }).selectOption({ label: choice });
const first = page.locator('.desk-order[data-order="1"]');
const history = page.locator(".desk-journal li");
async function updateSave(change) {
  await click("Settings");
  const download = page.waitForEvent("download");
  await click("Export");
  const save = JSON.parse(await readFile(await (await download).path(), "utf8"));
  change(save);
  const chooser = page.waitForEvent("filechooser");
  await click("Import");
  await (
    await chooser
  ).setFiles({
    name: "Trader.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(save)),
  });
  await click("Confirm");
  await page.getByText("Save imported.").waitFor();
}
async function checkCommands(unlocked) {
  await page.keyboard.press("/");
  const results = page.locator(".find-results");
  await results.waitFor();
  assert.equal(await results.getByText("Account Profile", { exact: true }).count(), Number(unlocked));
  assert.equal(await results.getByText("Trade desk", { exact: true }).count(), Number(unlocked));
  await page.keyboard.press("Escape");
  await results.waitFor({ state: "hidden" });
}
try {
  await page.goto(url);
  await beginWork(page);
  await click("Pause");
  assert.equal(await page.getByRole("radio", { name: "Goods", exact: true }).count(), 0);
  await checkCommands(false);
  await updateSave((save) => trainSeat(save, "Forestry", "TradeDesk"));
  await make("Food", 8);
  await tab("Goods");
  await tab("Trade desk");
  assert.equal(await page.getByRole("radio", { name: "City", exact: true }).count(), 0);
  const original = await cash();
  await click("Reverse the trade");
  await field("units").fill("0");
  assert.equal(await page.locator(".desk-place button:disabled:not(.button-primary)").count(), 1);
  await field("units").fill("8");
  assert.equal(await page.locator(".desk-place button:enabled.button-primary").count(), 1);
  await click("Trade now");
  await history.filter({ hasText: "Spot trade" }).waitFor();
  assert.ok((await cash()) > original);
  await click("Reverse the trade");
  await choose("Receive", "Timber");
  await field("units").fill("1");
  await tab("Standing order");
  await choose("Run when", "Stock at or below");
  await choose("Watch", "Timber");
  await field("threshold").fill("0");
  await field("limit").fill("16");
  await field("reserve").fill("1");
  await field("repeats").fill("3");
  await click("Place order");
  await first.waitFor();
  await photo("rule");
  const funds = await cash();
  await skip(18);
  await first.getByText("Waiting for the signal").waitFor();
  assert.ok((await cash()) < funds);
  assert.equal(await history.count(), 2);
  const trace = page.getByRole("slider", { name: "Buy 1 Timber price history" });
  await trace.waitFor();
  const live = await trace.getAttribute("aria-valuetext");
  await trace.press("Home");
  assert.notEqual(await trace.getAttribute("aria-valuetext"), live);
  await trace.press("End");
  assert.equal(await trace.getAttribute("aria-valuetext"), live);
  await click("Compare lots");
  await page.getByRole("button", { name: /^Use 5 Timber at/ }).click();
  assert.equal(await field("units").inputValue(), "5");
  assert.ok(Number(await field("limit").inputValue()) > 0);
  await choose("Run when", "Pair makes a new low");
  assert.equal(await field("threshold").count(), 0);
  await photo("prices");
  await click("Pause order");
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  await page.reload();
  await tab("Goods");
  await tab("Trade desk");
  await first.getByText("Paused", { exact: true }).waitFor();
  assert.equal(await history.count(), 2);
  await click("Edit order");
  await choose("Run when", "Freight index at or above");
  await field("threshold").fill("100");
  await click("Replace and restart");
  await first.getByText("Waiting for the signal").waitFor();
  await click("Place order");
  assert.equal(await page.locator(".desk-order").count(), 2);
  await click("Move to first");
  assert.equal(await page.locator(".desk-order").first().getAttribute("data-order"), "2");
  await page.setViewportSize({ width: 390, height: 844 });
  const fits = await page.locator(".trade-desk").evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
  assert.ok(fits, "The order editor must fit on a phone");
  await click("Compare lots");
  const historyPlot = page.locator(".price-trace-plot");
  await historyPlot.scrollIntoViewIfNeeded();
  await page.locator(".price-trace input").click({ position: { x: 12, y: 30 } });
  assert.equal(await trace.inputValue(), "0");
  assert.ok(await page.locator(".desk-market").evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  await photo("phone");
  await first.getByRole("button", { name: "Cancel order" }).click();
  await click("Cancel order");
  await click("Set up food restocking");
  assert.equal(await field("repeats").inputValue(), "5");
  await click("Place order");
  await page.locator('.desk-order[data-order="3"]').waitFor();
  await page.setViewportSize({ width: 1440, height: 900 });
  await photo("queue");
  await tab("Wholesale");
  await photo("wholesale");
  const inspectBid = page.getByRole("button", { name: /^View Timber sale prices/ });
  await inspectBid.waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await photo("wholesale-phone");
  await checkCommands(true);
  assert.ok(await page.locator(".price-board").evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  await inspectBid.click();
  await page.getByRole("slider", { name: "Sell 1 Timber price history" }).waitFor();
  assert.equal(await page.getByRole("combobox", { name: "Pay with" }).inputValue(), "Commodities");
  assert.equal(await page.getByRole("combobox", { name: "Receive" }).inputValue(), "Money");
  await page.setViewportSize({ width: 1440, height: 900 });
  await updateSave(({ district }) => {
    district.auction.book.orders[0].expires = district.cycle - 2;
  });
  await tab("Goods");
  await tab("Trade desk");
  await page.getByText(/Expires in 0s/).waitFor();
  await click("Edit order");
  assert.equal(await field("lifetime").inputValue(), "1");
  assert.deepEqual(errors, []);
  console.log(
    "Trading founder sold food, automated a guarded timber purchase, reloaded a paused program, revised an index trigger, prioritized and cancelled on a phone.",
  );
} catch (error) {
  console.error(errors, (await page.locator("body").innerText()).slice(0, 2000));
  await photo("failure");
  throw error;
} finally {
  await browser.close();
}
