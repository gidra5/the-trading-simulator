import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { controls } from "./career-controls.mjs";

const server = await preview({
  configFile: false,
  build: { outDir: process.argv[2] ?? "dist" },
  preview: { host: "127.0.0.1", port: 0 },
});
const url = `http://127.0.0.1:${server.httpServer.address().port}`;
const browser = await chromium.launch();
const page = await browser.newPage({
  locale: "en-US",
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
});
page.setDefaultTimeout(60000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (e) => {
  if (e.type() === "error") errors.push(e.text());
});
const { button, click, tab, skip } = controls(page);
const select = (name) => page.getByRole("combobox", { name, exact: true });

async function tradeDesk() {
  await tab("Goods");
  await tab("Trade desk");
  const ticket = page.locator("form.desk-column select");
  const values = () => ticket.evaluateAll((fields) => fields.map((el) => el.value));
  await select("Receive").waitFor();
  assert.deepEqual(await values(), ["Money", "Food"]);
  await select("Receive").selectOption("Commodities");
  await select("Pay with").selectOption("Stone");
  await click("Reverse the trade");
  assert.deepEqual(await values(), ["Commodities", "Stone"]);
  await tab("Standing order");
  await select("Run when").selectOption("below");
  await select("Watch").selectOption("Stone");
  await click("Dip buyer");
  const preset = ["Money", "Commodities", "ask", "Commodities"];
  assert.deepEqual(await values(), preset);
  await click("Place order");
  await select("Receive").selectOption("Food");
  await select("Pay with").selectOption("Stone");
  await select("Run when").selectOption("above");
  await select("Watch").selectOption("Food");
  await click("Edit order");
  assert.deepEqual(await values(), preset);
}

async function histogramControls() {
  await tab("Exchange");
  const show = button("Show order book histogram");
  const hide = button("Hide order book histogram");
  // The chart keeps the panel mounted after its first opening for the closing transition.
  await show.click();
  await hide.click();
  const panel = page.locator('.exchange-floor div[aria-hidden]:has(button[aria-label^="Histogram mode"])');
  const items = panel.locator("button");
  assert.equal(await items.count(), 2);
  assert.equal(await panel.getAttribute("aria-hidden"), "true");
  assert.ok(await panel.evaluate((el) => el.inert));
  for (const item of await items.all()) {
    await item.focus();
    assert.ok(!(await item.evaluate((el) => el === document.activeElement)));
  }
  await show.press("Shift+Tab");
  assert.ok(!(await panel.evaluate((el) => el.contains(document.activeElement))));
  await page.keyboard.press("Tab");
  assert.ok(await show.evaluate((el) => el === document.activeElement));

  await show.click();
  assert.equal(await panel.getAttribute("aria-hidden"), "false");
  assert.ok(!(await panel.evaluate((el) => el.inert)));
  await hide.press("Shift+Tab");
  assert.ok(await items.last().evaluate((el) => el === document.activeElement));
  await page.keyboard.press("Shift+Tab");
  for (const item of await items.all()) {
    assert.ok(await item.evaluate((el) => el === document.activeElement));
    const pressed = await item.getAttribute("aria-pressed");
    await item.click();
    assert.notEqual(await item.getAttribute("aria-pressed"), pressed);
    await page.keyboard.press("Tab");
  }
  await hide.click();
}

async function exchangeTickets() {
  const desk = page.locator(".broker-desk");
  const field = (name) => page.getByLabel(name, { exact: true });
  const enter = async (label, value, action) => {
    const input = field(label);
    const form = desk.locator("form").filter({ has: input });
    assert.deepEqual(await form.locator("button:not([type=button])").allInnerTexts(), [action]);
    await input.fill("0");
    assert.ok(await button(action).isDisabled());
    const before = await desk.innerText();
    await input.press("Enter");
    assert.equal(await desk.innerText(), before);
    await input.fill(value);
    assert.ok(await button(action).isEnabled());
    await input.press("Enter");
  };
  await field("Amount").fill("10");
  await click("Deposit");
  const shareReceipt = page.locator(".action-receipt").filter({ hasText: /Shares/ });
  await enter("Size", "0.05", "Place Order");
  await desk.getByText(/^Bought /).waitFor();
  await shareReceipt.waitFor();
  await shareReceipt.waitFor({ state: "detached" });
  await click("Place Order");
  await shareReceipt.waitFor();
  await tab("Limit");
  await click("Use quote");
  await enter("Limit price", "0.001", "Place Order");
  const cancel = desk.locator(".broker-orders button");
  await cancel.click();
  await tab("Ladder");
  await field("Low").fill("0.3");
  await field("High").fill("0.6");
  await field("Size").fill("2");
  await enter("Steps", "2", "Place Order");
  assert.equal(await cancel.count(), 2);
  await cancel.first().click();
  await cancel.click();
  await tab("Schedule");
  await click("Use quote");
  await enter("Total budget", "1", "Start recurring buys");
  await button("Stop schedule").waitFor();
  await tab("Market");
  await desk.locator(".broker-running").click();
  await click("Stop schedule");
  await desk.getByRole("button", { name: /^Price Alerts/ }).click();
  await click("Quote");
  await enter("Alert price", "3", "Add alert");
  assert.equal(await field("Alert price").inputValue(), "");
  await desk.getByRole("button", { name: /^Remove Above alert/ }).click();
}

async function optionRing(selector, color) {
  const label = page.locator(selector).first();
  const checkbox = label.getByRole("checkbox");
  await checkbox.press("Shift+Tab");
  await page.keyboard.press("Tab");
  assert.ok(await checkbox.evaluate((el) => el.matches(":focus-visible")));
  assert.equal(await label.evaluate((el) => getComputedStyle(el).outline), color + " solid 2px");
  assert.equal(await checkbox.evaluate((el) => getComputedStyle(el.nextElementSibling).outlineStyle), "none");
  await label.click();
  assert.equal(await label.evaluate((el) => getComputedStyle(el).outlineStyle), "none");
}

