import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { controls } from "./career-controls.mjs";

const output = "test-results/capital-city/milestone13";
await mkdir(output, { recursive: true });
const server = await preview({
  configFile: false,
  build: { outDir: "dist" },
  preview: { host: "127.0.0.1", port: 4327, strictPort: true },
});
const browser = await chromium.launch();
const desktop = { width: 1440, height: 1060 };
const phone = { width: 390, height: 844 };
const page = await browser.newPage({ viewport: desktop, locale: "en-US", reducedMotion: "reduce" });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
page.setDefaultTimeout(20000);
const { click, tab, skip } = controls(page);
const check = async () => {
  const overflow = await page.evaluate(() =>
    [
      document.documentElement,
      ...document.querySelectorAll(
        ".workspace, .workspace > main, .workspace > aside, .exchange-floor, .exchange-macro, .market-hall, .auction-lot, .lot-copy, .edition-release, .edition-showcase, .edition-options",
      ),
    ]
      .filter((el) => el.scrollWidth > el.clientWidth)
      .map((el) => [el.className, el.clientWidth, el.scrollWidth]),
  );
  assert.deepEqual(overflow, []);
  assert.deepEqual(errors, []);
};
const photo = async (target, name) => {
  await page.mouse.move(0, 0);
  await page.locator(target).evaluate((el) => el.scrollIntoView({ block: "start" }));
  await check();
  await page.screenshot({ path: output + "/" + name + ".png", animations: "disabled" });
};
try {
  await page.goto("http://127.0.0.1:4327/game");
  await click("Choose a scenario");
  await page.locator(".mode-pick").last().click();
  await page.getByLabel("City seed").fill("17");
  await click("Found this city");
  await click("Pause");
  await tab("Career");
  await click("Learn Trading · $12.00");
  await tab("Exchange");
  await skip(100);
  await click("Settings");
  const download = page.waitForEvent("download");
  await click("Export");
  const save = JSON.parse(await readFile(await (await download).path(), "utf8"));
  assert.ok(save.time.time >= 100000);
  // Import a mid-career collection through the game's validator. Keep the
  // live tape, order book, RNG and simulation state from the run above.
  const { district, actor } = save;
  district.sentiment = 0.08;
  district.league.round = 2;
  actor.inventory.circulation.printed += 600;
  district.council.treasury += 600;
  Object.assign(actor.inventory.resources, { Food: 24, Medicine: 8, Commodities: 24, Tools: 14, Engines: 4 });
  district.fabrication.revenue = 2400;
  Object.assign(district.fabrication.brand, { serial: 3, loyalty: 3, soldOut: ["bread", "blanket", "weekly"] });
  district.fabrication.lots.bread = { units: 6, made: 12, grade: 115 };
  const chooser = page.waitForEvent("filechooser");
  await click("Import");
  await (
    await chooser
  ).setFiles({ name: "Showcase.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(save)) });
  await click("Confirm");
  await page.getByText("Save imported.").waitFor();
  await tab("Exchange");
  const macro = page.locator(".exchange-macro");
  for (const text of ["Freight +8%", "Fair medals +2%", "Inflation -3%"])
    await macro.getByText(text, { exact: true }).waitFor();
  assert.match(await macro.innerText(), /Net \+7%/);
  assert.equal(await macro.locator("span[title]").count(), 3);
  await click("Show order book histogram");
  await page.waitForFunction(() => document.querySelectorAll(".exchange-floor canvas")[1]?.clientWidth > 50);
  // Count separately drawn up and down candles on the actual chart.
  const canvas = page.locator(".exchange-floor canvas").first();
  const bars = await canvas.evaluate((el) => {
    const ctx = document.createElement("canvas");
    ctx.width = el.width;
    ctx.height = el.height;
    const c = ctx.getContext("2d");
    c.drawImage(el, 0, 0);
    const { data } = c.getImageData(0, 0, ctx.width, ctx.height);
    const counts = [0, 0];
    let last = 0;
    for (let x = 0; x < ctx.width; x++) {
      let color = 0;
      for (let y = 0; y < ctx.height; y++) {
        const i = (y * ctx.width + x) * 4;
        if (data[i + 1] > 160 && data[i + 1] > data[i] * 2) color = 1;
        if (data[i] > 190 && data[i + 1] < 130) color = 2;
      }
      if (color && color !== last) counts[color - 1]++;
      last = color;
    }
    return counts;
  });
  assert.ok(
    bars.every((n) => n > 3),
    JSON.stringify(bars),
  );
  await photo(".exchange-floor", "exchange-macro");
  await page.setViewportSize(phone);
  await photo(".exchange-floor", "phone");
  await page.setViewportSize(desktop);
  await tab("Goods");
  await tab("Market Hall");
  const hall = page.locator(".market-hall");
  await hall.getByText(/Collector Patronage/).waitFor();
  assert.deepEqual(await hall.locator(".lot-poster").evaluateAll((els) => els.map((el) => el.dataset.product)), [
    "radio",
    "tonic",
    "chronometer",
    "express",
    "pullman",
  ]);
  await hall.getByText(/Reserve price/).click();
  assert.ok(await hall.getByRole("checkbox", { name: /Reserve price/ }).isChecked());
  await photo(".market-hall", "market-hall");
  await page.setViewportSize(phone);
  await photo(".market-hall", "phone-hall");
  await click("Craft & list Regent Chronometer");
  await hall.getByText(/^Reserve \$/).waitFor();
  await check();
  await page.setViewportSize(desktop);
  await tab("Crafting");
  await tab("Workshop");
  await click("Limited editions · Plan release #4");
  const desk = page.locator(".edition-release");
  await desk.getByText("Collector Showcase").waitFor();
  assert.equal(await desk.locator("select option").count(), 10);
  assert.equal(await desk.locator(".edition-showcase li").count(), 10);
  assert.equal(await desk.locator(".edition-showcase li.met").count(), 3);
  await photo(".edition-release", "editions-showcase");
  await page.setViewportSize(phone);
  await check();
  console.log(
    "Verified signed city pressures,",
    bars,
    "up/down candles, histogram, five lots, reserve, patronage and ten signatures at 1440px and 390px.",
  );
} catch (error) {
  console.error(errors, (await page.locator("body").innerText()).slice(0, 1600));
  await page.screenshot({ path: output + "/failure.png" });
  throw error;
} finally {
  await browser.close();
  await server.close();
}
