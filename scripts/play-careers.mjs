import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { beginWork } from "./start-city.mjs";

// Each license must support a complete activity on its own. Only interact
// with visible controls, including the game's own pause and time skip.
const url = process.argv[2] ?? "http://127.0.0.1:4182/game";
const output = "test-results/capital-city/careers";

function controls(page) {
  const button = (name) => page.getByRole("button", { name, exact: true });
  const click = (name) => button(name).click();
  const tab = (name) => page.getByRole("radio", { name, exact: true }).click();
  const cash = async () =>
    Math.round(Number((await page.locator(".stockbar .money").innerText()).replace(/[$,]/g, "")) * 100);
  const meter = async (name) =>
    Number(await page.getByRole("meter", { name, exact: true }).getAttribute("aria-valuenow"));
  const skip = async (seconds) => {
    await click("Simulation speed");
    await page.getByLabel("Skip interval").fill(seconds + "s");
    await click("Skip time");
    // The speed popover may still be fading out when the simulation modal opens.
    await page.locator("dialog[aria-modal=true]").waitFor({ state: "hidden" });
  };
  const shifts = async (job, count) => {
    await tab("Work");
    const shift = page.locator(`[data-job="${job}"]`).getByRole("button", { name: /Take a shift/ });
    for (let i = 0; i < count; i++) await shift.click();
  };
  return { page, button, click, tab, cash, meter, skip, shifts };
}

const careers = {
  async Investment({ page, button, click, cash, skip }) {
    // At $0.55 per shift the initial $5 license should leave exactly
    // enough to open the smallest account, including at the spend check.
    assert.equal(await cash(), 50);
    assert.ok(await button("Deposit $0.50").isEnabled(), "A displayed fifty cents must be spendable");
    await click("Deposit $0.50");
    assert.equal(await cash(), 0);
    await page.getByText(/\$0.60 due in 12 cycles/).waitFor();
    await skip(72);
    assert.equal(await cash(), 60);
    await click("Back for $0.50");
    assert.equal(await cash(), 10);
    await skip(36);
    await page.locator(".bank-result").waitFor();
    assert.ok([45, 90].includes(await cash()), "Expected the sales note to settle at 70% or 160%");
  },

  async Management({ page, click, cash, skip, tab }) {
    await page.getByLabel("Company name").fill("Union Dispatch");
    await click("Register for free");
    const start = await cash();
    await click("Start free run");
    await page.getByRole("progressbar", { name: "Courthouse mail run" }).waitFor();
    await skip(12);
    const first = await cash();
    assert.ok(first > start);
    await click("Send crew · $6.00");
    assert.equal(await cash(), first - 600);
    await skip(24);
    assert.ok((await cash()) > first);
    await tab("Staff & projects");
    await click("Hire · $5.00 / cycle");
    const hired = await cash();
    await skip(6);
    assert.equal(await cash(), hired - 500);
    await click("End contract");
  },

  async Trading({ page, click, tab, cash }) {
    await click("Deposit");
    assert.equal(await cash(), 0);
    await page.getByLabel("Size", { exact: true }).fill("0.05");
    await click("Place Order");
    await page.getByText(/^Bought 0\.05 at /).waitFor();
    await tab("Sell");
    await click("Place Order");
    await page.getByText(/^Sold 0\.05 at /).waitFor();
    await page.getByLabel("Amount", { exact: true }).fill("0.10");
    await click("Withdraw");
    assert.equal(await cash(), 10);
    await click("Account profile");
    await page.getByText("Net deposits", { exact: true }).waitFor();
  },

  async Entrepreneurship({ page, click, cash, skip }) {
    await page.locator(".plan").filter({ hasText: "Market garden" }).click();
    await click("Lot 275 · Vacant lot");
    const start = await cash();
    await skip(18);
    await click("Deliver");
    assert.equal(await cash(), start + 5500);
    await page.getByText("1 delivered", { exact: true }).waitFor();
    await page.locator(".plan").filter({ hasText: "Sawmill" }).click();
    await click("Lot 276 · Vacant lot");
    await page.getByRole("button", { name: "Lot 276 · Sawmill", exact: true }).waitFor();
    assert.ok((await cash()) < start + 5500);
  },

  async Handwork({ page, tab, shifts, skip, cash }) {
    const start = await cash();
    await shifts("papers", 8);
    assert.equal(await cash(), start + 8 * 110);
    await tab("Career");
    await tab("Training");
    const habits = page.locator(".course").filter({ hasText: "Habits" });
    await habits.getByRole("button", { name: "Learn", exact: true }).click();
    await habits.getByText("Learned").waitFor();
    const before = await cash();
    await skip(6);
    assert.ok((await cash()) > before, "Habits should earn shift pay without clicking");
  },

  async Science({ page, button, click, shifts, tab, cash, skip }) {
    await page.locator(".academy").waitFor();
    await shifts("library", 7);
    await tab("Career");
    await tab("Institute");
    await click("Study · 36 pts");
    await shifts("library", 15);
    await tab("Career");
    await tab("Institute");
    await click("Study · 80 pts");
    await button("Publish · 40 pts").first().click();
    await page.getByText("In print", { exact: true }).waitFor();
    const before = await cash();
    await skip(24);
    assert.equal(await cash(), before + 1400);
  },

  async "Personal development"({ page, click, meter, shifts, cash }) {
    const calm = await meter("Calm");
    const food = await meter("Food");
    await click("Read at the library");
    await page.locator(".daily-routine").getByText("18 study points").waitFor();
    assert.equal(await meter("Calm"), calm - 8);
    await click("Walk in the park");
    assert.equal(await meter("Food"), food - 8);
    assert.equal(await meter("Calm"), 100);
    await click("Grow food");
    assert.equal(await meter("Calm"), 98);
    await click("Eat food");
    assert.equal(await meter("Food"), 100);
    assert.equal(await meter("Calm"), 100);
    const before = await cash();
    await shifts("papers", 1);
    assert.equal(await cash(), before + 66);
  },

  async Engineering({ page, click, meter, tab, cash, skip }) {
    // Batch quality varies. Use the actual stock counters to decide when
    // to gather more materials, instead of assuming a fixed yield.
    const stock = async (item) =>
      Number(await page.locator(".stockbar span").filter({ hasText: item }).locator("b").innerText());
    const make = async (item, target) => {
      for (let attempt = 0; (await stock(item)) < target; attempt++) {
        assert.ok(attempt < 10, "No progress making " + item);
        if (item === "Medicine") await make("Food", 10);
        if (item === "Tools") await make("Timber", 10);
        if (item === "Engines") {
          await make("Tools", 2);
          await make("Medicine", 1);
        }
        if ((await meter("Calm")) < 50) {
          await click("Take a break");
          await page.locator("dialog[aria-modal=true]").waitFor({ state: "hidden" });
        }
        await click(item === "Engines" ? "Build an engine" : "Craft up to five batches of " + item);
      }
    };
    await make("Engines", 1);
    const before = await cash();
    await page.getByRole("button", { name: /^Sell one unit of Engines / }).click();
    assert.ok((await cash()) > before);
    await make("Tools", 5);
    await make("Timber", 12);
    await tab("Goods");
    await tab("Market Hall");
    await click("Craft & list Monarch Wireless");
    await page.locator(".bidding-floor").waitFor();
    const listed = await cash();
    await skip(48);
    await page
      .locator(".recent-sales")
      .getByText(/Sold to .*Monarch Wireless/)
      .waitFor();
    assert.ok((await cash()) >= listed + 18500);
  },
};

