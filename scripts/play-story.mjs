import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { beginWork } from "./start-city.mjs";
import { controls } from "./career-controls.mjs";

const url = process.argv[2] ?? "http://127.0.0.1:4182/game";
const output = "test-results/capital-city/night-line";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  locale: "en-US",
  reducedMotion: "reduce",
});
page.setDefaultTimeout(120000);
page.setDefaultNavigationTimeout(120000);
const errors = [];
page.on("pageerror", (err) => {
  errors.push(err.message);
  console.error(err.message);
});
const { button, click, tab, skip, shifts, cash } = controls(page);
const journal = page.locator(".night-line");
const edition = journal.locator(".night-edition");
const headline = journal.locator(":scope > button");
const open = async () => {
  await tab("Work");
  await headline.waitFor();
  if ((await headline.getAttribute("aria-expanded")) === "false") await headline.click();
  await edition.waitFor();
};
const shot = async (name) => {
  await journal.evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.screenshot({ path: output + "/" + name + ".png" });
};
const contract = (route) => journal.locator('[data-route="' + route + '"] button');
const collect = () => journal.getByRole("button", { name: /^Collect \$/ }).click();

try {
  await page.goto(url);
  await button("Start working").waitFor();
  console.log("The title opened.");
  await beginWork(page);
  await click("Pause");
  await click("Learn Handwork · $2.00");
  await tab("Work");
  await skip(114);
  assert.equal(await journal.count(), 0);
  await skip(6);
  await open();
  await journal.getByText("A light on Platform Six").waitFor();
  await shot("opening");
  console.log("Chapter one.");
  await contract("express").click();
  await tab("Crafting");
  await skip(120);
  await skip(120);
  await open();
  await journal.getByText("Relief service").waitFor();
  const before = await cash();
  await click("Accept $5 and a meal");
  assert.equal(await cash(), before + 500);
  assert.equal(await button("Accept $5 and a meal").count(), 0);
  await contract("local").click();
  await shifts("papers", 4);
  await collect();
  await journal.getByText(/next edition arrives/).waitFor();
  await skip(36);
  await journal.getByText("One carriage left").waitFor();
  await contract("express").click();
  await shifts("papers", 4);
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  await page.reload();
  console.log("Chapter two, reloading.");
  await open();
  await journal.getByText("4 / 16", { exact: true }).last().waitFor();
  await page.locator('[data-job="papers"]').getByRole("button", { name: "Clock in" }).click();
  await tab("After hours");
  await skip(72);
  await open();
  await page.locator('[data-job="papers"]').getByRole("button", { name: "Clock out" }).click();
  await collect();
  await skip(36);
  await journal.getByText("The first midnight train").waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await shot("phone");
  console.log("Chapter three, on mobile.");
  assert.equal(await edition.evaluate((el) => el.scrollWidth <= el.clientWidth), true);
  await contract("local").click();
  await shifts("freight", 12);
  await collect();
  await edition.getByRole("heading", { name: "The midnight market" }).waitFor();
  await shot("ending");
  await click("Settings");
  await page.getByText("The Night Line · The midnight market").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "The Night Line passed a missed contract, a relief grant, mid-contract reload, off-tab shifts, three chapters and a mixed ending on mobile.",
  );
} catch (error) {
  console.error(error, errors, (await page.locator("body").innerText()).slice(0, 2000));
  await page.screenshot({ path: output + "/failure.png" });
  throw error;
} finally {
  await browser.close();
}
