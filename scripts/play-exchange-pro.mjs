import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { controls } from "./career-controls.mjs";
import { beginWork } from "./start-city.mjs";

const output = "test-results/capital-city/exchange-pro";
await mkdir(output, { recursive: true });
const server = await preview({
  configFile: false,
  build: { outDir: process.argv[2] || "dist" },
  preview: { host: "127.0.0.1", port: 4297, strictPort: true },
});
const browser = await chromium.launch();
const errors = [];
async function walkthrough(width) {
  const desktop = width === 1440;
  const page = await browser.newPage({
    viewport: { width, height: desktop ? 940 : 844 },
    locale: "en-US",
    reducedMotion: "reduce",
  });
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(45000);
  const { tab, button, click, skip, cash } = controls(page);
  const field = (label) => page.getByLabel(label, { exact: true });
  const place = () => click("Place Order");
  const check = async () => {
    const overflow = await page.evaluate(() =>
      [
        document.documentElement,
        ...document.querySelectorAll(
          ".workspace, .workspace > main, .workspace > aside, .broker-desk, .bank-options, .bank-ticket, .account-statement",
        ),
      ]
        .filter((el) => el.scrollWidth > el.clientWidth + 1)
        .map((el) => [el.className, el.clientWidth, el.scrollWidth]),
    );
    assert.deepEqual(overflow, []);
    assert.deepEqual(errors, []);
  };
  const photo = async (name) => {
    await check();
    await page.screenshot({ path: output + "/" + name + ".png", animations: "disabled" });
  };
  try {
    await page.goto("http://127.0.0.1:4297/game");
    await beginWork(page);
    await click("Pause");
    await click("Learn Trading · $5.00");
    await tab("Work");
    await page
      .locator('[data-job="papers"] button')
      .last()
      .evaluate((b) => {
        for (let i = 0; i < 200; i++) b.click();
      });
    await tab("Exchange");
    await field("Amount").fill("10");
    await click("Deposit");
    await skip(18);
    await field("Size").fill("0.05");
    for (let i = 0; i < 4; i++) await place();
    await tab("Career");
    await tab("Training");
    for (const name of ["Journaling", "Advanced Trading"]) {
      const course = page.locator(".course").filter({ has: page.getByRole("heading", { name, exact: true }) });
      await course.getByRole("button", { name: /^Learn/ }).click();
      await course.getByText("Learned").waitFor();
    }
    await tab("Exchange");
    await tab("Limit");
    await tab("Post-only");
    await field("Size").fill("0.05");
    await field("Limit price").fill("10");
    await page.getByText(/^Post-only would trade/).waitFor();
    assert.ok(await button("Place Order").isDisabled());
    await field("Limit price").fill("0.001");
    await place();
    const cancel = page.locator(".broker-orders").getByRole("button", { name: "Cancel" });
    await cancel.click();
    await tab("IOC");
    await click("Use quote");
    await place();
    await page.getByText(/^Bought /).waitFor();
    assert.equal(await cancel.count(), 0);
    await tab("Ladder");
    await field("Low").fill("0.3");
    await field("High").fill("0.6");
    await field("Size").fill("2");
    await place();
    await page.getByText(/^Placed 2 orders/).waitFor();
    assert.equal(await cancel.count(), 2);
    await check();
    if (desktop) await photo("exchange");
    await cancel.first().click();
    await cancel.first().click();
    await tab("Trailing");
    await click("5%");
    await page.getByText(/^Trailing 5%/).waitFor();
    await click("Cancel automatic exit");
    await tab("Schedule");
    await tab("TWAP sell");
    await field("Min price").fill("0.01");
    await field("Shares per trade").fill("0.05");
    await field("Target shares").fill("0.1");
    await click("Start TWAP sales");
    await skip(32);
    await page.getByText("Schedule complete", { exact: true }).waitFor();
    await check();
    await click("Show order book histogram");
    const canvas = page.locator(".exchange-floor canvas").first();
    await canvas.scrollIntoViewIfNeeded();
    await page.locator(".exchange-floor canvas").nth(1).waitFor();
    await page.waitForFunction(() => document.querySelectorAll(".exchange-floor canvas")[1].clientWidth > 50);
    const hover = async (fraction) => {
      await canvas.hover({
        position: {
          x: (await canvas.boundingBox()).width * fraction,
          y: (await canvas.boundingBox()).height * (desktop ? 0.56 : 0.7),
        },
      });
      const mark = page.locator(".exchange-floor output[data-at]");
      await mark.waitFor();
      assert.match(await mark.innerText(), /Bid [\d.,]+\s+Ask [\d.,]+/);
      return Number(await mark.getAttribute("data-at"));
    };
    const past = await hover(0.22);
    await hover(0.55);
    await page.waitForFunction(
      (previous) => Number(document.querySelector(".exchange-floor output")?.dataset.at) > previous,
      past,
    );
    const toggle = await button("Hide order book histogram").boundingBox();
    const readout = await page.locator(".exchange-floor output[data-at]").boundingBox();
    assert.ok(readout.x > toggle.x + toggle.width, "volume readout clears the histogram toggle");
    await check();
    if (desktop) await photo("histogram");
    await click("Account profile");
    await page.getByText("Trade journal", { exact: true }).waitFor();
    await page.getByRole("img", { name: /Trading P&L/ }).waitFor();
    for (const text of ["Realized P&L", "Unrealized P&L", "Orders with fills", "Winning positions", "Fees paid"])
      await page.getByText(text, { exact: true }).waitFor();
    await check();
    await tab("Career");
    await click("Learn Investment · $12.00");
    await skip(6);
    await click("Bonds, shares & derivatives");
    for (const name of [/^Call · /, /^Put · /, /^Long · /, /^Short · /])
      await page.getByRole("button", { name }).first().click();
    await page.getByText("4 / 8", { exact: true }).waitFor();
    const close = page.getByRole("button", { name: /^Close now · Collect/ });
    assert.equal(await close.count(), 2);
    await page
      .getByText("Open derivatives", { exact: true })
      .evaluate((el) => el.closest(".bank-balances").scrollIntoView({ block: "start" }));
    if (desktop) await photo("derivatives");
    await close.last().click();
    assert.equal(await close.count(), 1);
    const desk = page.locator(".bank-options").filter({ hasText: "City Prediction Desk" });
    await desk.getByText(/^Will average household prosperity reach \d+\?$/).waitFor();
    const before = await cash();
    await desk.getByRole("button", { name: "Stake $5.00", exact: true }).click();
    await desk
      .getByRole("button", { name: /^Yes · / })
      .first()
      .click();
    await desk
      .getByRole("button", { name: /^No · / })
      .nth(1)
      .click();
    assert.equal(await cash(), before - 1000);
    assert.equal(await desk.locator(".bank-ticket").count(), 2);
    await desk.evaluate((el) => el.scrollIntoView({ block: "center" }));
    if (!desktop) await photo("phone");
    await skip(72);
    await desk.getByText(/Paid \$/).waitFor();
    assert.equal(await close.count(), 0);
    await check();
    console.log(width, "px passed, no page errors or horizontal overflow");
  } catch (error) {
    console.error(errors, (await page.locator("body").innerText()).slice(-3200));
    await page.screenshot({ path: output + "/failure-" + width + ".png" });
    throw error;
  } finally {
    await page.close();
  }
}
try {
  for (const width of [1440, 390]) await walkthrough(width);
} finally {
  await browser.close();
  await server.close();
}
