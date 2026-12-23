import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { controls } from "./career-controls.mjs";
import { beginWork } from "./start-city.mjs";

// A new browser profile for each trade. Read prices, materials and progress
// only from player-visible UI. The built-in clock handles longer waits.
const [url = "http://127.0.0.1:4182/game", ...requested] = process.argv.slice(2);
const output = "test-results/capital-city/lifetimes";

function journey(page) {
  const ui = controls(page);
  const { tab, click } = ui;
  const work = async (job, count) => {
    await tab("Work");
    const shift = page.locator(`[data-job="${job}"]`).getByRole("button", { name: /Take a shift/ });
    await shift.evaluate((button, n) => {
      for (let i = 0; i < n; i++) button.click();
    }, count);
  };
  const course = async (name) => {
    await tab("Career");
    await tab("Training");
    const row = page.locator(".course").filter({ hasText: name });
    await row.getByRole("button", { name: /^Learn/ }).click();
    await row.getByText("Learned").waitFor();
  };
  const partnership = async () => {
    await tab("Work");
    await click("Become a partner");
  };
  const rest = async (name) => {
    await click(name);
    await page.locator("dialog[aria-modal=true]").waitFor({ state: "hidden" });
  };
  const progress = async () => {
    const label = await page.locator(".career-goal .line span").innerText();
    return Number(label.split(" / ")[0]);
  };
  return { ...ui, work, course, partnership, rest, progress };
}

