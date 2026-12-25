import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { controls } from "./career-controls.mjs";

const output = "test-results/capital-city/retry";
await mkdir(output, { recursive: true });
const server = await preview({
  configFile: false,
  build: { outDir: process.argv[2] ?? "dist" },
  preview: { host: "127.0.0.1", port: 4334, strictPort: true },
});
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  locale: "en-US",
  reducedMotion: "reduce",
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const { button, click, tab, skip } = controls(page);
const card = page.locator(".challenge-progress");
const choose = (scenario) => page.locator(".mode-pick").filter({ hasText: scenario }).click();
const photo = async (label) => {
  await card.scrollIntoViewIfNeeded();
  await page.screenshot({ path: output + "/" + label + ".png", animations: "disabled" });
};
const retry = async () => {
  await click("Retry same seed");
  await click("Confirm");
  await click("Pause");
  await card.getByText(/^Cycle 0 \//).waitFor();
};
const record = () => card.locator(".challenge-actions").getByText("Best finish · cycle 40").waitFor();

try {
  await page.goto("http://127.0.0.1:4334/game");
  await click("Choose a scenario");
  await page.locator('.founder-fields input[inputmode="numeric"]').fill("17");
  await choose("People's Charter");
  await click("Found this city");
  await click("Pause");
  for (let term = 1; term <= 2; term++) {
    await click("Stand with Workers");
    if (term === 2) await page.getByLabel("Public works jobs").selectOption("3");
    await click("Pass Minimum wage · Raise");
    await skip(18);
    await click("Pass Sales tax · Raise");
    await skip(18);
    await click("Hold a town meeting");
    await skip(18);
    await click("Count the votes");
    await page.getByRole("heading", { name: /Elected with/ }).waitFor();
  }
  await skip(120);
  await skip(12);
  await record();
  assert.match(await card.innerText(), /Won on cycle 40 · \$1,800.00 gross/);
  await photo("charter");
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  await tab("City Hall");
  await click("Retry same seed");
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await record();
  await retry();
  assert.match(await card.innerText(), /Elections 0 \/ 2/);
  await record();
  await click("Settings");
  await page.locator("aside").getByText("17", { exact: true }).waitFor();
  await page.reload();
  await record();
  assert.match(await card.innerText(), /Elections 0 \/ 2/);
  await click("Settings");
  await click("Load");
  await click("Confirm");
  await tab("City Hall");
  await card.getByText(/Won on cycle 40/).waitFor();

  await click("Main menu");
  await click("New city");
  await choose("People's Charter");
  assert.match(await page.locator(".scenario-best").innerText(), /Best finish · cycle 40/);
  await choose("Rail Rush");
  const dailySeed = await page.locator('.founder-fields input[inputmode="numeric"]').inputValue();
  await click("Found this city");
  await click("Confirm");
  await click("Pause");
  for (let i = 0; i < 4; i++) await skip(120);
  await click("Resume");
  await skip(120);
  await button("Resume").waitFor();
  assert.match(await card.innerText(), /Cycle 96 \/ 96/);
  assert.match(await card.innerText(), /Final cycle/);
  assert.equal(await button("Retry same seed").count(), 0);
  await photo("last-cycle");
  await skip(6);
  assert.match(await card.innerText(), /Deadline passed/);
  await page.locator(".city-news [role=status] > div").waitFor({ state: "hidden" });
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await click("Show challenge progress");
    assert.equal(await page.evaluate(() => document.activeElement.id), "challenge-heading");
    assert.ok(await page.locator(".topbar").evaluate((bar) => bar.scrollWidth <= bar.clientWidth));
  }
  await photo("missed-phone");
  await retry();
  assert.equal(await card.locator(".challenge-actions span").count(), 0);
  await click("Settings");
  await page.locator("aside").getByText(dailySeed, { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Verified a cycle 40 Charter win, retry cancellation, local record, checkpoint, final cycle stop and daily retry.",
  );
} catch (error) {
  console.error(errors, (await page.locator("body").innerText()).slice(0, 3200));
  await page.screenshot({ path: output + "/failure.png" });
  throw error;
} finally {
  await browser.close();
  await server.close();
}