async function findSettings() {
  await click("Find an action");
  const input = select("Find an action");
  const list = page.getByRole("listbox", { name: "Find an action" });
  const options = list.getByRole("option");
  const active = async (index) => {
    const id = await options.nth(index).getAttribute("id");
    assert.ok(id);
    assert.equal(await input.getAttribute("aria-activedescendant"), id);
    assert.equal(await list.getByRole("option", { selected: true }).getAttribute("id"), id);
  };
  assert.equal(await input.getAttribute("aria-expanded"), "true");
  assert.equal(await input.getAttribute("aria-autocomplete"), "list");
  assert.equal(await input.getAttribute("aria-controls"), await list.getAttribute("id"));
  await active(0);
  await input.press("ArrowUp");
  await active(-1);
  await input.press("ArrowDown");
  await active(0);
  await options.nth(1).hover();
  await active(1);
  await input.fill("zzzzz");
  assert.equal(await options.count(), 0);
  assert.equal(await input.getAttribute("aria-activedescendant"), null);
  await input.press("Enter");
  await input.fill("Settings");
  await active(0);
  await input.press("Home");
  assert.equal(await input.evaluate((el) => el.selectionStart), 0);
  await input.press("End");
  assert.equal(await input.evaluate((el) => el.selectionStart), "Settings".length);
  await input.press("Enter");
  await page.locator(".chronicle").waitFor();
}

async function checkAxis(chart, language, bounds) {
  const expected = await page.evaluate(
    ({ language, bounds }) =>
      bounds.map((n) => n.toLocaleString(language, { notation: "compact", maximumSignificantDigits: 5 })),
    { language, bounds },
  );
  assert.deepEqual(await chart.locator("text").allTextContents(), expected);
}

async function patentsAndCharts() {
  const download = page.waitForEvent("download");
  await click("Export");
  const save = JSON.parse(await readFile(await (await download).path(), "utf8"));
  // Give two boroughs a choice of patents and make compact axis labels distinguishable.
  Object.assign(save.district.academy, {
    tech: ["apprentices", "library", "coldStorage", "agronomy"],
    books: ["agronomy", "apprentices"],
  });
  save.district.chronicle.samples[0].revenue = 12500;
  save.actor.inventory.resources.Food = 18;
  const chooser = page.waitForEvent("filechooser");
  await click("Import");
  await (
    await chooser
  ).setFiles({
    name: "Controls.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(save)),
  });
  await click("Confirm");
  await page.getByText("Save imported.").waitFor();
  await tab("Invest");
  await page.locator(".bank-certificate > button").click();
  await optionRing(".bank-renew", "rgb(23, 69, 82)");
  await tab("Goods");
  await tab("Market Hall");
  await optionRing(".listing-option", "rgb(255, 197, 93)");
  const trade = await page.locator(".barter-result b").innerText();
  await click("Trade goods");
  assert.equal(await page.locator(".barter-result .met").innerText(), "Traded " + trade);
  assert.ok(await button("Trade goods").isDisabled());
  await tab("Neighbors");
  const boroughs = page.locator(".neighbor-picker button");
  const patent = select("Patent license");
  await boroughs.first().click();
  await patent.selectOption("apprentices");
  assert.equal(await patent.locator("option").count(), 2);
  await boroughs.nth(1).click();
  assert.equal(await patent.inputValue(), "");
  assert.equal(await patent.locator("option").count(), 3);
  await patent.selectOption("agronomy");
  await boroughs.first().click();
  assert.equal(await patent.inputValue(), "apprentices");
  await click("Settings");
  const revenue = page.locator(".chronicle figure svg").first();
  for (const language of ["en", "uk", "ru"]) {
    await page.locator(".language-picker select").selectOption(language);
    await page.locator(`html[lang=${language}]`).waitFor();
    await checkAxis(revenue, language, [14000, 11000]);
  }
}

async function uiKit() {
  await page.goto(url + "/ui-kit");
  const language = select("Language");
  assert.equal(await language.inputValue(), "en");
  await checkAxis(page.getByRole("img", { name: "Weekly sales" }), "ru", [28000, 12000]);
  await language.press("ArrowDown");
  assert.equal(await language.inputValue(), "uk");
  await click("Reset language");
  assert.equal(await language.inputValue(), "en");
  for (const field of [page.getByRole("checkbox", { name: "Heatmap" }), page.getByRole("slider", { name: /Range/ })]) {
    await field.press("Shift+Tab");
    await page.keyboard.press("Tab");
    assert.ok(
      await field.evaluate((el) => {
        const style = getComputedStyle(el.type === "checkbox" ? el.nextElementSibling : el);
        return el.matches(":focus-visible") && style.outlineStyle !== "none" && style.outlineWidth === "2px";
      }),
    );
  }
}

try {
  await page.goto(url + "/game");
  await click("Choose a scenario");
  await page.locator(".mode-pick").filter({ hasText: "Open City" }).click();
  await page.getByLabel("City seed").fill("17");
  await click("Found this city");
  await click("Pause");
  await tradeDesk();
  await skip(24);
  await histogramControls();
  await exchangeTickets();
  await findSettings();
  await patentsAndCharts();
  await uiKit();
  assert.deepEqual(errors, []);
  console.log("Controlled selects, search navigation, localized charts and keyboard outlines passed.");
} finally {
  await browser.close();
  await server.close();
}
