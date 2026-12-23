import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { beginWork } from "./start-city.mjs";
import { controls } from "./career-controls.mjs";

const url = process.argv[2] ?? "http://127.0.0.1:4182/game";
const output = "test-results/capital-city/institute";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  locale: "en-US",
  reducedMotion: "reduce",
});
page.setDefaultTimeout(45000);
page.setDefaultNavigationTimeout(120000);
const errors = [];
page.on("pageerror", (err) => {
  errors.push(err.message);
  console.error(err.message);
});
const { button, tab, click, shifts, skip } = controls(page);
const open = async () => {
  await tab("Career");
  await tab("Institute");
};
const shot = async (selector, file) => {
  await page.locator(selector).evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.screenshot({ path: output + "/" + file + ".png" });
};
const checked = async (id) => assert.equal(await page.locator('[data-tech="' + id + '"].known').count(), 1);
try {
  await page.goto(url);
  await button("Start working").waitFor({ timeout: 120000 });
  await beginWork(page);
  await click("Pause");
  await click("Learn Science · $5.00");
  await page.locator(".academy").waitFor();
  assert.equal(await page.locator(".syllabus article").count(), 3);
  await shifts("library", 7);
  await open();
  await shot(".academy", "orientation");
  await click("Study · 36 pts");
  await shifts("library", 15);
  await open();
  await click("Study · 80 pts");
  await button("Publish · 40 pts").first().click();
  await tab("Work");
  await click("Become a partner");
  await shifts("library", 4);
  await tab("Career");
  await click("1 ready to specialize");
  await shot(".practice", "specialties");
  await click("Take Editor · 60 pts");
  assert.equal(await button("Take Archivist · 60 pts").count(), 0);
  await shifts("library", 1);
  await open();
  await button("Publish · 20 pts").first().click();
  assert.equal(await page.getByText("In print", { exact: true }).count(), 2);
  console.log("The editor published a second book for 20 study points.");
  await page.getByRole("button", { name: /^Show future subjects/ }).click();
  assert.equal(await page.locator(".syllabus article").count(), 27);
  await click("Preview Industrial robotics");
  await shot('[data-tech="robotics"]', "advanced");
  await click("Plan · 1228 pts");
  await page
    .getByText(/Machine tools → Rail signals → Assembly lines → Automatic controls → Industrial robotics/)
    .first()
    .waitFor();
  await tab("Work");
  await page.locator('[data-job="library"]').getByRole("button", { name: "Clock in" }).click();
  await skip(120);
  await open();
  await checked("switchyard");
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  await page.reload();
  await open();
  await page.locator(".curriculum").waitFor();
  await checked("switchyard");
  await shot(".academy", "program");
  console.log("Study plan persisted across a checkpoint and reload.");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot(".curriculum", "phone");
  assert.ok(await page.locator(".academy").evaluate((el) => el.scrollWidth <= el.clientWidth));
  await tab("After hours");
  for (let i = 0; i < 3; i++) await skip(120);
  await open();
  await checked("robotics");
  assert.equal(await page.locator(".curriculum").count(), 0);
  await tab("Training");
  await page.getByRole("heading", { name: "Editor", exact: true }).waitFor();
  await shot(".practice", "editor-phone");
  assert.ok(await page.locator(".practice").evaluate((el) => el.scrollWidth <= el.clientWidth));
  assert.deepEqual(errors, []);
  console.log("Studied five tiers off-tab on mobile and reviewed the saved specialty.");
} catch (err) {
  console.error(err, errors, (await page.locator("body").innerText()).slice(0, 2000));
  await page.screenshot({ path: output + "/failure.png" });
  throw err;
} finally {
  await browser.close();
}