await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const failures = [];
try {
  for (const [career, play] of Object.entries(careers)) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: "en-US" });
    const ui = controls(page);
    const errors = [];
    const file = output + "/" + career.toLowerCase().replaceAll(" ", "-");
    page.setDefaultTimeout(30000);
    page.setDefaultNavigationTimeout(120000);
    page.on("pageerror", (e) => errors.push(e.message));
    try {
      await page.goto(url);
      await beginWork(page);
      await ui.click("Pause");
      assert.equal(await page.locator(".career-license").count(), 8);
      assert.equal(await page.locator(".career-license.earned").count(), 0);
      await ui.click(`Learn ${career} · $${career === "Handwork" ? "2" : "5"}.00`);
      await play(ui);
      if (career !== "Entrepreneurship")
        assert.equal(await page.getByRole("radio", { name: "City", exact: true }).count(), 0);
      await page.screenshot({ path: file + ".png" });
      await ui.tab("Career");
      if (await page.getByRole("radio", { name: "Licenses", exact: true }).count()) await ui.tab("Licenses");
      const earned = page.locator(".career-license.earned");
      assert.equal(await earned.count(), 1);
      assert.equal(await earned.locator("h3").textContent(), career);
      assert.deepEqual(errors, []);
      console.log(career, "passed");
    } catch (error) {
      failures.push(career);
      console.error(career, error, errors, (await page.locator("body").innerText()).slice(0, 2600));
      await page.screenshot({ path: file + "-failure.png" });
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
assert.deepEqual(failures, [], "Failed careers: " + failures.join(", "));
console.log("Eight independent careers passed from fresh profiles");
