import assert from "node:assert/strict";
import { chromium } from "playwright";
import { controls } from "./career-controls.mjs";

const browser = await chromium.launch();
const page = await browser.newPage({
  locale: "en-US",
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(15000);
const { click, button, tab, cash, repeat, make, milestone } = controls(page);
const queue = async (branch, node) => {
  await page.locator(".catalogue-controls select").first().selectOption(branch);
  await page.locator(`article[data-node=${node}] .license-actions button`).last().click();
};
const row = (good) => page.locator(`.hand-item[data-good=${good}]`);
const stock = async (good) => Number(await row(good).locator(":scope > b > span").innerText());
const spent = async (good, before, amount) =>
  assert.equal(await stock(good), Number((before - amount).toFixed(2)), good);
const gather = async (good, count) => {
  for (let remaining = count; remaining > 0; remaining -= 10) {
    await repeat(row(good).locator(".make-batch button").first(), Math.min(10, remaining));
    await tab("After hours");
    await click("Take a break");
    await page.locator("dialog[aria-modal=true]").waitFor({ state: "hidden" });
    await tab("Crafting");
  }
};
const card = (name) => page.locator(".bench-card").filter({ hasText: name + " ·" });
const absent = async (control) => assert.equal(await control.count(), 0, String(control));
const visible = (control) => control.waitFor({ state: "visible" });
const overflow = async () => {
  const clipped = await page
    .locator(".workspace, .hand-item, .bench-plan, .bench-target, .bench-card, .workshop-market, [data-product]")
    .evaluateAll((nodes) => nodes.filter((n) => n.scrollWidth > n.clientWidth + 1).map((n) => n.className));
  assert.deepEqual(clipped, []);
};
try {
  const input = process.argv[2] ?? "dist";
  await page.route("https://baking.test/**", (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/api/partners") return route.fulfill({ json: { rooms: [] } });
    if (pathname === "/version.json") return route.fulfill({ status: 404 });
    return route.fulfill({ path: input + (pathname === "/game" ? "/index.html" : pathname) });
  });
  await page.goto("https://baking.test/game");
  await click("Start working");
  await click("Start crafting");
  await click("Pause");
  await tab("Career");
  await queue("Crafting", "Quarrying");
  await queue("Engineering", "BatchPlanning");
  await tab("Crafting");
  await gather("Food", 23);
  await absent(row("Stone"));
  await gather("Food", 1);
  await visible(row("Stone"));
  await absent(row("Iron"));
  await gather("Food", 16);
  await gather("Commodities", 35);
  await gather("Stone", 11);
  assert.deepEqual(await milestone("Stone"), { value: 11, max: 12 });
  await absent(page.getByRole("radio", { name: "Workshop", exact: true }));
  await gather("Stone", 1);
  const timber = await stock("Commodities");
  const stone = await stock("Stone");
  await absent(row("Tools"));
  await tab("Workshop");
  await visible(row("Tools"));
  await absent(row("Food"));
  await absent(page.locator(".bench-grid"));
  await repeat(row("Tools").locator(".make-batch button").first(), 8);
  await tab("Gathering");
  await spent("Commodities", timber, 8);
  await spent("Stone", stone, 8);
  await tab("Workshop");
  await tab("Bakery");
  assert.deepEqual(await milestone("Batches"), { value: 0, max: 4 });
  const flour = card("Milled flour");
  const bread = card("Bakery loaves");
  assert.equal(await page.locator(".bench-card").count(), 2);
  assert.doesNotMatch(await page.locator(".fabrication").innerText(), /Fresh cream|Fruit preserves|Berry shortcake/);
  await page.locator(".fabrication .article-title .hint-trigger").first().click();
  assert.match(await page.locator(".hint-sheet").innerText(), /Research/);
  await page.keyboard.press("Escape");
  await page.locator(".hint-sheet").waitFor({ state: "hidden" });
  await repeat(flour.getByRole("button", { name: "Make 2" }), 3);
  assert.equal(await page.locator(".bench-card .button-primary").count(), 1);
  await absent(button("Plan"));
  await bread.getByRole("button", { name: "Make 2" }).click();
  const plan = page.locator(".bench-plan");
  const planBread = bread.getByRole("button", { name: "Plan", exact: true });
  await planBread.click();
  assert.equal(await page.locator(".bench-card .button-primary").count(), 0);
  assert.equal(await plan.locator(".button-primary").count(), 1);
  const more = button("Add one batch of Bakery loaves");
  await absent(more);
  await click("Make next · Bakery loaves");
  await visible(button("Repeat plan"));
  await click("Close plan");
  await repeat(flour.getByRole("button", { name: "Make 2" }), 3);
  await repeat(bread.getByRole("button", { name: "Make 2" }), 4);
  await planBread.click();
  await visible(more);
  await more.focus();
  await more.press("Enter");
  assert.ok(await more.evaluate((el) => el === document.activeElement));
  await flour.getByRole("button", { name: "Add to plan" }).click();
  assert.match(await plan.innerText(), /Batch plan · 3\/10/i);
  await page.setViewportSize({ width: 320, height: 640 });
  await overflow();
  await repeat(more, 7);
  assert.ok(await more.isDisabled());
  await repeat(button("Remove one batch of Bakery loaves"), 7);
  await tab("Gathering");
  await visible(row("Food"));
  await visible(row("Stone"));
  await absent(row("Tools"));
  await overflow();
  await tab("Workshop");
  assert.match(await plan.innerText(), /Batch plan · 3\/10/i);
  await page.setViewportSize({ width: 1440, height: 900 });
  const next = plan.getByRole("button", { name: /^Make next/ });
  for (let n = 0; await next.count(); n++) {
    assert.ok(n < 6 && (await next.isEnabled()), await plan.innerText());
    await next.click();
  }
  await visible(button("Repeat plan"));
  await click("Close plan");
  await tab("Career");
  await queue("Entrepreneur", "Wholesale");
  await queue("Crafting", "Machining");
  await tab("Crafting");
  await make("Food", 32);
  await repeat(row("Food").locator(".cash-sale"), 30);
  await tab("Goods");
  const listed = page.locator('[data-product="bread"]');
  await visible(listed);
  await page.locator(".wholesale-lot input").fill("3");
  const before = await cash();
  await listed.locator('button[data-quantity="3"]').click();
  assert.ok((await cash()) > before);
  const rocks = page.locator(".commodity").filter({ has: page.getByRole("heading", { name: /^Stone/ }) });
  const beforeStone = await cash();
  await click("×1");
  assert.equal(await listed.locator('button[data-quantity="1"]').count(), 1);
  await rocks.locator("button.sale").click();
  assert.ok((await cash()) > beforeStone);
  await page.setViewportSize({ width: 320, height: 640 });
  await overflow();
  await page.setViewportSize({ width: 1440, height: 900 });
  await tab("Crafting");
  await spent("Stone", stone, 9);
  await absent(row("Iron"));
  await gather("Stone", 8);
  await visible(row("Iron"));
  await gather("Iron", 15);
  await absent(row("Copper"));
  await gather("Iron", 1);
  await gather("Copper", 10);
  await make("Stone", 10);
  const iron = await stock("Iron");
  const copper = await stock("Copper");
  await tab("Workshop");
  await tab("Bakery");
  assert.match(await bread.innerText(), /×13/);
  await tab("Materials");
  await absent(row("Medicine"));
  await absent(row("Engines"));
  await repeat(row("Tools").locator(".make-batch button").first(), 8);
  await visible(row("Engines"));
  const tools = await stock("Tools");
  await row("Engines").locator(".make-batch button").first().click();
  assert.ok((await stock("Engines")) > 0);
  await spent("Tools", tools, 2);
  await tab("Gathering");
  await spent("Iron", iron, 2);
  await spent("Copper", copper, 1);
  await page.setViewportSize({ width: 320, height: 640 });
  await overflow();
  assert.deepEqual(errors, []);
  console.log(
    "Stone tools, both baking plans, mixed batches, bread and stone sales, research hints and engine assembly from iron and copper passed.",
  );
} catch (error) {
  console.error(errors, (await page.locator("body").innerText()).slice(0, 1250));
  throw error;
} finally {
  await browser.close();
}
