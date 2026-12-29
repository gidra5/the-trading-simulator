import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { controls } from "./career-controls.mjs";

const output = "test-results/capital-city/home-tenders";
await mkdir(output, { recursive: true });
const server = await preview({
  configFile: false,
  build: { outDir: process.argv[2] ?? "dist" },
  preview: { host: "127.0.0.1", port: 4311, strictPort: true },
});
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 1000 },
  locale: "en-US",
  reducedMotion: "reduce",
});
page.setDefaultTimeout(60000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (e) => {
  if (e.type() === "error") errors.push(e.text());
});
const { click, tab, shifts, skip, cash } = controls(page);
const desktop = { width: 1440, height: 1000 };
const mobile = { width: 390, height: 844 };
const check = async (panel, viewport) => {
  await page.setViewportSize(viewport);
  await panel.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.evaluate(() => document.fonts.ready);
  const overflow = await panel.evaluate((el) =>
    [
      document.documentElement,
      ...document.querySelectorAll(".workspace, .workspace > main"),
      el,
      ...el.querySelectorAll("*"),
    ]
      .filter((node) => node.clientWidth && node.scrollWidth > node.clientWidth && node.getClientRects().length)
      .map((node) => [node.className, node.scrollWidth, node.clientWidth]),
  );
  assert.deepEqual(overflow, [], JSON.stringify(overflow));
  assert.deepEqual(errors, []);
};
const photo = async (name) => page.screenshot({ path: output + "/" + name + ".png", animations: "disabled" });
const inspect = async (selector, name) => {
  const panel = page.locator(selector);
  await check(panel, mobile);
  if (name === "tender") await photo("phone");
  await check(panel, desktop);
  await photo(name);
  console.log(name, "passed at 390px and 1440px");
};
const home = async () => {
  await tab("After hours");
  await page.locator(".household > button[aria-expanded=false]").click();
  await page.locator(".household-details").waitFor();
};
try {
  await page.goto("http://127.0.0.1:4311/game");
  await click("Choose a scenario");
  await page.locator(".mode-pick").last().click();
  await page.getByLabel("City seed").fill("3");
  await click("Found this city");
  await click("Pause");
  await page.locator("button.specialty").filter({ hasText: "Manufacturer" }).click();
  await click("Settings");
  const download = page.waitForEvent("download");
  await click("Export");
  // Start with a current save, at the household and freight milestones.
  const save = JSON.parse(await readFile(await (await download).path(), "utf8"));
  const { actor, district } = save;
  actor.progression.metrics.Handwork = 30;
  actor.account.orderUpgrades = 72;
  district.work.shifts.papers = 30;
  district.deliveries = 5;
  Object.assign(actor.inventory.resources, { Commodities: 16, Tools: 4, Engines: 1, Food: 0 });
  district.finance.holdings.riverside = 6;
  district.finance.shareCost.riverside = 900;
  district.finance.directives.riverside = "supply";
  district.academy.tech = ["textiles", "coldStorage", "machining", "trucking", "apprentices"];
  Object.assign(district.company, { name: "Union Works", benefits: ["healthPlan"], profitShare: 5 });
  const chooser = page.waitForEvent("filechooser");
  await click("Import");
  await (
    await chooser
  ).setFiles({ name: "Founder.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(save)) });
  await click("Confirm");
  await page.getByText("Save imported.").waitFor();
  await home();
  assert.equal(await page.locator(".home-list > div").count(), 4);
  await check(page.locator(".household"), mobile);
  await check(page.locator(".household"), desktop);
  const before = await cash();
  await click("Build · 16 timber + 4 tools + 1 engine + $60");
  assert.equal(await cash(), before - 6000);
  assert.match(await page.locator(".household").innerText(), /32 \/ 32/);
  await tab("Career");
  await click("Active build & bonuses");
  const ledger = page.locator(".build-groups");
  await ledger.waitFor();
  const value = (label) => ledger.locator("dl > div").filter({ hasText: label }).locator("dd").innerText();
  assert.equal(await value("Home & gear"), "Townhouse · Work coat");
  await shifts("papers", 24);
  await tab("After hours");
  assert.equal(await page.locator(".household > button").getAttribute("aria-expanded"), "true");
  const projects = page.locator(".home-projects button");
  await projects.first().waitFor();
  assert.deepEqual(await projects.allTextContents(), [
    "Dig a well",
    "Plant a garden",
    "Home Library",
    "Sunroom",
    "Home Workbench",
  ]);
  await inspect(".household", "household");
  await click("Home Workbench");
  await skip(108);
  await tab("Neighbors");
  const tender = page.locator(".supply-tender");
  await tender.waitFor();
  assert.match(await tender.innerText(), /Food · 0 \/ 9/);
  // Habits earned five extra Food during the 18 cycles. Sell them to
  // Riverside without consuming the cash promised for the tender.
  await page.locator(".neighbor-picker button").first().click();
  const exchange = page.locator(".neighbor-exchange");
  assert.equal(await exchange.locator(".button-primary").count(), 0);
  await exchange.getByRole("button", { name: /^Supply 5 ·/ }).click();
  await click("Deliver stock");
  assert.match(await tender.innerText(), /Food · 6 \/ 9/);
  assert.ok(await tender.getByRole("button").isDisabled());
  await shifts("papers", 12);
  await tab("Neighbors");
  await inspect(".supply-tender", "tender");
  await click("Pass this time");
  await tab("City");
  await click("City wire");
  const note = page.locator(".neighbor-note");
  await note.waitFor();
  assert.match(await note.innerText(), /Supply tender/);
  await note.click();
  await tender.waitFor();
  const balance = await cash();
  await click("Deliver stock");
  await tender.waitFor({ state: "detached" });
  // $37 base and $9 bonus, less the company's 5% profit share.
  const receipts = page.locator(".action-receipt");
  assert.deepEqual(await receipts.last().locator(".delta").allTextContents(), ["+$43.70", "−3 Food", "+1 Trust"]);
  assert.equal(await cash(), balance + 4370);
  assert.match(await page.locator(".neighbor-reply").innerText(), /paid \$46.00/);
  await tab("City");
  assert.equal(await receipts.count(), 0);
  await click("City wire");
  assert.equal(await note.count(), 0);
  await click("Freight");
  await home();
  await click("Mend clothes · $2");
  await click("Buy 8 water · $1");
  assert.deepEqual(await receipts.last().locator(".delta").allTextContents(), ["−$1.00", "+8 Water"]);
  await tab("Work");
  const wage = (await page.locator('[data-job="papers"] .job-actions b').innerText()).slice(1);
  assert.equal(wage, "$3.95");
  await tab("Career");
  await click("Active build & bonuses");
  await ledger.waitFor();
  assert.equal(await ledger.locator("section").count(), 4);
  assert.equal(await value("Brokerage order capacity"), "∞");
  assert.ok((await value("Handwork")).includes(wage));
  const summary = await ledger.innerText();
  for (const value of [
    "Manufacturer",
    "Townhouse",
    "Home Workbench",
    "5 / 27",
    "Health plan",
    "5%",
    "Riverside · Supply",
  ])
    assert.ok(summary.includes(value), summary);
  await inspect(".build-ledger", "build-ledger");
  assert.deepEqual(errors, []);
  console.log(
    "Townhouse, five improvements, supply tender payout and active build verified. No console errors, page errors or horizontal overflow.",
  );
} catch (error) {
  console.error(errors, (await page.locator("body").innerText()).slice(0, 3300));
  await photo("failure");
  throw error;
} finally {
  await browser.close();
  await server.close();
}
