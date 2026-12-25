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
  const { click, tab, milestone, repeat, cash } = controls(page);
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
  const shifts = (job, count) => repeat(page.locator(`[data-job="${job}"] .job-actions button`).last(), count);
  try {
    await page.goto("http://127.0.0.1:4360/game");
    await click(home["home.start"]);
    const choices = page.locator("[data-trade]");
    assert.equal(await choices.count(), 2);
    assert.equal(await page.locator("nav [role=radio]").count(), 0);
    await page.screenshot({ path: output + "/" + lang + "-choice.png" });
    const fits = async (target, action) => {
      const area = await page.locator(".workspace").boundingBox();
      const btn = await target.boundingBox();
      const bottom = Math.round(area.y + area.height - btn.y - btn.height);
      const width = page.viewportSize().width;
      console.log(lang, width, action, { height: btn.height, bottom });
      assert.ok(btn.height >= 44 && btn.y >= area.y && bottom >= 0, lang + " " + width + " " + action);
      assert.ok(await page.locator(".workspace").evaluate((el) => el.scrollWidth <= el.clientWidth));
    };
    await fits(choices.last(), "choice");
    await page.locator('[data-trade="Handwork"]').tap();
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
      await fits(papers, "first shift");
      assert.ok(await page.locator(".settling-clock").evaluate((el) => el.scrollWidth <= el.clientWidth));
    }
    await page.screenshot({ path: output + "/" + lang + "-first-shift.png", animations: "disabled" });
    const box = await papers.boundingBox();
    for (let i = 0; i < 6; i++) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    const { max, value } = await milestone("Handwork");
    assert.deepEqual({ value, max }, { value: 6, max: 120 });
    assert.ok((await page.locator(".shift-progress strong").innerText()).includes(`6/${max}`));
    assert.equal(await page.locator("[data-job]").count(), 1);
    assert.equal(await page.locator("[data-job=papers] [aria-pressed]").count(), 0);
    await tab(city["tabs.life"]);
    assert.ok(await page.getByRole("button", { name: ops["ops.action.Food"], exact: true }).isEnabled());
    await tab(city["tabs.skills"]);
    await page.locator(".catalogue-controls select").first().selectOption("Crafting");
    await page.locator('[data-node="Crafting"] .skill-details').click();
    const craft = page.locator('[data-node="Crafting"] .license-actions button');
    assert.ok(await craft.first().isDisabled());
    const kit = page.locator('article[data-node="Crafting"] .apprentice');
    assert.ok(await kit.isDisabled());
    await craft.last().tap();
    await inspect("queue", ".training-agenda");
    await tab(work["tabs.work"]);
    await page.locator(".practice-strip").tap();
    assert.equal(await page.locator(".catalogue-controls select").first().inputValue(), "Crafting");
    assert.equal(await craft.last().getAttribute("aria-pressed"), "true");
    assert.equal(await page.locator('[data-node="Crafting"] .skill-details').getAttribute("aria-expanded"), "true");
    await tab(work["tabs.work"]);
    await shifts("papers", 180 - value);
    assert.deepEqual(await milestone("SeedKits"), { value: 160, max: 160 });
    const money = await cash();
    assert.ok(money >= 16000, "queued skills cannot purchase the seed kit automatically");
    await page.locator(".practice-strip").tap();
    assert.ok(await kit.isEnabled());
    await kit.tap();
    assert.equal(await cash(), money - 16000);
    assert.equal(await page.locator(".training-agenda").count(), 0);
    await tab((await dictionary(lang, "fabrication"))["tabs.crafting"]);
    await page.locator(".hand-item .cash-sale").waitFor();
    assert.deepEqual(await milestone("Crafts"), { value: 0, max: 40 });

    await click(home["home.menu"]);
    await click(home["home.new"]);
    await page.locator(".mode-pick").first().click();
    await click(home["home.open"]);
    await page.getByRole("dialog").getByRole("button").last().click();
    await page.locator('[data-trade="Crafting"]').tap();
    await click(common["header.pause"]);
    await page.setViewportSize({ width: 320, height: 568 });
    await page.screenshot({ path: output + "/" + lang + "-first-craft.png" });
    const harvest = page.locator(".make-batch button");
    await fits(harvest, "first craft");
    await fits(page.locator(".cash-sale"), "first sale");
    for (let i = 0; i < 6; i++) await harvest.tap();
    assert.deepEqual(await milestone("Crafts"), { value: 6, max: 40 });
    assert.ok((await page.locator(".shift-progress strong").innerText()).includes("6/40"));
    await page.locator(".cash-sale").tap();
    assert.equal((await milestone("Crafts")).value, 6);
    await inspect("craft", ".hand-item");
    await tab(city["tabs.life"]);
    await page.getByRole("button", { name: ops["ops.action.Food"], exact: true }).tap();

    // Open City grants the complete tree and allows exercising the late career controls.
    await click(home["home.menu"]);
    await click(home["home.new"]);
    await page.locator(".mode-pick").last().click();
    await click(home["home.open"]);
    await page.getByRole("dialog").getByRole("button").last().click();
    await click(common["header.pause"]);
    await tab(work["tabs.work"]);
    await inspect("office", ".job-board");
    await shifts("library", 30);
    await page.locator("#career-sender").filter({ hasText: work["mail.from.Handwork"] }).waitFor();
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
  } catch (error) {
    console.error(errors, (await page.locator("body").innerText()).slice(0, 2000));
    throw error;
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
