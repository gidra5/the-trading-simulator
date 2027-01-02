import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { trainRoom } from "../server/partners/fixtures.mjs";
import { chromium } from "playwright";
import { preview } from "vite";
import { partnersServer } from "../server/partners/http.mjs";
import { worldId } from "../src/economy/world.ts";

const origin = "http://127.0.0.1:4297";
let now = 10000;
const folder = await mkdtemp(join(tmpdir(), "contracts-"));
const database = join(folder, "room.db");
const api = partnersServer(database, origin, () => now);

const server = await preview({
  configFile: false,
  build: { outDir: process.argv[2] || "dist" },
  preview: { host: "127.0.0.1", port: 4297, strictPort: true },
  plugins: [
    {
      name: "contracts-playtest",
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
const dst = "test-results/capital-city/contracts";
await mkdir(dst, { recursive: true });
const founder = async (width) => {
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(90000);
  page.setDefaultNavigationTimeout(120000);

  page.on("pageerror", (error) => {
    console.error(error.stack?.slice(0, 800));
    errors.push(error.message);
  });
  const tab = (name) => page.getByRole("radio", { name, exact: true }).click();
  const click = (name) => page.getByRole("button", { name, exact: true }).click();
  const screenshot = (name) => page.screenshot({ path: dst + "/" + name + ".png" });
  const post = async (data) => {
    const body = await page.evaluate(async (data) => {
      const response = await fetch(
        "/api/partners",
        data ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) } : {},
      );
      if (!response.ok) throw Error("Server returned " + response.status);
      return response.json();
    }, data);
    assert.ok(!body.error, body.error + " " + JSON.stringify(data)?.slice(0, 140));
    return body;
  };
  const submit = async (name) => {
    const result = page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/partners") &&
        r.request().method() === "POST" &&
        r.request().postDataJSON()?.action?.kind === "deal",
    );
    console.log("Submit", name);
    await click(name);
    const body = await (await result).json();
    assert.ok(!body.error, name + " " + body.error);
    return body.city;
  };
  await page.goto(origin + "/game");
  await post(null);
  return { page, tab, click, screenshot, post, submit };
};
const [a, b] = await Promise.all([founder(1440), founder(1120)]);
try {
  // Set up two firms with regular game actions on a disposable room. The
  // shared clock stays fixed until both browser contexts have made a choice.
  const { id, code } = await a.post({ op: "open", name: "Nora", snapshot: null });
  await b.post({ op: "join", code, name: "Cam" });
  trainRoom(database, id, {
    red: ["Staffing", "Teaching", "Library", "Metalwork"],
    blue: ["Staffing", "Neighbors", "Clinics", "Library", "Engineering"],
  });
  const work = (p, ...commands) => p.post({ op: "act", id, action: { kind: "commands", commands } });
  const sync = (p) => p.post({ op: "sync", id });
  const step = async () => {
    now += 3000;
    await sync(a);
    now += 3000;
    return (await sync(b)).city;
  };
  const shift = { group: "office", method: "shift", args: ["papers"] };
  const build = (at, kind) => ({ group: "district", method: "build", args: [at, kind] });
  for (const p of [a, b]) await work(p, ...Array(36).fill(shift), p === a ? build(274, "farm") : build(277, "mill"));
  for (let i = 0; i < 4; i++) await work(b, ...Array(35).fill(shift));
  await step();
  await step();
  for (const p of [a, b]) await work(p, { group: "district", method: "dispatch", args: ["orchard:0:0"] });
  await work(a, build(275, "mill"));
  await work(b, build(276, "clinic"), { group: "logistics", method: "employ", args: [276] });
  for (const p of [a, b]) {
    console.log("Enter room from title screen");
    await p.click("Play together");
    await p.page.getByRole("button", { name: /^Resume Nora/ }).click();
    await p.tab("Neighbors");
    await p.page.locator(".contract-board").waitFor();
  }
  await a.click("Post an offer");
  await a.tab("Hire");
  await a.page.getByLabel("Pay per batch ($)", { exact: true }).fill("1.70");
  await a.submit("List vacancy");
  await b.click("Counteroffer");
  await b.page.getByLabel("Pay per batch ($)", { exact: true }).fill("1.85");
  await b.submit("Send bid");
  await a.page.getByRole("button", { name: "Accept bid" }).waitFor();
  await a.screenshot("bid");
  await a.submit("Accept bid");
  await b.tab("Work");
  await b.page.getByText("Working for Nora", { exact: true }).waitFor();
  assert.equal(await b.page.locator("[data-job]").count(), 0);
  await b.screenshot("employee");
  await b.tab("Neighbors");
  await b.click("Post an offer");
  await b.tab("Buy");
  await b.page.getByRole("combobox", { name: /^Deliver to/ }).selectOption("276");
  await b.page.getByLabel("Units", { exact: true }).fill("18");
  await b.page.getByLabel("Price per unit ($)", { exact: true }).fill("2");
  await b.submit("Request supplies");
  await a.page.getByRole("combobox", { name: /^Supply from/ }).selectOption("274");
  await a.submit("Connect workshops");
  await a.page.getByRole("radio", { name: /^Under contract/ }).click();
  const first = await step();
  assert.equal(first.contracts.loads[0].trip.destination, 276);
  await a.page.locator(".contract-trucks summary").click();
  await a.screenshot("on-the-road");
  const arrived = await step();
  assert.equal(arrived.contracts.offers.find((o) => o.side === "hire").paid, 185);
  assert.ok(arrived.player.district.network.shops[276].input.Food > 0);
  const running = await step();
  assert.equal(running.player.district.network.shops[276].batches, 1);
  await b.page.setViewportSize({ width: 390, height: 844 });
  await b.page.getByRole("radio", { name: /^Under contract/ }).click();
  await b.page
    .getByText(/2 \/ 8 .*3\.70 paid/)
    .first()
    .waitFor();
  await b.screenshot("phone");
  assert.ok(await b.page.locator(".contract-board").evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  await b.tab("Work");
  await b.submit("End contract");
  await b.page.locator('[data-job="papers"]').waitFor();
  await a.page
    .locator(".contract-note")
    .filter({ hasText: "Wanted" })
    .getByRole("button", { name: "End contract" })
    .click();
  await a.page.getByRole("radio", { name: /^Receipts · 2/ }).click();
  await a.screenshot("receipts");
  const finished = await step();
  assert.equal(finished.contracts.loads.length, 0);
  assert.equal(finished.contracts.offers.length, 0);
  assert.equal(finished.contracts.history.length, 2);
  // Earn study points at the library and engineering points at the desk.
  const lesson = { group: "office", method: "shift", args: ["library"] };
  const course = (method, subject) => ({ group: "district", method, args: [subject] });
  for (const p of [a, b]) {
    for (let i = 0; i < (p === a ? 4 : 18); i++) await work(p, ...Array(36).fill(lesson));
  }
  const develop = async (p, tech) => {
    for (let i = 0; i < 25; i++) {
      await step();
      const { city } = await work(p, course("calculate", tech), course("learn", tech));
      if (city.player.district.academy.tech.includes(tech)) return;
    }
    throw Error("Did not develop " + tech);
  };
  await develop(a, "apprentices");
  await develop(a, "library");
  const published = await work(
    a,
    course("publish", "apprentices"),
    course("analyze", "physics"),
    course("write", { tree: "science", id: "physics" }),
    course("write", { tree: "skill", id: "Metalwork" }),
  );
  const cash = (city) => city.player.actor.inventory.resources.Money;
  const before = cash((await sync(b)).city);
  await b.tab("Neighbors");
  const exchange = b.page.locator(".contract-library");
  await exchange.locator("summary").click();
  await b.screenshot("bookshop");
  let total = 0;
  for (const [tree, id, price] of [
    ["engineering", "apprentices", 36],
    ["science", "physics", 32],
    ["skill", "Metalwork", 120],
  ]) {
    for (const lesson of [false, true]) {
      const field = lesson ? "Live lesson and instructor" : "Publication and seller";
      await exchange.getByLabel(field).selectOption("red/" + tree + "/" + id);
      const fee = price * (lesson ? 2 : 1);
      const city = await b.submit((lesson ? "Take lesson" : "Buy copy") + " · $" + fee.toFixed(2));
      const { academy } = city.player.district;
      assert.ok(academy[lesson ? "lessons" : "references"][tree].includes(id));
      assert.ok(![...academy.tech, ...academy.theories, ...city.player.actor.progression.completed].includes(id));
      assert.equal(city.contracts.history[0].paid, fee * 100);
      total += fee;
    }
  }
  assert.ok(Math.abs(before - cash((await sync(b)).city) - total) < 1e-6);
  assert.ok(Math.abs(cash((await sync(a)).city) - cash(published.city) - total) < 1e-6);
  assert.ok(await exchange.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  console.log("Both founders reconciled six exchanges worth $" + total);
  // Cam's new pharmacy is one block from a remote station. Verify the
  // licensing prompt before researching the missing technology, then watch
  // the paid load change vehicles on the journey to the pharmacy.
  const remote = worldId(-367, -373);
  for (let i = 0; i < 3; i++) await work(b, ...Array(36).fill(shift));
  await work(b, build(remote, "clinic"));
  await a.tab("Neighbors");
  await a.page.getByRole("radio", { name: /^Offers/ }).click();
  await a.click("Post an offer");
  await a.page.getByRole("combobox", { name: /^Supply from/ }).selectOption("274");
  await a.page.getByLabel("Units", { exact: true }).fill("3");
  await a.page.getByLabel("Price per unit ($)", { exact: true }).fill("2");
  await a.submit("Offer supply");
  await b.page.getByRole("combobox", { name: /^Deliver to/ }).selectOption(String(remote));
  await b.page.getByText(/This route exceeds 192 blocks/).waitFor();
  assert.ok(await b.page.getByRole("button", { name: "Connect workshops" }).isDisabled());
  await develop(b, "machining");
  await develop(b, "switchyard");
  await b.page.getByText(/cycles by train plus local delivery/).waitFor();
  await b.submit("Connect workshops");
  const loading = await step();
  assert.equal(loading.contracts.loads[0].trip.kind, "transfer");
  const traffic = b.page.locator(".contract-trucks:not(.contract-library)");
  await traffic.locator("summary").click();
  await traffic.getByText(/To the station/).waitFor();
  let state = await step();
  for (let i = 0; i < 3 && state.contracts.loads[0].trip.kind === "transfer"; i++) state = await step();
  assert.equal(state.contracts.loads[0].trip.kind, "rail");
  await traffic.getByText(/By train/).waitFor();
  await b.screenshot("rail");
  for (let i = 0; i < 12 && state.contracts.loads.length; i++) state = await step();
  assert.equal(state.contracts.loads.length, 0);
  assert.equal(state.player.district.network.shops[remote].input.Food, 3);
  assert.equal(state.contracts.history[0].paid, 600);
  console.log("The rail connection opened after research and delivered three food to the distant pharmacy for $6.");
  assert.deepEqual(errors, []);
  console.log(JSON.stringify(finished.contracts.history));
} catch (error) {
  for (const [i, p] of [a, b].entries()) {
    console.error((await p.page.locator("body").innerText()).slice(0, 1200));
    await p.screenshot("failed-" + i);
  }
  throw error;
} finally {
  await browser.close();
  await server.close();
  api.close();
  await rm(folder, { recursive: true, force: true });
}
