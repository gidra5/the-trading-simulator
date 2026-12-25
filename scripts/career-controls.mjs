import assert from "node:assert/strict";

export function controls(page) {
  const button = (name) => page.getByRole("button", { name, exact: true });
  const click = (name) => button(name).click();
  const tab = (name) => page.getByRole("radio", { name, exact: true }).click();
  // The stockbar always shows two decimal places. Read cents regardless of locale.
  const cash = async () => Number((await page.locator(".stockbar .money").innerText()).replace(/[^0-9-]/g, ""));
  const meter = async (name) =>
    Number(await page.getByRole("meter", { name, exact: true }).getAttribute("aria-valuenow"));
  const milestone = (metric) =>
    page.locator(`.shift-progress progress[data-metric="${metric}"]`).evaluate(({ value, max }) => ({ value, max }));
  const skip = async (seconds) => {
    await click("Simulation speed");
    await page.getByLabel("Skip interval").fill(seconds + "s");
    await click("Skip time");
    // The speed popover may still be fading out when the simulation modal opens.
    await page.locator("dialog[aria-modal=true]").waitFor({ state: "hidden" });
  };
  const repeat = async (action, count) => {
    // Click through the real button in a single browser task for long runs.
    // Keep the first action a Playwright click to check visibility and hit testing.
    if (count) await action.click();
    if (count > 1)
      await action.evaluate((button, n) => {
        for (let i = 1; i < n; i++) {
          if (!button.isConnected || button.disabled)
            throw new Error(button.innerText + " unavailable after " + i + " clicks");
          button.click();
        }
      }, count);
  };
  const shifts = async (job, count) => {
    await tab("Work");
    const shift = page.locator(`[data-job="${job}"]`).getByRole("button", { name: /Take a shift/ });
    await repeat(shift, count);
  };
  // Batch quality varies. Use the actual stock counters to decide when
  // to gather more materials, instead of assuming a fixed yield.
  const inputs = {
    Medicine: { Food: 2 },
    Tools: { Timber: 1, Stone: 1 },
    Engines: { Tools: 2, Iron: 2, Copper: 1 },
  };
  const make = async (item, target) => {
    const crafting = page.locator(".workspace .crafting");
    const good = item === "Timber" ? "Commodities" : item;
    const row = crafting.locator(`.hand-item[data-good="${good}"]`);
    const stock = async () => Number(await row.locator(":scope > b > span").innerText());
    const open = async () => {
      if (!(await crafting.isVisible())) await tab("Crafting");
      if (await row.isVisible()) return;
      if (!inputs[item]) return tab("Gathering");
      await tab("Workshop");
      const materials = crafting.getByRole("radio", { name: "Materials", exact: true });
      if (await materials.isVisible()) await materials.click();
    };
    await open();
    while ((await stock()) < target) {
      const actions = row.locator(".make-batch button");
      const batches = item === "Engines" || (await actions.count()) === 1 ? 1 : 5;
      for (const [ingredient, amount] of Object.entries(inputs[item] ?? {})) await make(ingredient, batches * amount);
      if ((await meter("Calm")) < 50) {
        await tab("After hours");
        await click("Take a break");
        await page.locator("dialog[aria-modal=true]").waitFor({ state: "hidden" });
      }
      await open();
      const before = await stock();
      await (batches === 1 ? actions.first() : actions.last()).click();
      assert.ok((await stock()) > before, "No progress making " + item);
    }
  };
  return { page, button, click, tab, cash, meter, milestone, skip, repeat, shifts, make };
}
