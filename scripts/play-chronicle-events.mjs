import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { partnersServer } from "../server/partners/http.mjs";
import { controls } from "./career-controls.mjs";
import { startCity } from "./start-city.mjs";

const output = "test-results/capital-city/chronicle";
await mkdir(output, { recursive: true });
const origin = "http://127.0.0.1:4307";
const api = partnersServer(":memory:", origin, () => 10000);
const server = await preview({
  configFile: false,
  build: { outDir: process.argv[2] ?? "dist" },
  preview: { host: "127.0.0.1", port: 4307, strictPort: true },
  plugins: [
    {
      name: "chronicle",
      configurePreviewServer(s) {
        s.middlewares.use((req, res, next) => {
          if (req.url !== "/api/partners") return next();
          req.headers["x-game-address"] = "127.0.0.1";
          api.emit("request", req, res);
        });
      },
    },
  ],
});
const browser = await chromium.launch();
const errors = [];
const pages = [];
async function open() {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    locale: "en-US",
    reducedMotion: "reduce",
  });
  pages.push(page);
  page.on("pageerror", (error) => {
    errors.push(error.message);
    console.error(error.stack);
  });
  page.setDefaultTimeout(25000);
  await page.goto(origin + "/game");
  return page;
}
async function shot(page, selector, name) {
  const panel = page.locator(selector);
  await panel.evaluate((el) => el.scrollIntoView({ block: "center" }));
  assert.ok(
    await panel.evaluate(
      (el) => el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth,
    ),
    name + " overflow",
  );
  await page.screenshot({ path: output + "/" + name + ".png" });
}
async function founder() {
  const page = await open();
  const post = async (data) =>
    page.evaluate(async (data) => {
      const response = await fetch(
        "/api/partners",
        data ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) } : {},
      );
      const result = await response.json();
      if (!response.ok || result.error) throw Error(result.error ?? response.status);
      return result;
    }, data);
  await post(null);
  return { ...controls(page), post };
}
try {
  const page = await open();
  const { click, tab, skip } = controls(page);
  await startCity(page);
  await click("Pause");
  await tab("Career");
  for (const name of ["Engineering", "Science", "Management"]) await click("Queue " + name);
  const rows = page.locator('.career [draggable="true"]');
  await rows.first().locator("svg").first().dragTo(rows.last());
  assert.deepEqual(await rows.locator(":scope > span").allTextContents(), ["Science", "Management", "Engineering"]);
  for (const name of ["Science", "Management", "Engineering"])
    await rows.getByRole("button", { name: "Remove " + name + " from scheduled nodes queue" }).click();
  console.log("Reordered three scheduled licenses by drag and drop.");
  await tab("City");
  await page.locator(".plan").filter({ hasText: "Market garden" }).click();
  await click("Lot 275 · Vacant lot");
  await skip(24);
  await click("Deliver");
  await skip(36);
  await page.locator(".manifest").first().getByRole("button", { name: "Deliver" }).click();
  await skip(84);
  await click("City wire");
  const event = page.locator(".civic-event");
  const title = await event.locator("h2").innerText();
  const choice = event.locator("button:enabled").first();
  const decision = await choice.locator("b").innerText();
  await shot(page, ".civic-event", "event");
  await choice.click();
  await event.waitFor({ state: "detached" });
  await click("Settings");
  const chronicle = page.locator(".chronicle");
  await chronicle.getByText(title + " · " + decision, { exact: true }).waitFor();
  assert.equal(await chronicle.locator("svg polyline").count(), 4);
  await shot(page, ".chronicle", "chronicle");
  console.log(title, decision, "and four charts verified.");
  await page.goto(origin + "/ui-kit");
  const button = page.getByRole("button", { name: "With tooltip" });
  await button.hover();
  const hint = () => button.evaluate((el) => getComputedStyle(el, "::after").content);
  assert.match(await hint(), /Shown on hover/);
  await page.mouse.move(0, 0);
  await page.getByRole("button", { name: "Secondary", exact: true }).focus();
  await page.keyboard.press("Tab");
  assert.match(await hint(), /keyboard focus/);
  console.log("Hover and keyboard tooltip verified.");
  const a = await founder(),
    b = await founder();
  const { id, code } = await a.post({ op: "open", name: "Nora", snapshot: null });
  await b.post({ op: "join", code, name: "Cam" });
  for (const player of [a, b]) {
    const commands = Array(40).fill({ group: "office", method: "shift", args: ["papers"] });
    for (let i = 0; i < 4; i++) await player.post({ op: "act", id, action: { kind: "commands", commands } });
    await player.post({
      op: "act",
      id,
      action: {
        kind: "commands",
        commands: [
          { group: "progression", method: "advanceFrontier", args: ["Entrepreneur"] },
          { group: "district", method: "build", args: [player === a ? 274 : 277, "farm"] },
          { group: "district", method: "dispatch", args: ["orchard:0:0"] },
        ],
      },
    });
    await player.click("Play together");
    await player.page.getByRole("button", { name: /^Resume Nora/ }).click();
    await player.tab("Neighbors");
    await player.page.locator(".gazette").waitFor();
  }
  await a.click("Propose for $60");
  await b.click("Pledge $60");
  const note = "Canal funded. Send the next freight run.";
  await b.page.getByLabel("Founder Dispatch Notes", { exact: true }).fill(note);
  await b.click("Post note");
  for (const player of [a, b]) {
    const gazette = player.page.locator(".gazette");
    await gazette.getByText("Funded · 24 cycles left").waitFor();
    await gazette.getByText(note, { exact: false }).waitFor();
    assert.deepEqual(await gazette.locator("tbody tr td:first-of-type").allTextContents(), ["$55.00", "$55.00"]);
    assert.deepEqual((await gazette.locator("tbody .contract-badge").allTextContents()).sort(), ["Cam", "Nora"]);
  }
  await shot(a.page, ".gazette", "gazette");
  await b.page.setViewportSize({ width: 390, height: 844 });
  await shot(b.page, ".gazette", "phone");
  assert.deepEqual(errors, []);
  console.log("Two founders, canal, standings and note verified. No page errors or horizontal overflow.");
} catch (error) {
  for (const p of pages) console.error((await p.locator("body").innerText()).slice(0, 1800));
  throw error;
} finally {
  await browser.close();
  await server.close();
  api.close();
}
