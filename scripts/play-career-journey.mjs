import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { controls } from "./career-controls.mjs";
import { beginWork } from "./start-city.mjs";

const url = process.argv[2] ?? "http://127.0.0.1:4182/game";
const output = "test-results/capital-city/career-journey";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  locale: "en-US",
  reducedMotion: "reduce",
});
page.setDefaultTimeout(10_000);
const errors = [];
page.on("pageerror", (err) => errors.push(err.message));
const { tab, click, cash, shifts, skip } = controls(page);
const focus = page.locator("#career-focus");
const choose = page.getByRole("combobox", { name: "Career focus" });
const letter = page.locator("#career-letter");
const shot = async (name) => {
  await focus.scrollIntoViewIfNeeded();
  await page.screenshot({ path: output + "/" + name + ".png" });
};
try {
  await page.goto(url);
  await beginWork(page);
  await click("Pause");
  await click("Learn Handwork · $2.00");
  await focus.getByText("10 / 30").waitFor();
  await shifts("library", 24);
  await tab("Career");
  await click("Learn Personal development · $5.00");
  assert.equal(await choose.inputValue(), "PersonalDevelopment");
  await focus.getByText("0 / 16").waitFor();

  // Let orientation finish with two offers waiting. Go straight from After hours
  // to the chosen letter, then switch to the other without leaving the desk.
  await skip(120);
  await skip(6);
  await click("Read and reply");
  await letter.getByText("Ruby’s Diner", { exact: true }).waitFor();
  assert.ok(await letter.evaluate((el) => el === document.activeElement));
  await page.getByRole("combobox", { name: "Waiting invitations" }).selectOption("Handwork");
  await letter.getByText("Local 27", { exact: true }).waitFor();
  await click("Become a partner");
  await focus.getByText(/Partner · Local 27/).waitFor();
  await click("Choose a specialty · 60 pts");
  await page.locator('.practice-board[data-career="Handwork"]').waitFor();
  await click("Take Journeyman · 60 pts");
  await tab("Work");
  await focus.getByText("Journeyman", { exact: true }).waitFor();
  await shot("desktop");

  await page.setViewportSize({ width: 390, height: 844 });
  await click("Personal development · Letter waiting");
  const before = await cash();
  await click("Take $35.00");
  assert.equal(await cash(), before + 3500);
  await focus.getByText("Check cashed · $35.00", { exact: true }).waitFor();
  await click("Career focus");
  assert.ok(await focus.evaluate((el) => el === document.activeElement));
  await choose.selectOption("Handwork");
  assert.equal(await page.locator(".career-goal").count(), 2);
  for (const name of [".work-record", ".workplace"]) {
    assert.ok(
      await page.locator(name).evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      name + " overflows on mobile",
    );
  }
  await shot("mobile");

  // Finish the honor using the same paid shift button as a manual click.
  const papers = page.locator('[data-job="papers"]').getByRole("button", { name: /Take a shift/ });
  await papers.evaluate((btn) => {
    for (let i = 0; i < 166; i++) btn.click();
  });
  await click("Collect honor");
  await page.locator('[data-honor="Handwork"]').getByText("Mastered", { exact: true }).waitFor();
  await tab("Career");
  await click("Learn Science · $12.00");
  await tab("Work");
  await click("Open Institute");
  await page.locator(".academy").waitFor();
  assert.deepEqual(errors, []);
  console.log("Career focus, two invitations, partnership, check, specialization, honor and Institute passed");
} catch (error) {
  console.error((await page.locator("body").innerText()).slice(0, 3200), errors);
  await page.screenshot({ path: output + "/failure.png" });
  throw error;
} finally {
  await browser.close();
}
