import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { beginWork } from "./start-city.mjs";
import { controls } from "./career-controls.mjs";

const output = "test-results/capital-city/government";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: "en-US" });
page.setDefaultTimeout(30000);
page.setDefaultNavigationTimeout(120000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const { button, click, cash, tab, skip } = controls(page);
const photo = (name) => page.screenshot({ path: output + "/" + name + ".png" });
const act = async (bill) => {
  await click(bill ? "Pass " + bill + " · Raise" : "Hold a town meeting");
  await skip(18);
};
const vote = async (win) => {
  await click("Count the votes");
  await page.getByRole("heading", { name: win ? /Elected with/ : /challenger wins/ }).waitFor();
};
const reload = async () => {
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  await page.reload();
  await tab("City Hall");
  if (await button("Pause").count()) await click("Pause");
};

try {
  await page.goto(process.argv[2] ?? "http://127.0.0.1:4182/game");
  await beginWork(page);
  await click("Pause");
  assert.equal(await page.getByRole("radio", { name: "City Hall", exact: true }).count(), 0);
  await click("Learn Government official · $5.00");
  await button("Stand with Workers").waitFor();
  await photo("tickets");
  assert.equal(await cash(), 50);
  await click("Stand with Workers");
  await page.getByText("Outstanding · −9 at the polls", { exact: true }).waitFor();
  await photo("first-hearing");
  await page.setViewportSize({ width: 390, height: 844 });
  await photo("mobile-hearing");
  const noOverflow = await page.locator(".city-hall").evaluate((hall) => hall.scrollWidth <= hall.clientWidth);
  assert.ok(noOverflow, "City Hall should fit at phone width");
  await page.setViewportSize({ width: 1440, height: 900 });
  for (let i = 0; i < 3; i++) await act(null);
  await vote(false);
  await click("Stand with Workers");
  await click("Pass Minimum wage · Raise");
  await reload();
  await page.getByRole("heading", { name: "Minimum wage passed" }).waitFor();
  await skip(18);
  await act("Public clinics");
  await act(null);
  await vote(true);
  await tab("Work");
  await click("Become a partner");
  await tab("City Hall");
  await click("Stand with Industry");
  await page.getByText("3 / 3", { exact: true }).first().waitFor();
  const wallet = await cash();
  await click("Issue a $30 bond");
  await click("Community grants · $12.00 from the treasury");
  await click("Night classes");
  await page.getByText("12 cycles left", { exact: true }).waitFor();
  assert.equal(await cash(), wallet);
  await act("Immigration");
  await act("Sales tax");
  await act("Foreign exchange");
  await vote(true);
  await click("Stand with Workers");
  await act("Minimum wage");
  await act("Sales tax");
  await act(null);
  await photo("election");
  await vote(true);
  await click("Collect honor");
  await photo("honor");
  await reload();
  await click("Start a new generation · $50.00");
  await page.getByRole("dialog").locator("input").fill("Rose");
  await click("Pass on the business");
  await page.getByText("Rose · 10 shifts").waitFor();
  assert.equal(await cash(), 5000);
  assert.equal(await page.locator(".career-goal").count(), 1);
  await page.locator(".career-goal").getByText("Government official", { exact: true }).waitFor();
  await tab("City Hall");
  await button("Stand with Workers").waitFor();
  assert.equal(await page.locator(".city-map").count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Government passed defeat, recovery, three wins, fiscal and social policy, mid-hearing reload, honor and succession",
  );
} catch (error) {
  console.error(errors, (await page.locator("body").innerText()).slice(0, 3500));
  await photo("failure");
  throw error;
} finally {
  await browser.close();
}
