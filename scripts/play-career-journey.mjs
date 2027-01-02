import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { controls } from "./career-controls.mjs";
import { openCity } from "./start-city.mjs";

const url = process.argv[2] ?? "http://127.0.0.1:4182/game";
const output = "test-results/capital-city/career-journey";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  locale: "en-US",
  reducedMotion: "reduce",
});
page.setDefaultTimeout(60_000);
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
  await openCity(page);
  await tab("Career");
  assert.deepEqual(await page.locator(".course-picker [role=radio]").allTextContents(), ["Skills", "Tree", "Institute"]);
  await page.locator(".course-picker").getByText("102 of 102 learned").waitFor();
  await tab("Work");
  await focus.getByText("0 / 30").waitFor();
  await shifts("library", 30);
  await choose.selectOption("PersonalDevelopment");
  await focus.getByText("0 / 16").waitFor();

  // Both letters are waiting. Open the selected one, then switch to the other.
  await skip(96);
  await focus.getByRole("button", { name: "Read and reply" }).click();
  await letter.getByText("Ruby’s Diner", { exact: true }).waitFor();
  assert.ok(await letter.evaluate((el) => el === document.activeElement));
  await page.getByRole("combobox", { name: "Waiting invitations" }).selectOption("Handwork");
  await letter.getByText("Local 27", { exact: true }).waitFor();
  await click("Become a partner");
  await focus.getByText(/Partner · Local 27/).waitFor();
  await shot("desktop");

  await page.setViewportSize({ width: 390, height: 844 });
  await click("Self-care · Letter waiting");
  const before = await cash();
  await click("Take $35.00");
  assert.equal(await cash(), before + 3500);
  await focus.getByText("Check cashed · $35.00", { exact: true }).waitFor();
  await click("Career focus");
  assert.ok(await focus.evaluate((el) => el === document.activeElement));
  await choose.selectOption("Handwork");
  assert.equal(await page.locator(".career-goal").count(), 1);
  for (const name of [".work-record", ".workplace"]) {
    assert.ok(
      await page.locator(name).evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      name + " overflows on mobile",
    );
  }
  await shot("mobile");

  // Finish the honor using the same paid shift button as a manual click.
  await shifts("papers", 170);
  await click("Collect honor");
  await page.locator('[data-honor="Handwork"]').getByText("Mastered", { exact: true }).waitFor();
  await choose.selectOption("Science");
  await focus.getByRole("button", { name: "Open Institute" }).click();
  await page.locator(".academy").waitFor();
  assert.deepEqual(errors, []);
  console.log("Career focus, two invitations, partnership, check, honor and Institute passed");
} catch (error) {
  console.error((await page.locator("body").innerText()).slice(0, 3200), errors);
  await page.screenshot({ path: output + "/failure.png" });
  throw error;
} finally {
  await browser.close();
}
