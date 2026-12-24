import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { controls } from "./career-controls.mjs";

const output = "test-results/capital-city/governance";
await mkdir(output, { recursive: true });
const server = await preview({
  configFile: false,
  build: { outDir: process.argv[2] ?? "dist" },
  preview: { host: "127.0.0.1", port: 4305, strictPort: true },
});
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 1080 },
  locale: "en-US",
  reducedMotion: "reduce",
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(30000);
const { button, click, tab, skip } = controls(page);
const jobs = page.getByRole("combobox", { name: "Public works jobs" });
const strategy = page.getByRole("combobox", { name: "Strategy for Keel & Co. Remedies" });
const rating = page.locator(".ward-credit b");
const transit = page.getByRole("heading", { name: /Public Transit Act · In force/ });
const check = async () => {
  const overflow = await page.evaluate(() =>
    [
      document.documentElement,
      ...document.querySelectorAll(
        ".workspace, .workspace > main, .city-hall, .company-page, .city-finance, .neighbor-directory, .ward-credit, .staff-directory",
      ),
    ]
      .filter((el) => el.scrollWidth > el.clientWidth)
      .map((el) => [el.className, el.scrollWidth, el.clientWidth]),
  );
  assert.deepEqual(overflow, []);
  assert.deepEqual(errors, []);
};
const photo = async (name, focus) => {
  await focus.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await check();
  await page.screenshot({ path: output + "/" + name + ".png", animations: "disabled" });
};
const company = async () => {
  await tab("Company");
  for (const name of ["Health plan", "Training stipend"])
    assert.ok(await page.getByRole("checkbox", { name }).isChecked());
  assert.ok(await page.getByRole("radio", { name: "10%", exact: true }).isChecked());
  await check();
};
const neighbors = async () => {
  await tab("Neighbors");
  await page.locator(".neighbor-picker button").filter({ hasText: "Marisol Vega" }).click();
  await page.getByText("Board seat", { exact: true }).waitFor();
};
try {
  await page.goto("http://127.0.0.1:4305/game");
  await click("Choose a scenario");
  await page.locator(".mode-pick").last().click();
  await page.getByLabel("City seed").fill("64");
  await click("Found this city");
  await click("Pause");
  await tab("Career");
  await click("Learn Government official · $12.00");
  await click("Stand with Workers");
  assert.equal(await rating.innerText(), "AA");
  assert.match(await page.locator(".ward-credit").innerText(), /repay \$33\.00/);
  assert.equal(await jobs.count(), 0);
  for (const action of ["Pass Minimum wage · Raise", "Pass Public clinics · Raise", "Hold a town meeting"]) {
    await click(action);
    await skip(18);
  }
  await click("Count the votes");
  await page.getByRole("heading", { name: /Elected with/ }).waitFor();
  await click("Stand with Workers");
  await jobs.selectOption("3");
  await click("Coalition bills");
  const shield = page.locator(".ward-charters article").filter({ hasText: "Industrial Tariff Shield" });
  assert.equal(await shield.getByRole("button").innerText(), "Enact");
  await page.getByText(/^A letter from/).waitFor({ state: "hidden" });
  await photo("council", page.getByText("Coalition bills", { exact: true }));
  await click("Enact · $14.00");
  await transit.waitFor();
  assert.equal(await button("Coalition bills").count(), 0);
  await click("Currency issuance · Elected officials");
  await click("Print $120.00");
  assert.equal(await rating.innerText(), "A");
  assert.match(await page.locator(".ward-credit").innerText(), /repay \$36\.00/);
  assert.match(await page.locator(".ward-credit").innerText(), /Inflation 3%/);
  await tab("Company");
  await page.getByLabel("Company name").fill("Riverside Works");
  await click("Register for free");
  for (const name of ["Health plan", "Training stipend"]) await page.getByText(name, { exact: true }).click();
  await tab("10%");
  await photo("company", page.getByRole("heading", { name: "Employee benefits" }));
  await tab("Career");
  await click("Learn Investment · $45.00");
  const buy = page
    .locator(".city-finance .line")
    .filter({ hasText: "Keel & Co. Remedies" })
    .getByRole("button", { name: /^Buy ·/ });
  for (let n = 0; n < 5; n++) await buy.click();
  assert.equal(await strategy.count(), 0);
  await buy.click();
  assert.equal(await strategy.inputValue(), "growth");
  await strategy.selectOption("dividend");
  await photo("board", strategy);
  await neighbors();
  assert.equal(await strategy.inputValue(), "dividend");
  await strategy.selectOption("supply");
  await check();
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  await page.reload();
  await button("Resume").waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await tab("City Hall");
  assert.equal(await rating.innerText(), "A");
  assert.equal(await jobs.inputValue(), "3");
  await transit.waitFor();
  await check();
  await company();
  await tab("Invest");
  assert.equal(await strategy.inputValue(), "supply");
  await check();
  await neighbors();
  assert.equal(await strategy.inputValue(), "supply");
  await photo("phone", strategy);
  console.log(
    "Verified credit, hiring, transit, benefits, profit sharing and board control across reload at 1440px and 390px.",
  );
} catch (error) {
  console.error(errors, (await page.locator("body").innerText()).slice(0, 4000));
  await page.screenshot({ path: output + "/failure.png" });
  throw error;
} finally {
  await browser.close();
  await server.close();
}
