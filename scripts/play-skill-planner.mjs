import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { campaign } from "../src/i18n/game/campaign.ts";
import skills from "../src/i18n/game/skills.ts";
import { controls } from "./career-controls.mjs";

const output = "test-results/capital-city/skill-planner";
await mkdir(output, { recursive: true });
const server = await preview({
  configFile: false,
  build: { outDir: process.argv[2] ?? "dist" },
  preview: { host: "127.0.0.1", port: 4367, strictPort: true },
});
const browser = await chromium.launch();
const errors = [];
const dictionary = async (lang, file) => (await import(`../src/i18n/game/${lang}/${file}.ts`)).default;
async function verify(lang) {
  const page = await browser.newPage({
    locale: lang,
    viewport: { width: 320, height: 568 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  page.on("pageerror", (e) => errors.push(e.message));
  const home = lang === "en" ? campaign : await dictionary(lang, "campaign");
  const names = lang === "en" ? skills : await dictionary(lang, "skills");
  const card = (node) => page.locator(`article[data-node=${node}]`);
  const queue = (node) => card(node).locator(".license-actions button").last().tap();
  const skill = (node) => page.locator(`[data-skill=${node}]`);
  const order = () => page.locator(".queue-item").evaluateAll((rows) => rows.map((row) => row.dataset.skill));
  const inspect = async (view, selector) => {
    await page
      .locator(selector)
      .first()
      .evaluate((el) => el.scrollIntoView({ block: "start" }));
    const issues = await page.locator(".career").evaluate((root) => {
      const bad = [];
      for (const el of [root, ...root.querySelectorAll("*")]) {
        if (
          !(el instanceof HTMLElement) ||
          !el.clientWidth ||
          el.closest("[aria-hidden=true]") ||
          el.matches("select,input") ||
          ["auto", "scroll"].includes(getComputedStyle(el).overflowX)
        )
          continue;
        if (el.scrollWidth > el.clientWidth + 1)
          bad.push([el.className, el.clientWidth, el.scrollWidth, el.innerText.slice(0, 40)]);
      }
      return bad;
    });
    if (issues.length) errors.push({ lang, view, issues });
    await page.screenshot({ path: `${output}/${lang}-${view}.png`, animations: "disabled" });
  };

  try {
    await page.goto("http://127.0.0.1:4367/game");
    await controls(page).click(home["home.start"]);
    await page.locator("[data-trade=Handwork]").tap();
    await page.locator(".practice-strip").first().tap();
    const search = page.locator(".catalogue-controls input");
    await inspect("opening", ".career");
    const workspace = await page.locator(".workspace").boundingBox();
    const filters = await page.locator(".catalogue-controls").boundingBox();
    const spare = Math.round(workspace.y + workspace.height - filters.y - filters.height);
    assert.ok(spare >= 0, lang + " mobile filters below fold by " + -spare);
    await search.fill(names["progression.node.title.Futures"]);
    assert.equal(await card("Futures").count(), 1);
    assert.equal(await card("Futures").locator(".license-actions button").count(), 1);
    await inspect("search", ".catalogue-controls");
    const details = card("Futures").locator(".skill-details");
    await details.tap();
    assert.equal(await card("Futures").locator("p").first().innerText(), names["progression.node.description.Futures"]);
    assert.ok(await card("Futures").locator(".license-actions button").first().isDisabled());
    await inspect("details", ".skill-details");
    await details.tap();
    assert.equal(await details.getAttribute("aria-expanded"), "false");
    await queue("Futures");
    await page.locator(".agenda-toggle").tap();
    const plan = await order();
    assert.equal(plan.at(-1), "Futures");
    assert.equal(new Set(plan).size, plan.length);
    for (const [before, after] of [
      ["Wholesale", "Investment"],
      ["Wholesale", "Trading"],
      ["Investment", "Equity"],
      ["Equity", "Options"],
      ["Trading", "Options"],
      ["Options", "Futures"],
      ["LimitOrders", "TradingAdvanced"],
      ["TradingAdvanced", "Futures"],
    ])
      assert.ok(plan.includes(before) && plan.indexOf(before) < plan.indexOf(after), JSON.stringify(plan));
    await inspect("queue", ".training-agenda");
    await search.fill(names["progression.node.title.Duty"]);
    await queue("Duty");
    assert.equal((await order()).at(-1), "Duty");
    await skill("Duty").locator(".queue-controls button").first().tap();
    assert.deepEqual(await order(), ["Duty", ...plan]);
    await skill("Futures").locator(".queue-skill").tap();
    await inspect("tree", ".tree-controls");
    const graph = page.locator(".progression-graph-scroll");
    const active = page.locator(".progression-graph-node[aria-pressed=true]");
    assert.equal(await active.getAttribute("data-node"), "Futures");
    const bounds = await graph.boundingBox();
    const chosen = await active.boundingBox();
    assert.ok(
      chosen.x >= bounds.x - 1 &&
        chosen.x + chosen.width <= bounds.x + bounds.width + 1 &&
        chosen.y >= bounds.y - 1 &&
        chosen.y + chosen.height <= bounds.y + bounds.height + 1,
      JSON.stringify({ bounds, chosen }),
    );
    await card("Futures")
      .getByRole("button", { name: names["progression.node.title.TradingAdvanced"], exact: true })
      .tap();
    assert.equal(await active.getAttribute("data-node"), "TradingAdvanced");
    await page.setViewportSize({ width: 1280, height: 800 });
    await inspect("desktop", ".tree-controls");
    const branches = page.locator(".tree-controls select").first();
    const seen = new Set();
    for (const id of await branches.locator("option").evaluateAll((items) => items.map((i) => i.value))) {
      await branches.selectOption(id);
      const positions = await graph.locator(".progression-graph-node").evaluateAll((items) =>
        items.map((item) => ({
          id: item.dataset.node,
          x: item.offsetLeft,
          y: item.offsetTop,
          width: item.offsetWidth,
          height: item.offsetHeight,
        })),
      );
      for (const [index, box] of positions.entries()) {
        seen.add(box.id);
        const overlap = positions
          .slice(0, index)
          .find((other) => Math.abs(box.x - other.x) < box.width && Math.abs(box.y - other.y) < box.height);
        assert.equal(overlap, undefined, JSON.stringify({ id, box, overlap }));
      }
    }
    for (const node of ["Wholesale", "Duty"]) {
      await skill(node).locator(".queue-controls button").last().click();
      if (node === "Wholesale") assert.deepEqual(await order(), ["Duty"]);
    }
    assert.equal(await page.locator(".training-agenda").count(), 0);
    await page.locator(".career .course-picker [role=radio]").first().click();
    await page.locator(".catalogue-controls select").first().selectOption("");
    const count = await page.locator(".skill-catalogue article").count();
    assert.equal(count, Object.keys(names).filter((key) => key.startsWith("progression.node.title.")).length);
    assert.equal(seen.size, count);
    await page.locator(".catalogue-controls select").last().selectOption("complete");
    assert.deepEqual(
      await page.locator(".skill-catalogue article").evaluateAll((cards) => cards.map((c) => c.dataset.node)),
      ["Handwork"],
    );
    console.log(
      lang,
      { count, queued: plan.length, spare },
      "deep queue, priority, cross-branch focus, cascade and filters passed",
    );
  } finally {
    await page.close();
  }
}

try {
  for (const lang of ["en", "uk", "ru"]) await verify(lang);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
