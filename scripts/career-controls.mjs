export function controls(page) {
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
