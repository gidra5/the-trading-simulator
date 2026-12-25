import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { controls } from "./career-controls.mjs";

const output = "test-results/capital-city/localized-career";
await mkdir(output, { recursive: true });
const server = await preview({
  configFile: false,
  build: { outDir: process.argv[2] ?? "dist" },
  preview: { host: "127.0.0.1", port: 4360, strictPort: true },
});
const browser = await chromium.launch();
const errors = [];
const dictionary = async (lang, file) => (await import(`../src/i18n/game/${lang}/${file}.ts`)).default;

async function check(locale, other) {
  const lang = locale.slice(0, 2);
  const [home, common, city, work, ops, mastery] = await Promise.all(
    ["campaign", "common", "city", "work", "operations", "mastery"].map((file) => dictionary(lang, file)),
  );
  const page = await browser.newPage({
    locale,
    viewport: { width: 320, height: 568 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  page.on("pageerror", (e) => errors.push(e.message));
  const { click, tab } = controls(page);
  const inspect = async (name, selector) => {
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await page
        .locator(selector)
        .first()
        .evaluate((el) => el.scrollIntoView({ block: "start" }));
      const id = lang + "-" + name + "-" + width;
      await page.screenshot({ path: output + "/" + id + ".png", animations: "disabled" });
      const issues = await page.locator(".workspace").evaluate((root) => {
        const bad = [];
        for (const node of root.querySelectorAll(
          ".workplace, .workplace *, .work-record, .work-record *, .career, .career *",
        )) {
          // The decorative banner bleeds past its frame and the graph scrolls horizontally.
          if (
            !(node instanceof HTMLElement) ||
            !node.clientWidth ||
            node.closest("[aria-hidden=true]") ||
            node.matches(".city-banner")
          )
            continue;
          if (node.scrollWidth > node.clientWidth + 1 && !["auto", "scroll"].includes(getComputedStyle(node).overflowX))
            bad.push([node.className, node.clientWidth, node.scrollWidth, node.innerText.slice(0, 45)]);
        }
        return bad;
      });
      if (issues.length) errors.push({ id, issues });
    }
  };
  const shifts = (job, count) =>
    page
      .locator(`[data-job="${job}"] button`)
      .last()
      .evaluate((button, n) => {
        for (let i = 0; i < n; i++) button.click();
      }, count);
  const learn = (path) => page.locator(`[data-license="${path}"] button`).first().click();
  try {
    await page.goto("http://127.0.0.1:4360/game");
    await click(home["home.start"]);
    await click(common["header.pause"]);
    const papers = page.locator("[data-job=papers] .job-actions button").last();
    for (const [width, height] of [
      [375, 667],
      [740, 360],
      [568, 320],
      [844, 390],
      [320, 568],
    ]) {
      await page.setViewportSize({ width, height });
      const area = await page.locator(".workspace").boundingBox();
      const btn = await papers.boundingBox();
      assert.ok(
        btn.height >= 44 && btn.y >= area.y && btn.y + btn.height <= area.y + area.height,
        lang + " " + width + " first shift",
      );
    }
    await page.screenshot({ path: output + "/" + lang + "-first-shift.png", animations: "disabled" });
    const box = await papers.boundingBox();
    // Clocking in unlocks after shift three. Repeated taps must still earn the next wage.
    for (let i = 0; i < 4; i++) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    assert.equal(await page.locator(".shift-progress progress").getAttribute("value"), "4");
    assert.equal(await page.locator("[data-job=papers] [aria-pressed]").getAttribute("aria-pressed"), "false");
    await shifts("papers", 6);
    const clock = page.locator("[data-job=papers] button").first();
    await clock.click();
    await inspect("office", ".job-board");
    await clock.click();
    await tab(city["tabs.skills"]);
    await inspect("licenses", ".license-list");
    await page.locator(".build-ledger > button").click();
    await inspect("ledger", ".build-ledger");
    await learn("Handwork");
    await shifts("library", 22);
    await inspect("letter", "#career-letter");
    await click(work["mail.partner"]);
    await inspect("focus", "#career-focus");
    await click(work["work.specialize"].replace("{{ cost }}", "60"));
    await inspect("training", ".practice-board");
    await page.locator(".practice-option button").first().click();
    await tab(ops["ops.track.careerGraph"]);
    await inspect("graph", ".progression-graph");
    await tab(work["tabs.work"]);
    const focus = page.locator("#career-focus");
    await focus.getByText(mastery["mastery.specialist.Handwork"], { exact: true }).waitFor();

    // Change the language while Work stays mounted behind the menu.
    await click(home["home.menu"]);
    await page.locator(".game-title .language-picker select").selectOption(other);
    const resume = (await dictionary(other, "campaign"))["home.resume"];
    await page.locator(".game-title").getByRole("button", { name: resume, exact: true }).click();
    await focus
      .getByText((await dictionary(other, "mastery"))["mastery.specialist.Handwork"], { exact: true })
      .waitFor();
    assert.ok((await focus.innerText()).includes((await dictionary(other, "work"))["mail.from.Handwork"]));
  } finally {
    await page.close();
  }
}

try {
  await check("uk-UA", "ru");
  await check("ru-RU", "uk");
  assert.deepEqual(errors, []);
  console.log("Ukrainian and Russian Work and Career passed at 390px and 320px, including live language changes.");
} finally {
  await browser.close();
  await server.close();
}
