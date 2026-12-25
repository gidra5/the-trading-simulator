import { chromium } from "playwright";
import { readFile, mkdir } from "node:fs/promises";
import assert from "node:assert/strict";

// Lay out a neighborhood through the player controls. Leave protected sites empty.
const map = [
  "mm-ffm-ff-w",
  "mt-mf.-cc-g",
  "-----------",
  "mg-hip-ho-g",
  "mg-hho-pp-d",
  "----------.",
  "df-hho-pp-h",
  "wg-pih-ho-h",
  "-----------",
  "mf-fgg-cf-f",
  "mm-wmd-ff-f",
];
const tools = {
  m: "Sawmill",
  f: "Market garden",
  t: "Windmill",
  c: "Pharmacy",
  g: "Tool shop",
  i: "Institute",
  h: "Apartments",
  o: "Brokerage",
  p: "City park",
  d: "Freight depot",
  w: "Motor works",
  "-": "Road",
};
const output = "test-results/capital-city";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, reducedMotion: "reduce" });
page.setDefaultTimeout(45000);
page.on("dialog", (d) => d.accept());
const errors = [];
page.on("pageerror", (err) => errors.push(err.message));
const click = (name) => page.getByRole("button", { name, exact: true }).click();
const photo = (name) => page.screenshot({ path: output + "/" + name + ".png" });
try {
  const input = process.argv[2] ?? "dist";
  if (URL.canParse(input)) await page.goto(input);
  else {
    // Serve the production bundle to this page directly, without opening a port.
    await page.route("https://riverside.test/**", (route) => {
      const { pathname } = new URL(route.request().url());
      if (pathname === "/api/partners") return route.fulfill({ json: { rooms: [] } });
      if (pathname === "/version.json") return route.fulfill({ status: 404 });
      return route.fulfill({ path: input + (pathname === "/game" ? "/index.html" : pathname) });
    });
    await page.goto("https://riverside.test/game");
  }
  await click("Choose a scenario");
  await page.locator(".mode-pick").last().click();
  await page.getByLabel("Founder").fill("Evelyn Reed");
  await page.getByLabel("City seed").fill("1729");
  await click("Found this city");
  await click("Pause");
  await page.locator("button.specialty").filter({ hasText: "Manufacturer" }).click();
  await click("Zoom out");
  await click("Plan layout");
  const count = await page.evaluate(
    ({ map, tools }) => {
      let count = 0;
      for (const [key, name] of Object.entries(tools)) {
        const plan = [...document.querySelectorAll(".plan")].find((b) => b.textContent.trim().startsWith(name));
        if (!plan) throw new Error(name);
        plan.click();
        for (const [y, row] of map.entries()) {
          for (const [x, token] of [...row].entries()) {
            if (token !== key) continue;
            const i = 24 * (6 + y) + 6 + x;
            const lot = document.querySelector('[data-cell="' + i + '"]');
            if (!lot) throw new Error("Missing cell " + i);
            if (!lot.getAttribute("aria-label").includes("Vacant lot")) continue;
            lot.dispatchEvent(new MouseEvent("click", { bubbles: true }));
            count++;
          }
        }
      }
      return count;
    },
    { map, tools },
  );
  assert.ok(count >= 100);
  await click("Build " + count + " · $0.00");
  await click("Hire for all sites");
  await click("Simulation speed");
  await page.getByLabel("Skip interval").fill("72s");
  await click("Skip time");
  await page.getByRole("dialog").first().waitFor({ state: "hidden" });
  await click("Landmarks");
  await photo("riverside");
  await click("Settings");
  const file = page.waitForEvent("download");
  await click("Export");
  const path = output + "/Riverside.json";
  await (await file).saveAs(path);
  const city = JSON.parse(await readFile(path, "utf8")).district;
  assert.equal(Object.keys(city.plots).length + city.roads.length, count);
  assert.equal(new Set(Object.values(city.plots).map((p) => p.kind)).size, 11);
  assert.ok(city.metro.population.riverside > 0 && city.produced > 0);
  assert.ok(city.network.wages > 0 && city.network.hauled > 0);
  assert.ok(city.blueprint.length === 0);
  const chooser = page.waitForEvent("filechooser");
  await click("Import");
  await (await chooser).setFiles(path);
  await click("Confirm");
  await page.getByText("Save imported.").waitFor();
  await page.getByRole("radio", { name: "City", exact: true }).click();
  await click("Zoom out");
  await photo("riverside-freight");
  assert.deepEqual(errors, []);
  console.log("Blueprint export and reload passed", {
    sites: count,
    roads: city.roads.length,
    population: city.metro.population.riverside,
    production: city.produced,
  });
} catch (e) {
  console.error(errors, (await page.locator("body").innerText()).slice(0, 2000));
  await photo("neighborhood-failure");
  throw e;
} finally {
  await browser.close();
}
