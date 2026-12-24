import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { controls } from "./career-controls.mjs";

const output = "test-results/capital-city/scenarios";
await mkdir(output, { recursive: true });
const server = await preview({
  configFile: false,
  build: { outDir: process.argv[2] ?? "dist" },
  preview: { host: "127.0.0.1", port: 4317, strictPort: true },
});
const browser = await chromium.launch();
const desktop = { width: 1440, height: 900 };
const phone = { width: 390, height: 844 };
const errors = [];
let page;
async function setup() {
  page = await browser.newPage({ viewport: desktop, locale: "en-US", reducedMotion: "reduce" });
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(20000);
  await page.goto("http://127.0.0.1:4317/game");
  await controls(page).click("Choose a scenario");
  await page.locator('.founder-fields input[inputmode="numeric"]').fill("17");
  assert.equal(await page.locator(".mode-pick").count(), 6);
  assert.match(await page.locator(".mode-pick").last().innerText(), /Open City/);
}
async function start(scenario) {
  const { click } = controls(page);
  await page.locator(".mode-pick").filter({ hasText: scenario }).click();
  await click("Found this city");
  await click("Pause");
  await page.locator(".challenge-progress").getByText(scenario, { exact: true }).waitFor();
}
async function check() {
  const overflow = await page.evaluate(() =>
    [
      document.documentElement,
      ...document.querySelectorAll(
        ".city-poster, .city-program, .scenario-grid, .mode-pick, .workspace, .workspace main, .workspace > aside, .broker-desk, .challenge-progress, .trade-desk, .desk-presets, .construction-bar, .workplace-meta, .supply-line",
      ),
    ]
      .filter((el) => el.scrollWidth > el.clientWidth)
      .map((el) => [el.className, el.scrollWidth, el.clientWidth]),
  );
  assert.deepEqual(overflow, []);
  assert.deepEqual(errors, []);
}
async function photo(name) {
  await check();
  await page.screenshot({ path: output + "/" + name + ".png", animations: "disabled" });
}
try {
  await setup();
  await page.locator(".mode-pick").filter({ hasText: "Hard Winter" }).click();
  await photo("title-scenarios");
  await page.setViewportSize(phone);
  await photo("phone");
  await page.locator(".mode-pick").last().click();
  await page.locator(".city-program button[type=submit]").scrollIntoViewIfNeeded();
  await check();
  await page.setViewportSize(desktop);
  await start("Hard Winter");
  const winter = async () => {
    await page.locator('.map-sky[data-sky="snow"]').waitFor();
    assert.match(await page.locator(".map-forecast").innerText(), /Winter\s*·\s*Snow/);
    assert.match(await page.locator(".challenge-progress").innerText(), /Stage 0 \/ 2/);
  };
  await winter();
  await photo("winter");
  await controls(page).skip(108);
  await winter();
  await controls(page).skip(102);
  await winter();
  assert.match(await page.locator(".challenge-progress").innerText(), /37 cycles left/);
  await check();
  await page.close();

  await setup();
  await start("People's Charter");
  assert.match(await page.locator(".challenge-progress").innerText(), /Elections 0 \/ 2 · Prosperity 50 \/ 70/);
  await check();
  await page.close();

  await setup();
  await start("Merchant Freeport");
  const { click, tab, skip, cash } = controls(page);
  assert.equal(await cash(), 12000);
  const freeport = page.locator(".broker-desk .challenge-progress");
  for (const view of ["exchange", "account"]) {
    if (view === "exchange") await tab("Exchange");
    else await click("Account profile");
    await freeport.getByText("Merchant Freeport", { exact: true }).waitFor();
    assert.match(await freeport.innerText(), /Net worth · \$120\.00 \/ \$1,500\.00/);
    assert.match(await freeport.innerText(), /60 cycles left/);
    for (const size of [desktop, phone]) {
      await page.setViewportSize(size);
      await freeport.scrollIntoViewIfNeeded();
      await photo(view + (size === phone ? "-phone" : ""));
    }
    await page.setViewportSize(desktop);
  }
  await tab("Goods");
  await tab("Trade desk");
  await tab("Standing order");
  const field = (name) => page.locator('form.desk-column [name="' + name + '"]').inputValue();
  const select = (name) => page.getByRole("combobox", { name, exact: true }).inputValue();
  for (const [label, give, take, signal, units, reserve, repeats, interval, lifetime, threshold] of [
    ["Demand scalper", "Medicine", "Money", "demand", 1, 6, 5, 2, 48, null],
    ["Surplus liquidator", "Food", "Money", "above", 5, 24, 8, 3, 72, 36],
    ["Food-for-Timber barter", "Food", "Commodities", "above", 2, 18, 5, 4, 60, 28],
    ["Dip buyer", "Money", "Commodities", "ask", 1, 25, 6, 4, 60, null],
  ]) {
    await click(label);
    assert.equal(await select("Pay with"), give);
    assert.equal(await select("Receive"), take);
    assert.equal(await select("Run when"), signal);
    assert.equal(await select("Watch"), give === "Money" ? take : give);
    for (const [name, n] of Object.entries({ units, reserve, repeats, interval, lifetime }))
      assert.equal(Number(await field(name)), n);
    if (threshold) assert.equal(Number(await field("threshold")), threshold);
    assert.ok(Number(await field("limit")) > 0);
  }
  const ask = Number((await page.locator(".desk-rate strong").innerText()).replace("$", ""));
  const dip = Math.floor(ask * 95) / 100;
  assert.equal(Number(await field("threshold")), dip);
  assert.equal(Number(await field("limit")), dip);
  await click("Place order");
  await page.locator('.desk-order[data-order="1"]').waitFor();
  await page.locator("form.desk-column").evaluate((el) => el.scrollIntoView({ block: "start" }));
  await photo("presets");
  await page.setViewportSize(phone);
  await check();
  await page.setViewportSize(desktop);
  await tab("City");
  const cell = (i) => page.locator('[data-cell="' + i + '"]').click();
  const build = async (i, name) => {
    await cell(i);
    await page.locator(".plan").filter({ hasText: name }).click();
  };
  const cap = page.getByRole("combobox", { name: "Local stock cap" });
  await build(274, "Market garden");
  await cell(274);
  await cap.selectOption({ label: "Stop at 20" });
  await skip(48);
  await page.getByText("Stock cap reached", { exact: true }).waitFor();
  await click("Deliver");
  await build(275, "Pharmacy");
  await cell(274);
  await click("Route output");
  await cell(275);
  const funds = await cash();
  await click("Upgrade to express · $35.00");
  assert.equal(await cash(), funds - 3500);
  const verify = async () => {
    await page.getByText("Express line", { exact: true }).waitFor();
    assert.equal(await cap.inputValue(), "20");
    assert.ok(await cap.isDisabled());
    await page.getByText("Routed output bypasses the local cap.").waitFor();
    await check();
  };
  await verify();
  await page.locator(".city-news [role=status] > div").waitFor({ state: "hidden" });
  await photo("logistics");
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  await page.reload();
  await cell(274);
  await verify();
  await page.setViewportSize(phone);
  await verify();
  await click("Disconnect");
  assert.ok(await cap.isEnabled());
  assert.equal(await cap.inputValue(), "20");
  await tab("Goods");
  await tab("Trade desk");
  await page.locator('.desk-order[data-order="1"]').waitFor();
  await check();
  console.log(
    "Verified six scenario choices, winter snow, City Hall, Freeport exchange and account sidebars, four trading presets, stock cap and express line across reload at 1440px and 390px. No page errors or horizontal overflow.",
  );
} catch (error) {
  console.error(errors, (await page.locator("body").innerText()).slice(0, 3500));
  await page.screenshot({ path: output + "/failure.png" });
  throw error;
} finally {
  await browser.close();
  await server.close();
}