const careers = {
  async Trading({ page, click, tab, skip, work, course, progress, partnership }) {
    await click("Deposit");
    await skip(6);
    const size = page.getByLabel("Size", { exact: true });
    const trade = async () => {
      await tab("Buy");
      await size.fill("0.05");
      await click("Place Order");
      await click("Close position");
    };
    // Two immediate round trips lose money to the spread. These unlock
    // the club's fee offer but must never advance the honor.
    for (let i = 0; i < 2; i++) {
      await trade();
      await click("Place Order");
    }
    await partnership();
    assert.equal(await progress(), 0);
    await work("papers", 30);
    await course("Journaling");
    await tab("Exchange");
    const estimate = page.locator(".exchange-course b");
    for (let attempt = 0; attempt < 40; attempt++) {
      await trade();
      await page.getByText(/^Break-even bid /).waitFor();
      // Give a losing trade up to four quotes to recover, then cut losses.
      for (let quote = 0; quote < 4; quote++) {
        await skip(3);
        if (!(await estimate.innerText()).includes("-$")) break;
      }
      await click("Place Order");
      if (await page.getByText("Profitable positions · 8 / 8", { exact: true }).count()) return;
    }
    assert.fail("Could not close eight winning positions");
  },

  async Investment({ page, button, click, tab, skip, work, partnership, cash, progress }) {
    await click("Deposit $0.50");
    await skip(72);
    assert.equal(await cash(), 60);
    await click("Back for $0.50");
    await skip(36);
    await page.locator(".bank-result").waitFor();
    await work("papers", 140);
    await tab("Invest");
    await click("$50.00");
    await click("Deposit $50.00");
    await skip(72);
    await partnership();
    await tab("Invest");
    await click("Bonds, shares & derivatives");
    await page
      .getByRole("button", { name: /^Call · / })
      .first()
      .click();
    await skip(12);
    await page
      .getByRole("button", { name: /^Put · / })
      .first()
      .click();
    await skip(12);
    const starting = await cash();
    await click("Long · $10.00");
    assert.equal(await cash(), starting - 1000);
    await skip(12);
    await page.getByRole("button", { name: /^Close now · Collect/ }).click();
    await click("Short · $10.00");
    await skip(72);
    await button("Long · $10.00").waitFor();
    await click("$50.00");
    await click("Deposit $50.00");
    await page.locator(".bank-renew").click();
    for (let i = 0; i < 8 && (await progress()) < 100; i++) {
      const before = await cash();
      await skip(72);
      assert.equal(await cash(), before + 1500);
    }
    assert.equal(await progress(), 100);
    await page.locator(".bank-renew").click();
    const before = await cash();
    await skip(72);
    assert.equal(await cash(), before + 6500);
    const buy = page.getByRole("button", { name: /^Buy · / }).first();
    if (await buy.isEnabled()) {
      await buy.click();
      await page.getByText(/^Average cost /).waitFor();
      await page
        .getByRole("button", { name: /^Sell · / })
        .first()
        .click();
      assert.equal(await cash(), before + 5900);
    }
  },

  async Management({ page, click, tab, skip, partnership, progress, cash }) {
    await page.getByLabel("Company name").fill("Union Dispatch");
    await click("Register for free");
    const mail = "Start free run",
      supply = "Send crew · $6.00",
      repair = "Send crew · $20.00";
    for (const [run, seconds] of [
      [mail, 12],
      [supply, 24],
      [repair, 30],
      [mail, 12],
    ]) {
      await click(run);
      await skip(seconds);
    }
    assert.equal(await progress(), 4);
    await partnership();
    await tab("Company");
    for (let i = 0; i < 8; i++) {
      await click(supply);
      await click(repair);
      if (i >= 3) await click(mail);
      await skip(30);
      if (i === 2) assert.equal(await progress(), 10);
    }
    assert.equal(await progress(), 24);
    await tab("Staff & projects");
    await click("Hire · $5.00 / cycle");
    const before = await cash();
    await skip(6);
    assert.equal(await cash(), before - 500);
    await click("End contract");
  },
  async Science({ page, button, click, work, tab, partnership, cash, skip }) {
    const library = async (n) => {
      await work("library", n);
      await tab("Career");
      await tab("Institute");
    };
    const checkRate = (points) =>
      page
        .locator(".academy")
        .getByText("Library shift +" + points + " pts ·")
        .waitFor();
    await library(7);
    await checkRate(4);
    await click("Study · 36 pts");
    await checkRate(8);
    await library(15);
    await click("Study · 80 pts");
    const publish = () => button("Publish · 40 pts").first().click();
    await publish();
    await partnership();
    await library(23);
    await checkRate(16);
    for (const points of [28, 48, 110]) await click(`Study · ${points} pts`);
    for (let i = 0; i < 4; i++) await publish();
    assert.equal(await page.getByText("In print", { exact: true }).count(), 5);
    const before = await cash();
    await skip(24);
    assert.equal(await cash(), before + 7000);
  },

  async "Personal development"({ click, tab, skip, rest, meter, partnership, progress, make }) {
    await skip(96);
    await partnership();
    await tab("After hours");
    for (let i = 0; i < 5 && (await progress()) < 96; i++) {
      await rest("Sleep · 60s");
      await make("Food", 1);
      await tab("After hours");
      await click("Eat food");
      assert.ok((await meter("Sleep")) >= 95);
      await skip(120);
      if (i === 1) {
        await click("Read at the library");
        await click("Walk in the park");
        await tab("Crafting");
        await click("Grow food");
        await click("Grow food");
        await tab("After hours");
      }
    }
    assert.equal(await progress(), 96);
  },

  async Engineering({ page, click, make, tab, skip, partnership, progress, cash, meter, rest }) {
    const products = ["Monarch Wireless", "Orchard Elixir", "Mercury Express", "Monarch Wireless"];
    for (let i = 0; i < 12; i++) {
      const product = products[i % products.length];
      await tab("After hours");
      if ((await meter("Sleep")) < 65) await rest("Sleep · 60s");
      if ((await meter("Food")) < 70) {
        await make("Food", 1);
        await tab("After hours");
        await click("Eat food");
      }
      if (product === "Orchard Elixir") {
        await make("Medicine", 6);
        await make("Food", 16);
      } else {
        if (product === "Mercury Express") await make("Engines", 2);
        await make("Tools", 6);
        await make("Timber", 12);
      }
      await tab("Goods");
      await tab("Market Hall");
      if (product === "Mercury Express") await page.locator(".paper-ad").click();
      await click("Craft & list " + product);
      const before = await cash();
      if (i % 2) {
        await skip(24);
        await page.getByRole("button", { name: /^Take \$.* now$/ }).click();
      } else await skip(48);
      assert.ok((await cash()) > before);
      await tab("Work");
      assert.equal(await progress(), i + 1);
      if (!i) await partnership();
    }
    await tab("Goods");
    await tab("Market Hall");
    await page.getByRole("button", { name: "Edition sold out" }).waitFor();
  },

  async Handwork({ page, work, tab, course, skip, partnership, progress }) {
    await work("freight", 8);
    await work("library", 12);
    await partnership();
    for (const name of ["Handwork Proficiency", "Habits", "Hardworking"]) await course(name);
    await tab("Work");
    await page.locator("[data-job=papers]").getByText("Clock in").click();
    for (let i = 0; i < 9 && (await progress()) < 200; i++) await skip(120);
    assert.equal(await progress(), 200);
    await page.locator("[data-job=papers]").getByText("Clock out").click();
  },
};

