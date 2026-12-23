import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { beginWork } from "./start-city.mjs";
import { controls } from "./career-controls.mjs";

const output = "test-results/capital-city/treasury";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  locale: "en-US",
  reducedMotion: "reduce",
});
page.setDefaultTimeout(75000);
page.setDefaultNavigationTimeout(180000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const { button, click, cash, tab, skip } = controls(page);
const photo = async (name, selector) => {
  await page.locator(selector).evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.screenshot({ path: output + "/" + name + ".png", animations: "disabled" });
};
const act = async (bill) => {
  await click(bill ? "Pass " + bill + " · Raise" : "Hold a town meeting");
  await skip(18);
};
const treasury = async () =>
  Number((await page.locator(".ward-header .ward-numbers b").nth(1).innerText()).replace(/[$,]/g, ""));
const projected = async () =>
  Number((await page.locator(".ward-header .ward-numbers b").first().innerText()).replace("%", ""));
const issuance = "Currency issuance · Elected officials";
const publicServices = "Public appointments · Health & education";
try {
  await page.goto(process.argv[2] ?? "http://127.0.0.1:5173/game");
  await button("Start working").waitFor({ timeout: 150000 });
  await beginWork(page);
  await click("Pause");
  await click("Learn Government official · $5.00");
  await click("Stand with Workers");
  assert.equal(await button(issuance).count(), 0);
  assert.equal(await button(publicServices).count(), 0);
  await act("Minimum wage");
  await act("Public clinics");
  await act(null);
  await click("Count the votes");
  await page.getByRole("heading", { name: /Elected with/ }).waitFor();
  await click("Stand with Workers");
  const wallet = await cash();
  const prior = await treasury();
  const approval = await projected();
  await click("Who pays and who receives");
  assert.equal(await page.locator(".ward-accounts > div").count(), 4);
  await click(issuance);
  await photo("accounts", ".ward-ledger");
  await click("Print $40.00");
  await page.getByText("Issued so far · $40.00 · Price increase 1%", { exact: true }).waitFor();
  assert.equal(await treasury(), prior + 40);
  assert.equal(await cash(), wallet);
  assert.ok((await projected()) < approval);
  assert.equal(await button("Print $120.00").count(), 0);
  await click(publicServices);
  await click("Fund visits · $10.00");
  await click("Fund classes · $8.00");
  await click("Care for Workers");
  await click("Care for Industry");
  await click("Train Main Street");
  await click("Attend personally · +12 study");
  assert.equal(await page.getByText("Places left · 0 / 2", { exact: true }).count(), 2);
  assert.equal(await treasury(), prior + 22);
  assert.equal(await cash(), wallet);
  await photo("appointments", ".ward-programs");
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  await page.reload();
  await tab("City Hall");
  assert.equal(await treasury(), prior + 22);
  await click(issuance);
  await page.getByText("The council has already authorized an issue this term.", { exact: true }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await click(publicServices);
  await photo("mobile", ".ward-programs");
  assert.equal(await page.getByText("Places left · 0 / 2", { exact: true }).count(), 2);
  assert.ok(await page.locator(".city-hall").evaluate((el) => el.scrollWidth <= el.clientWidth));
  assert.deepEqual(errors, []);
  console.log(
    "Won office, inspected sector receipts, issued $40 once, funded both services, allocated four places and reloaded on mobile.",
  );
} catch (error) {
  console.error(errors, (await page.locator("body").innerText()).slice(0, 3000));
  await page.screenshot({ path: output + "/failure.png" });
  throw error;
} finally {
  await browser.close();
}
