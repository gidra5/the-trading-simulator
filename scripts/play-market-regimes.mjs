import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { controls } from "./career-controls.mjs";

const output = "test-results/capital-city/milestone14";
await mkdir(output, { recursive: true });
const server = await preview({
  configFile: false,
  build: { outDir: process.argv[2] ?? "dist" },
  preview: { host: "127.0.0.1", port: 4329, strictPort: true },
});
const browser = await chromium.launch();
const desktop = { width: 1440, height: 940 };
const page = await browser.newPage({ viewport: desktop, locale: "en-US", reducedMotion: "reduce" });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text());
});
const { click, tab, skip } = controls(page);
const photo = async (name) => {
  await page.mouse.move(0, 0);
  const overflow = await page.evaluate(() =>
    [
      document.documentElement,
      ...document.querySelectorAll(
        ".workspace, .workspace > main, .workspace > aside, .exchange-floor, .exchange-macro, .exchange-regime",
      ),
    ]
      .filter((el) => el.scrollWidth > el.clientWidth)
      .map((el) => [el.className, el.clientWidth, el.scrollWidth]),
  );
  assert.deepEqual(overflow, []);
  assert.deepEqual(errors, []);
  await page.screenshot({ path: output + "/" + name + ".png", animations: "disabled" });
  console.log(name);
};
try {
  await page.goto("http://127.0.0.1:4329/game");
  await click("Choose a scenario");
  await page.locator('.founder-fields input[inputmode="numeric"]').fill("17");
  await page.locator(".mode-pick").filter({ hasText: "Merchant Freeport" }).click();
  await click("Found this city");
  await click("Pause");
  await tab("Exchange");
  await page.locator(".exchange-regime").waitFor();
  await skip(72);
  await click("Show order book histogram");
  await page.waitForFunction(() => document.querySelectorAll(".exchange-floor canvas")[1]?.clientWidth > 50);
  const macro = page.locator(".exchange-macro");
  const pill = macro.getByRole("button", { name: /^Tape: (Active|Calm|Turbulent)$/ });
  // The number of live ticks before Pause depends on browser scheduling.
  const regime = await pill.getAttribute("data-regime");
  assert.equal((await pill.innerText()).toLowerCase(), "tape: " + regime);
  for (const viewport of [desktop, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await macro.getByText(/^Macro drivers/).waitFor();
    await pill.click();
    const help = macro.getByRole("dialog");
    await help.waitFor();
    assert.match(await help.innerText(), /spread/i);
    assert.match(await help.innerText(), /fill/i);
    assert.match(await help.innerText(), /risk/i);
    await page.mouse.move(0, 0);
    await macro.locator("strong").first().click();
    await help.waitFor({ state: "hidden" });
    await page.locator(".exchange-floor").evaluate((el) => el.scrollIntoView({ block: "start" }));
    await photo("exchange-" + viewport.width);
  }
  await page.setViewportSize(desktop);
  await page.goto("http://127.0.0.1:4329/simulation");
  await click("Presets");
  const quote = page.getByText("buy / sell", { exact: true }).locator("..").locator("p").last();
  for (const name of ["Gold Tape (XAU)", "Equity Session (NVDA / GOOGL)", "Crypto Momentum (BTC / ETH / SOL)"]) {
    const card = page.locator("section").filter({ has: page.getByRole("heading", { name, exact: true }) });
    const apply = card.getByRole("button", { name: "Apply" });
    await apply.click();
    assert.equal(await apply.getAttribute("aria-pressed"), "true");
    await click("Market");
    await click("Presets");
    assert.equal(await apply.getAttribute("aria-pressed"), "true", name + " remains selected after switching tabs");
    const chart = page.locator("canvas").first();
    const previous = await chart.evaluate((el) => el.toDataURL());
    const start = await quote.innerText();
    await page.waitForFunction(([el, initial]) => el.innerText !== initial, [await quote.elementHandle(), start]);
    const [ask, bid] = (await quote.innerText()).split(" / ").map(Number);
    assert(ask > bid && bid > 0, name + " changed quotes");
    await page.waitForFunction(([el, initial]) => el.toDataURL() !== initial, [await chart.elementHandle(), previous]);
    assert(await chart.isVisible());
    console.log(name, bid, ask);
  }
  await photo("presets");
  await click("Market");
  await page.getByLabel("Price distance mean").fill("0.0099");
  await click("Presets");
  assert.equal(await page.getByRole("button", { name: "Apply", pressed: true }).count(), 0);
  const cards = page.locator("section").filter({ has: page.getByRole("button", { name: "Apply" }) });
  const names = await cards.getByRole("heading").allTextContents();
  assert.deepEqual(names.slice(0, 4), [
    "Baseline",
    "Gold Tape (XAU)",
    "Equity Session (NVDA / GOOGL)",
    "Crypto Momentum (BTC / ETH / SOL)",
  ]);
  for (const card of await cards.all()) {
    const apply = card.getByRole("button", { name: "Apply" });
    await apply.click();
    assert.equal(await apply.getAttribute("aria-pressed"), "true");
  }
  await click("Chart");
  await page.locator("canvas").first().waitFor();
  assert.deepEqual(errors, []);
  console.log("Applied all", names.length, "presets without browser errors.");
} finally {
  await browser.close();
  await server.close();
}
