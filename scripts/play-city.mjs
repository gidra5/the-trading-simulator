import { startCity } from "./start-city.mjs";
import { chromium } from "playwright";
import { mkdir, readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const output = "test-results/capital-city";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (error) => errors.push(String(error)));
page.on("dialog", (dialog) => dialog.accept());
page.setDefaultTimeout(45000);
const button = (name) => page.getByRole("button", { name, exact: true });
const tab = (name) => page.getByRole("radio", { name, exact: true }).click();
const click = (name) => button(name).click();
const screenshot = (name) => page.screenshot({ path: output + "/" + name + ".png" });
const plan = (name) => page.locator(".plan").filter({ hasText: name }).click();
const importGame = async (data) => {
  const chooser = page.waitForEvent("filechooser");
  await click("Import");
  await (
    await chooser
  ).setFiles({ name: "test.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data)) });
  await click("Confirm");
  await page.getByText("Save imported.").waitFor();
};
try {
  await page.goto(process.argv[2] ?? "http://127.0.0.1:4182/game");
  await startCity(page);
  await button("Lot 275 · Vacant lot").waitFor();
  await screenshot("opening");
  await plan("Market garden");
  await click("Lot 275 · Vacant lot");
  await click("Simulation speed");
  await click("8x");
  await click("Deliver");
  await plan("Sawmill");
  await click("Lot 276 · Vacant lot");
  await click("Pause");
  await click("Lot 276 · Sawmill");
  await click("Move");
  await click("Lot 299 · Vacant lot");
  await button("Lot 299 · Sawmill").waitFor();
  await click("Stop");
  await click("Start");
  await click("Close");
  await tab("Career");
  await click("Learn Handwork · $2.00");
  await tab("Goods");
  await screenshot("goods");
  await tab("City");
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  const file = page.waitForEvent("download");
  await click("Export");
  const save = JSON.parse(await readFile(await (await file).path(), "utf8"));
  assert.equal(save.district.deliveries, 1);
  assert.equal(save.district.plots[298].kind, "mill");
  await page.reload();
  await button("Lot 299 · Sawmill").waitFor();
  await click("Settings");
  await click("Reset");
  await click("Confirm");
  await click("Start working");
  await click("Settings");
  await click("Load");
  await click("Confirm");
  await page.getByText("Save imported.").waitFor();
  await tab("City");
  await button("Lot 275 · Market garden").waitFor();
  await screenshot("district");
  assert.equal(
    await page
      .locator(".city-map .construction")
      .first()
      .evaluate((element) => getComputedStyle(element).opacity),
    "1",
  );
  // Exercise late-game views through the real import boundary without special runtime hooks.
  save.actor.inventory.circulation.balances.bank -= 8000 - save.actor.inventory.resources.Money;
  Object.assign(save.actor.inventory.resources, {
    Money: 8000,
    Food: 48,
    Medicine: 40,
    Commodities: 45,
    Tools: 40,
    Engines: 25,
  });
  Object.assign(save.district, { deliveries: 12, stage: 2 });
  await click("Settings");
  await importGame(save);
  await tab("City");
  await page.locator(".specialty").filter({ hasText: "Stockbroker" }).click();
  await tab("Company");
  await page.getByLabel("Company name").fill("Beacon Industries");
  await click("Register for free");
  await click("Post deposit · $180.00");
  await click("Send available supplies");
  await page.getByText("Completed 1", { exact: false }).first().waitFor();
  await screenshot("company");
  await tab("City");
  await plan("Freight depot");
  await click("Lot 252 · Vacant lot");
  await tab("Goods");
  await button("Auto-export").first().click();
  await click("Apply");
  await click("Stop");
  await tab("Exchange");
  await click("Deposit");
  await click("Resume");
  await click("Place Order");
  await page.getByText(/Bought /).waitFor();
  await screenshot("exchange");
  await tab("Sell");
  await click("Place Order");
  await page.getByText(/Sold /).waitFor();
  await click("Pause");
  await click("Account profile");
  await screenshot("account");
  await tab("After hours");
  await click("Sleep · 60s");
  await page.getByRole("dialog").first().waitFor({ state: "hidden" });
  await tab("City");
  await click("City wire");
  await page.locator(".wire-log").waitFor();
  await click("Landmarks");
  await click("Build · $1,400.00");
  await page.getByRole("dialog").getByText("Exchange Tower is open").waitFor();
  await screenshot("tower");
  await click("Keep playing");
  await page.getByText("World’s Fair · 1", { exact: true }).waitFor();
  await tab("Goods");
  await button("Auto-export").first().click();
  await click("Apply");
  await tab("City");
  await click("Landmarks");
  await click("Open the fair · 24 cycles");
  await page.getByText("0 / 180", { exact: true }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await click("Freight");
  await page.locator(".fair-link").click();
  await page.getByText("0 / 180", { exact: true }).waitFor();
  await screenshot("phone");
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await click("Found a new city · $50.00 grant");
  await page.getByText("Family apprenticeship").waitFor();
  await click("Pass on the business");
  await tab("Work");
  await page.locator("[data-honor=Entrepreneur]").waitFor();
  await page.locator(".money").filter({ hasText: "$50.00" }).waitFor();
  assert.deepEqual(errors, []);
  console.log("Capital City browser playthrough passed");
} catch (error) {
  console.error(errors, await page.locator("body").innerText());
  await screenshot("failure");
  throw error;
} finally {
  await browser.close();
}
