import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { controls } from "./career-controls.mjs";

const output = "test-results/capital-city/localized-city";
await mkdir(output, { recursive: true });
const server = await preview({
  configFile: false,
  build: { outDir: process.argv[2] ?? "dist" },
  preview: { host: "127.0.0.1", port: 4358, strictPort: true },
});
const browser = await chromium.launch();
const errors = [];
const phone = { width: 390, height: 844 };

async function inspect(page, name, selector) {
  const section = page.locator(selector).first();
  await section.waitFor();
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: phone.height });
    await section.evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.screenshot({ path: output + "/" + name + "-" + width + ".png", animations: "disabled" });
    const overflow = await page.locator(".workspace").evaluate((root) => {
      const failures = [];
      const measure = document.createElement("canvas").getContext("2d");
      for (const node of [root, ...root.querySelectorAll("*")]) {
        if (!(node instanceof HTMLElement) || !node.clientWidth || node.closest('[aria-hidden="true"]')) continue;
        // The illustration intentionally bleeds past the banner. Its text is still checked below.
        if (node.matches(".city-banner")) continue;
        const style = getComputedStyle(node);
        if (node instanceof HTMLSelectElement) {
          measure.font = style.fontWeight + " " + style.fontSize + " " + style.fontFamily;
          const room = node.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
          const text = node.selectedOptions[0].text;
          const width = Math.ceil(measure.measureText(text).width);
          if (width > room + 1) failures.push(["select", room, width, text]);
        }
        // The range and cursor extend into the plot's 8 px margins. Still check the whole figure.
        const margin = node.matches(".price-trace-plot, .price-trace-guide") ? 8 : 1;
        const clipY = style.overflowY === "hidden" && node.scrollHeight > node.clientHeight + 1;
        const clipX =
          node.scrollWidth > node.clientWidth + margin &&
          (node === root || !["auto", "scroll"].includes(style.overflowX));
        if (clipX || clipY)
          failures.push([
            node.className || node.tagName,
            node.clientWidth,
            node.scrollWidth,
            node.innerText.slice(0, 40),
          ]);
      }
      return failures;
    });
    if (overflow.length) {
      errors.push(name + "-" + width);
      console.error(name, width, overflow);
    }
  }
}

async function switchGoods(page, strings) {
  const industry = await strings("industry");
  const operations = await strings("operations");
  const nav = page.locator(".goods-views");
  const workspace = page.locator(".workspace");
  for (const [width, height] of [
    [320, 568],
    [640, 360],
  ]) {
    await page.setViewportSize({ width, height });
    await page.locator(".trade-desk").evaluate((el) => el.scrollIntoView({ block: "end" }));
    // Check reachability before Playwright can scroll the buttons into view.
    const box = await nav.boundingBox();
    const area = await workspace.boundingBox();
    assert.ok(Math.abs(box.y - area.y) <= 1 && box.height < area.height / 3);
    assert.ok(
      await nav.evaluate(
        (el) => el.scrollWidth <= el.clientWidth && [...el.children].every((button) => button.offsetHeight >= 44),
      ),
    );
    await nav.getByRole("radio", { name: industry["hall.view.network"] }).tap();
    await page.locator(".dispatch-office").waitFor();
    assert.equal(await workspace.evaluate((el) => el.scrollTop), 0);
    await nav.getByRole("radio", { name: operations["hall.view.wholesale"] }).tap();
    await page.locator(".commodity-tape").last().tap();
    const prices = await page.locator(".desk-market").boundingBox();
    assert.ok(prices.y >= box.y + box.height && prices.y < area.y + area.height);
    assert.equal(await page.locator(".desk-pair select").last().inputValue(), "Money");
  }
}

