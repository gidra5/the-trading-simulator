import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { controls } from "./career-controls.mjs";

const output = "test-results/capital-city/localized-exchange";
await mkdir(output, { recursive: true });
const server = await preview({
  configFile: false,
  build: { outDir: process.argv[2] ?? "dist" },
  preview: { host: "127.0.0.1", port: 4371, strictPort: true },
});
const browser = await chromium.launch();
const errors = [];

async function inspect(page, locale, step) {
  for (const [width, height] of [
    [320, 844],
    [390, 844],
    [844, 390],
    [1440, 900],
  ]) {
    const id = locale + "-" + step + "-" + width;
    await page.setViewportSize({ width, height });
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const issues = await page.evaluate(() => {
      const bad = [];
      const targets = [
        document.documentElement,
        ...document.querySelectorAll(
          ".workspace, .workspace > main, .workspace > aside, .exchange-floor, .exchange-board, .exchange-depth, .exchange-guide, .broker-desk, .account-folio, .account-statement, .account-figures, .exchange-board *, .exchange-depth *, .exchange-guide *, .broker-desk *, .account-statement *",
        ),
      ];
      for (const el of targets) {
        if (
          !(el instanceof HTMLElement) ||
          !el.clientWidth ||
          el.matches("input") ||
          el.closest('[aria-hidden="true"]')
        )
          continue;
        const overflow = el.scrollWidth - el.clientWidth;
        const cut = el.scrollHeight - el.clientHeight;
        if (overflow > 1 || (cut > 1 && getComputedStyle(el).overflowY === "hidden"))
          bad.push([el.className || el.tagName, overflow, cut, el.textContent.trim().slice(0, 60)]);
      }
      const canvas = document.querySelector(".exchange-floor canvas");
      if (canvas && canvas.clientHeight < 120) bad.push(["chart height", canvas.clientHeight]);
      return bad;
    });
    if (issues.length) errors.push({ id, issues });
    const section = step === "account" ? ".account-folio" : ".exchange-floor";
    await page.locator(section).evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.screenshot({ path: output + "/" + id + ".png", animations: "disabled" });
    if (step === "position" && width <= 800) {
      await page.locator(".broker-direction").evaluate((el) => el.scrollIntoView({ block: "center" }));
      await page.screenshot({ path: output + "/" + id + "-ticket.png", animations: "disabled" });
    }
  }
}