async function succession({ page, tab, click, cash }, career, file) {
  assert.equal(await page.getByRole("radio", { name: "City", exact: true }).count(), 0);
  await tab("Work");
  assert.equal(await page.locator(".career-goal").count(), 1);
  await click("Collect honor");
  const history = await page.locator(".career-goal").innerText();
  assert.match(history, /Mastered/);
  const balance = await cash();
  await page.screenshot({ path: file + "-honor.png" });
  await click("Settings");
  await click("Save");
  await page.getByText("Checkpoint saved on this device.").waitFor();
  await page.reload();
  await tab("Work");
  await click("Start a new generation · $50.00");
  await page.getByRole("dialog").locator("input").fill("Rose");
  await click("Pass on the business");
  await page.getByText("Rose · 10 shifts").waitFor();
  assert.equal(await cash(), 5000);
  await page.locator(".career-goal").getByText(career, { exact: true }).waitFor();
  assert.equal(await page.locator(".career-goal").count(), 1);
  await click("Settings");
  await page.getByText("Rose · Generation 2").waitFor();
  await page.getByText(career, { exact: true }).waitFor();
  await page.screenshot({ path: file + "-heir.png" });
  console.log(
    career,
    "passed ·",
    history.replaceAll("\n", " · "),
    "· $" + (balance / 100).toFixed(2),
    "· Rose inherited the license and $50",
  );
}

await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const failures = [];
try {
  for (const career of requested.length ? requested : Object.keys(careers)) {
    assert.ok(Object.hasOwn(careers, career), "Unknown career " + career);
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      locale: "en-US",
      reducedMotion: "reduce",
    });
    const ui = journey(page);
    const errors = [];
    const file = output + "/" + career.toLowerCase().replaceAll(" ", "-");
    page.setDefaultTimeout(60000);
    page.setDefaultNavigationTimeout(120000);
    page.on("pageerror", (error) => errors.push(error.message));
    try {
      await page.goto(url);
      await beginWork(page);
      await ui.click("Pause");
      assert.equal(await ui.cash(), 550);
      await ui.click(`Learn ${career} · $${career === "Handwork" ? 2 : 5}.00`);
      await careers[career](ui);
      await page.screenshot({ path: file + "-career.png" });
      await succession(ui, career, file);
      assert.deepEqual(errors, []);
    } catch (error) {
      failures.push(career);
      console.error(career, error, errors, (await page.locator("body").innerText()).slice(0, 3200));
      await page.screenshot({ path: file + "-failure.png" });
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
assert.deepEqual(failures, [], "Failed lifetimes: " + failures.join(", "));
