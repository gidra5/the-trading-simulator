import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";
import { partnersServer } from "../server/partners/http.mjs";

const origin = "http://127.0.0.1:4297";
let now = 10000;
const api = partnersServer(":memory:", origin, () => now);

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
  page.setDefaultTimeout(16000);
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
  for (const p of [a, b])
    await work(
      p,
      ...Array(10).fill(shift),
      { group: "progression", method: "advanceFrontier", args: ["Entrepreneur"] },
      p === a ? build(274, "farm") : build(277, "mill"),
    );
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
  // The same companies can now publish and learn from each other.
  const lesson = { group: "office", method: "shift", args: ["library"] };
  const science = { group: "progression", method: "advanceFrontier", args: ["Science"] };
  const course = (method, tech) => ({ group: "district", method, args: [tech] });
  for (const p of [a, b]) {
    for (let i = 0; i < 4; i++) await work(p, ...Array(36).fill(lesson));
    await work(p, science);
  }
  const published = await work(
    a,
    course("learn", "apprentices"),
    course("learn", "library"),
    course("publish", "apprentices"),
  );
  const cash = (city) => city.player.actor.inventory.resources.Money;
  const before = cash((await sync(b)).city);
  await b.tab("Neighbors");
  await b.page.locator(".contract-library summary").click();
  await b.screenshot("bookshop");
  const lessonTaken = await b.submit("Learn now · $36.00");
  assert.ok(lessonTaken.player.district.academy.tech.includes("apprentices"));
  assert.equal(lessonTaken.contracts.history[0].paid, 3600);
  assert.ok(Math.abs(before - cash(lessonTaken) - 36) < 1e-6);
  assert.ok(Math.abs(cash((await sync(a)).city) - cash(published.city) - 36) < 1e-6);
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
}