async function play(locale) {
  const language = locale.slice(0, 2);
  const { default: labels } = await import("../src/i18n/game/" + language + "/common.ts");
  const { default: campaign } = await import("../src/i18n/game/" + language + "/campaign.ts");
  const { default: exchange } = await import("../src/i18n/game/" + language + "/exchange.ts");
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    locale,
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(15000);
  const { button, tab, click } = controls(page);
  const inWorkspace = async (control) => {
    const area = await page.locator(".workspace").boundingBox();
    const box = await control.boundingBox();
    return box.y >= area.y - 1 && box.y + box.height <= area.y + area.height + 1;
  };
  const jump = async (destination) => {
    const control = button(exchange["exchange.jump." + destination]);
    assert.ok(await inWorkspace(control), destination + " must be tappable without scrolling");
    assert.ok((await control.boundingBox()).height >= 44);
    await control.tap();
    assert.equal(await page.evaluate(() => document.activeElement.id), "exchange-" + destination);
    assert.ok(await inWorkspace(page.locator("#exchange-" + destination)));
  };
  const typeDecimal = async (label, text) => {
    const field = page.getByLabel(label, { exact: true });
    await field.fill("");
    await field.pressSequentially(text);
    assert.equal(await field.inputValue(), text);
    return field;
  };
  try {
    await page.goto("http://127.0.0.1:4371/game");
    await click(campaign["home.setup"]);
    assert.equal(await page.locator("html").getAttribute("lang"), language);
    await page.locator('.founder-fields input[inputmode="numeric"]').fill("17");
    await page.locator(".mode-pick").filter({ hasText: campaign["home.mode.freeport"] }).click();
    await click(campaign["home.open"]);
    await click(labels["header.pause"]);
    await tab(labels["tabs.market"]);
    await page.getByRole("heading", { name: exchange["exchange.name"] }).waitFor();
    await page.locator(".exchange-floor canvas").first().waitFor();
    await inspect(page, locale, "exchange");
    assert.equal(await page.locator(".exchange-jump:visible").count(), 0);
    const seconds = await typeDecimal(labels["chart.controls.candleInterval"], "0,5");
    await seconds.blur();
    assert.equal(await seconds.inputValue(), "0.5");
    await seconds.fill("0,0001");
    await seconds.blur();
    assert.equal(await seconds.inputValue(), "0.5");
    const zoom = await typeDecimal(labels["chart.controls.currentZoom"], "7,5");
    await zoom.blur();
    assert.equal(await zoom.inputValue(), "7.5");
    await page.setViewportSize({ width: 320, height: 568 });
    await jump("transfer");
    assert.ok(await inWorkspace(button(labels["market.transfer.deposit"])));
    await typeDecimal(labels["market.transfer.amount"], "1,2.3");
    assert.ok(await button(labels["market.transfer.deposit"]).isDisabled());
    await typeDecimal(labels["market.transfer.amount"], "40,50");
    await click(labels["market.transfer.deposit"]);
    assert.match(await page.locator(".broker-desk").innerText(), /40,50/);
    await jump("chart");
    await jump("order");
    assert.ok(await inWorkspace(button(labels["market.order.place"])));
    await typeDecimal(labels["market.order.size"], "0,0,5");
    assert.ok(await button(labels["market.order.place"]).isDisabled());
    await typeDecimal(labels["market.order.size"], "0,05");
    await click(labels["market.order.place"]);
    await page.locator(".exchange-course").first().waitFor();
    assert.match(await page.locator(".broker-desk [role=status]").innerText(), /0,05/);
    await button(exchange["exchange.close"]).tap();
    const quantity = page.getByLabel(labels["market.order.size"], { exact: true });
    const draft = await quantity.inputValue();
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [768, 1024],
    ]) {
      await page.setViewportSize({ width, height });
      await jump("chart");
      await jump("order");
      assert.ok(await inWorkspace(button(labels["market.order.place"])));
      assert.equal(await quantity.inputValue(), draft);
      assert.equal(
        await page.getByRole("radio", { name: labels["order.side.sell"], exact: true }).getAttribute("aria-checked"),
        "true",
      );
      assert.equal(await button(exchange["exchange.close"]).count(), 1);
    }
    // On a short landscape phone the chart itself must fit after the jump.
    await page.setViewportSize({ width: 568, height: 320 });
    await button(exchange["exchange.jump.chart"]).scrollIntoViewIfNeeded();
    await jump("chart");
    assert.ok(await inWorkspace(page.locator(".exchange-floor canvas").first()));
    await page.setViewportSize({ width: 390, height: 844 });
    const permits = page.locator(".broker-permit > button");
    await permits.filter({ hasText: exchange["exchange.training"] }).tap();
    await permits.filter({ hasText: exchange["exchange.alert.title"] }).tap();
    await typeDecimal(exchange["exchange.alert.price"], "-0,25");
    assert.ok(await button(exchange["exchange.alert.add"]).isDisabled());
    await typeDecimal(exchange["exchange.alert.price"], "1,25");
    await click(exchange["exchange.alert.add"]);
    const remove = exchange["exchange.alert.remove"]
      .replace("{{ direction }}", exchange["exchange.alert.direction.above"])
      .replace("{{ price }}", "1.250000");
    assert.equal(await button(remove).getAttribute("title"), remove);
    await inspect(page, locale, "position");
    await click(labels["header.account"]);
    await page.getByRole("heading", { name: exchange["exchange.analytics"] }).waitFor();
    await page.getByText(exchange["exchange.unrealized"], { exact: true }).waitFor();
    await inspect(page, locale, "account");
    console.log(
      locale,
      "Exchange, open position, price alert and Account profile checked at 320px, 390px, 844px and 1440px",
    );
  } catch (error) {
    await page.screenshot({ path: output + "/" + locale + "-failure.png" });
    console.error(errors, (await page.locator("body").innerText()).slice(0, 2000));
    throw error;
  } finally {
    await page.close();
  }
}

try {
  for (const locale of ["uk-UA", "ru-RU"]) await play(locale);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