async function check(locale, scenario) {
  const lang = locale.slice(0, 2);
  const strings = async (file) => (await import(`../src/i18n/game/${lang}/${file}.ts`)).default;
  const home = await strings("campaign");
  const common = await strings("common");
  const page = await browser.newPage({
    locale,
    viewport: phone,
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(10000);
  page.on("pageerror", (e) => errors.push(e.message));
  const { click, tab } = controls(page);
  try {
    await page.goto("http://127.0.0.1:4358/game");
    await click(home["home.setup"]);
    assert.equal(await page.locator("html").getAttribute("lang"), lang);
    await page.locator('.founder-fields input[inputmode="numeric"]').fill("17");
    await page
      .locator(".mode-pick")
      .filter({ hasText: home["home.mode." + scenario] })
      .click();
    await click(home["home.open"]);
    await click(common["header.pause"]);
    const desk = (name, selector) => inspect(page, lang + "-" + name, selector);
    if (scenario === "builder") {
      const city = await strings("city");
      const workshop = await strings("fabrication");
      const plans = page.locator(".blueprints .plan");
      await plans.first().waitFor();
      assert.equal(await plans.count(), 16);
      await desk("blueprints", ".plan-groups");
      for (const [group, count] of [
        ["production", 7],
        ["civic", 9],
        ["all", 16],
      ]) {
        await page
          .locator(".plan-groups")
          .getByRole("button", { name: city["plan.group." + group] })
          .tap();
        assert.equal(await plans.count(), count);
        assert.equal(await page.locator(".plan-road").count(), group === "production" ? 0 : 1);
      }
      await tab(city["tabs.goods"]);
      const rows = page.locator(".commodity");
      await rows.first().waitFor();
      assert.equal(await rows.locator(".commodity-quotes button").count(), 16);
      assert.equal(await page.locator(".city-side-compact .work").count(), 1);
      assert.equal(await page.locator(".desk-tools,.specialty,.manifest:not(.ready,.urgent)").count(), 0);
      await rows.first().locator("button.purchase").tap();
      await tab(workshop["tabs.crafting"]);
      for (const mineral of ["Stone", "Iron", "Copper"]) {
        const row = page.locator(`[data-good="${mineral}"]`);
        const reserve = await row.locator("small").innerText();
        await row.locator(".make-batch button").first().tap();
        assert.notEqual(await row.locator("small").innerText(), reserve);
      }
      await desk("mining", '[data-good="Copper"]');
      await tab(workshop["craft.view.bench"]);
      await tab(workshop["bench.materials"]);
      await desk("materials", '[data-good="Engines"]');
      await tab(workshop["bench.bakery"]);
      const bread = page.locator(".bench-card").filter({ hasText: workshop["bench.bread"] });
      await bread.getByRole("button", { name: workshop["bench.plan"] }).tap();
      await page.locator('[data-target="bread"] button').last().tap();
      await desk("batch-plan", ".bench-plan");
      for (const item of ["flour", "bread", "bread"]) {
        await click(workshop["bench.next"].replace("{{ name }}", workshop["bench." + item]));
      }
      await tab(city["tabs.goods"]);
      await desk("bakery-sales", '[data-product="bread"]');
      await page.locator('[data-product="bread"] button[data-quantity="1"]').tap();
      assert.equal(await page.locator('[data-product="bread"] button[data-quantity="3"]').count(), 1);
    } else if (scenario === "commons") {
      await desk("ballot", ".ward-tickets");
      await page.locator(".ward-tickets button").first().click();
      await desk("council", ".ward-header");
      const closed = page.locator('.city-hall section > button[aria-expanded="false"]:visible');
      while (await closed.count()) await closed.first().click();
      await desk("budget", ".ward-ledger");
    } else {
      const city = await strings("city");
      const trade = await strings("tradeDesk");
      const residents = await strings("residents");
      await desk("city", ".map-body");
      await page.locator(".blueprints .plan").first().click();
      const lot = page.locator('[data-cell="274"]');
      await lot.click();
      await lot.click();
      await page.locator(".land-reserve").waitFor();
      await desk("workshop", ".construction-bar");
      // A second shop unlocks Logistics and two closes unlock sale histories.
      await page.locator('[data-cell="275"]').tap();
      await page.locator(".blueprints .plan").first().tap();
      await desk("vacancy", ".hiring-hall");
      const notice = await page.locator(".hiring-hall").boundingBox();
      for (const selector of [".map-forecast", ".camera-controls"]) {
        const box = await page.locator(selector).boundingBox();
        assert.ok(box.y + box.height <= notice.y || box.x >= notice.x + notice.width, lang + " " + selector);
      }
      const layers = await strings("metropolis");
      await click(layers["map.layers"]);
      await tab(layers["map.layer.staff"]);
      await page.locator(".map-key > button").waitFor();
      const legend = page.locator(".map-key");
      assert.equal(await legend.evaluate((el) => el.scrollWidth - el.clientWidth), 0);
      const key = await legend.boundingBox();
      const frame = await page.locator(".map-frame").boundingBox();
      assert.ok(key.y + key.height <= frame.y + frame.height);
      await click(layers["map.layers"]);
      await page.locator(".hiring-hall button").first().tap();
      await desk("hire", ".workplace-meta");
      await page.locator(".workplace-meta button").first().tap();
      await page.locator(".hiring-hall").waitFor({ state: "hidden" });
      await click(common["header.speed"]);
      await page.getByLabel(common["header.timeSkip.duration"]).fill("18s");
      await click(common["header.timeSkip.submit"]);
      await page.locator("dialog[aria-modal=true]").waitFor({ state: "hidden" });
      await tab(city["tabs.life"]);
      await desk("life", ".after-hours");
      if (await page.locator(".household").count()) {
        await page.locator(".household > button").click();
        await desk("household", ".household-details");
      }
      await tab((await strings("fabrication"))["tabs.crafting"]);
      await desk("crafting", ".hand-workshop");
      await page.locator('[data-good="Stone"] .make-batch button').last().tap();
      await tab(common["tabs.economy"]);
      const road = page.locator('[data-cell="276"]');
      await road.tap();
      await desk("stone-road", ".layout-options");
      await click(city["plan.paveStone"]);
      await road.tap();
      await page.getByRole("button", { name: city["plan.lift"] }).waitFor();
      await tab(city["tabs.goods"]);
      await desk("goods", ".wholesale");
      await tab(residents["hall.view.people"]);
      await desk("residents", ".residents");
      await tab(residents["people.ledger"]);
      await desk("ledger", ".city-supplies");
      await tab(residents["people.ledgerBook"]);
      await desk("receipts", ".receipts");
      await tab(trade["hall.view.desk"]);
      await tab(trade["desk.mode.rule"]);
      await page.getByRole("combobox", { name: trade["desk.take"] }).selectOption("Tools");
      await desk("orders", ".trade-desk");
      await desk("signal", ".desk-conditions");
      await switchGoods(page, strings);
    }
  } catch (error) {
    await page.screenshot({ path: output + "/failure-" + locale + "-" + scenario + ".png" });
    throw error;
  } finally {
    await page.close();
  }
}

try {
  for (const locale of ["uk-UA", "ru-RU"]) {
    await check(locale, "builder");
    await check(locale, "freeport");
    await check(locale, "commons");
  }
  assert.deepEqual(errors, []);
  console.log("Ukrainian and Russian city screens fit 390px and 320px.");
} finally {
  await browser.close();
  await server.close();
}
