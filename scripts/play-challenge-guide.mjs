import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { controls } from "./career-controls.mjs";

const output = "test-results/capital-city/challenge-guide";
await mkdir(output, { recursive: true });
const server = await preview({
  configFile: false,
  build: { outDir: process.argv[2] ?? "dist" },
  preview: { host: "127.0.0.1", port: 4345, strictPort: true },
});
const browser = await chromium.launch();
const desktop = { width: 1440, height: 900 };
const phone = { width: 390, height: 844 };
const errors = [];
let page;

async function inspect(name, selector) {
  const panel = page.locator(selector);
  await panel.waitFor();
  await page.locator(".city-news [role=status] > div").waitFor({ state: "hidden" });
  for (const viewport of [desktop, phone]) {
    await page.setViewportSize(viewport);
    if (viewport === phone && selector === ".challenge-progress") {
      await page.getByRole("button", { name: "Show challenge progress" }).click();
      assert.equal(await page.evaluate(() => document.activeElement.id), "challenge-heading");
      const step = await panel.locator(".hint-trigger").boundingBox();
      assert.ok(step.y > 0 && step.y + step.height <= phone.height);
    } else await panel.evaluate((node) => node.scrollIntoView({ block: "center" }));
    const overflow = await page.evaluate(() =>
      [
        document.documentElement,
        ...document.querySelectorAll(
          ".city-poster, .city-program, .mode-pick, .workspace, .workspace > aside, .challenge-progress, .challenge-body",
        ),
      ]
        .filter((node) => node.scrollWidth > node.clientWidth)
        .map((node) => node.className),
    );
    assert.deepEqual(overflow, []);
    assert.deepEqual(errors, []);
    await page.screenshot({ path: output + "/" + name + "-" + viewport.width + ".png", animations: "disabled" });
  }
  await page.setViewportSize(desktop);
}

async function start(scenario) {
  page = await browser.newPage({ viewport: desktop, locale: "en-US", reducedMotion: "reduce" });
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(15000);
  await page.goto("http://127.0.0.1:4345/game");
  const actions = controls(page);
  await actions.click("Choose a scenario");
  await page.locator('.founder-fields input[inputmode="numeric"]').fill("17");
  const choice = page.locator(".mode-pick").filter({ hasText: scenario });
  await choice.click();
  assert.equal(await page.locator(".mode-deadline").count(), 4);
  assert.match(await choice.innerText(), /By cycle \d+ · \$[\d,]+ gross prize/);
  if (scenario === "Rail Rush") await inspect("title", '.mode-pick[aria-pressed="true"]');
  await actions.click("Found this city");
  await actions.click("Pause");
  const card = page.locator(".challenge-progress");
  await card.getByText(scenario, { exact: true }).waitFor();
  const hint = async (pattern) => {
    assert.equal(await card.locator(".challenge-step").count(), 0);
    await card.locator(".hint-trigger").click();
    const sheet = page.locator(".hint-sheet");
    await sheet.locator(".challenge-step").filter({ hasText: pattern }).waitFor();
    await page.keyboard.press("Escape");
    await sheet.waitFor({ state: "hidden" });
  };
  return { ...actions, card, hint };
}

try {
  const rush = await start("Rail Rush");
  assert.equal(await rush.cash(), 3600);
  await rush.hint("Market garden ($32.00) or Sawmill ($36.00)");
  await inspect("opening", ".challenge-progress");
  await page.locator('[data-cell="274"]').click();
  await page.locator(".plan").filter({ hasText: "Market garden" }).click();
  assert.equal(await rush.cash(), 400);
  await rush.hint("6 Food");
  await page.close();

  const winter = await start("Hard Winter");
  await winter.hint("0/3 deliveries");
  await page.locator('[data-cell="274"]').click();
  await page.locator(".plan").filter({ hasText: "Market garden" }).click();
  await winter.hint("6 Food");
  await winter.skip(48);
  await winter.hint("Deliver to Union Station");
  await winter.click("Deliver");
  await winter.hint("1/3 deliveries");
  await inspect("winter", ".challenge-progress");
  await page.close();

  const port = await start("Merchant Freeport");
  await port.hint(/Earn \$1,380\.00/);
  await port.tab("Exchange");
  await page.getByLabel("Amount", { exact: true }).fill("40");
  await port.click("Deposit");
  await port.hint("Transfers");
  assert.match(await port.card.innerText(), /Net worth · \$120\.00 \/ \$1,500\.00/);
  await inspect("brokerage", ".challenge-progress");
  await port.tab("City");
  await page.locator('[data-cell="274"]').click();
  await page.locator(".plan").filter({ hasText: "Market garden" }).click();
  await port.hint("6 Food");
  await port.skip(48);
  await port.hint("Deliver to Union Station");
  await port.click("Deliver");
  assert.doesNotMatch(await port.card.innerText(), /Earn \$1,380\.00/);
  for (const seconds of [120, 120, 72]) await port.skip(seconds);
  await port.card.getByText(/^Final cycle/).waitFor();
  await port.hint("Deliver to Union Station");
  await page.getByRole("button", { name: "Deliver", exact: true, disabled: false }).click();
  await port.hint("Sell Food in Goods now");
  await inspect("last-sale", ".challenge-progress");
  await port.skip(6);
  await port.hint("Keep playing without a deadline or retry");
  assert.deepEqual(errors, []);
  console.log(
    "Verified title cards, mobile shortcut, Rail Rush founding, winter delivery, Freeport accounting and last-cycle sales.",
  );
} catch (error) {
  console.error(errors, (await page.locator("body").innerText()).slice(0, 3600));
  await page.screenshot({ path: output + "/failure.png" });
  throw error;
} finally {
  await browser.close();
  await server.close();
}
