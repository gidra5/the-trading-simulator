import { chromium, firefox } from "playwright";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { preview } from "vite";
import { startTrading } from "./start-city.mjs";

const dir = "test-results/capital-city";
await mkdir(dir, { recursive: true });
const local = !process.argv[2]?.startsWith("https://");
const origin = local ? "http://127.0.0.1:4278" : new URL(process.argv[2]).origin;
let server, api;
if (local) {
  const { partnersServer } = await import("../server/partners/http.mjs");
  api = partnersServer(":memory:", origin);
  server = await preview({
    configFile: false,
    build: { outDir: process.argv[2] || "dist" },
    preview: { host: "127.0.0.1", port: 4278, strictPort: true },
    plugins: [
      {
        name: "city-partners-test",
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
}
const browser = await (process.env.CITY_BROWSER === "firefox" ? firefox : chromium).launch();
const errors = [];
const players = await Promise.all(
  [1440, 1120].map(async (width) => {
    const page = await browser.newPage({ viewport: { width, height: 900 }, locale: "en-US", reducedMotion: "reduce" });
    page.setDefaultTimeout(35000);
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.stack?.slice(0, 440));
    });
    page.on("response", (response) => {
      if (!response.url().endsWith("/api/partners") || response.ok()) return;
      console.error("World response", response.request().postDataJSON()?.op ?? "lobby", response.status());
    });
    page.on("requestfailed", (request) => {
      if (request.url().endsWith("/api/partners"))
        console.error("World request", request.postDataJSON()?.op ?? "lobby", request.failure()?.errorText);
    });
    const button = (name) => page.getByRole("button", { name, exact: true });
    const tab = (name) => page.getByRole("radio", { name, exact: true }).click();
    const cell = (i) => page.locator('[data-cell="' + i + '"]');
    const photo = (name) => page.screenshot({ path: dir + "/partners-" + name + ".png" });
    const synced = async (match) => page.waitForFunction((text) => document.body.innerText.includes(text), match);
    const act = async (fn) => {
      const wait = page.waitForResponse(
        (r) =>
          r.url().endsWith("/api/partners") &&
          ["open", "join", "act", "leave"].includes(r.request().postDataJSON()?.op),
      );
      const [response] = await Promise.all([wait, fn()]);
      assert.equal(response.status(), 200);
      const state = await response.json();
      assert.ok(!state.error, state.error);
      return state;
    };
    return { page, button, tab, cell, photo, synced, act };
  }),
);
const [a, b] = players;
let id;
const world = async (p) =>
  p.page.evaluate(
    async (id) =>
      (
        await (
          await fetch("/api/partners", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ op: "sync", id, version: -1 }),
          })
        ).json()
      ).city,
    id,
  );
const settle = async (p, ready) => {
  let last;
  for (let i = 0; i < 60; i++) {
    last = await world(p);
    if (last && ready(last)) return last;
    await p.page.waitForTimeout(300);
  }
  throw Error("City did not settle: " + JSON.stringify(last?.player?.actor.inventory.resources));
};
const money = async (p) => Number((await p.page.locator(".stockbar .money").innerText()).replace(/[$,]/g, ""));
const settings = async (p) => p.button("Settings").click();
const plan = async (p, name, i) => {
  await p.page.locator(".plan").filter({ hasText: name }).click();
  await p.cell(i).click();
};
async function remove() {
  if (!id) return;
  await a.page.evaluate(
    async (id) =>
      fetch("/api/partners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "leave", id }),
      }),
    id,
  );
}
try {
  await a.page.goto(origin + "/game");
  await a.button("Start working").click();
  await a.button("Work for wages").click();
  await startTrading(a.page);
  await plan(a, "Market garden", 274);
  const before = await money(a);
  await settings(a);
  await a.button("Multiplayer").click();
  await a.page.getByLabel("Your name", { exact: true }).fill("Arden");
  await a.photo("settings");
  const city = await a.act(() => a.button("Open this world").click());
  id = city.id;
  assert.equal(city.city.player.district.plots[274].kind, "farm");
  assert.equal(city.city.player.district.plots[274].paid, 32);
  await a.page.locator("#world-code").waitFor();
  const code = await a.page.locator("#world-code").inputValue();
  assert.equal(code.length, 16);
  await b.page.goto(origin + "/partners");
  const dialog = b.page.locator("dialog");
  await dialog.getByLabel("Your name", { exact: true }).fill("Morgan");
  await dialog.getByLabel("Private invite code").fill(code);
  await b.act(() => b.button("Join world").click());
  await a.synced("Morgan");
  await b.act(() => b.button("Work for wages").click());
  await b.page.locator('[data-job="papers"]').waitFor();
  assert.equal(await money(b), 0);
  assert.equal(await b.button("Pause").count(), 0);
  assert.equal(await b.page.locator(".city-map").count(), 0);
  if (local) {
    // Accept the first shift but lose the HTTP reply. The client must be
    // able to retry and learn the result without issuing another wage.
    let dropped = false;
    await b.page.route("**/api/partners", async (route) => {
      const op = route.request().postDataJSON()?.op;
      if (dropped || op !== "act") return route.continue();
      dropped = true;
      const response = await route.fetch();
      assert.equal((await response.json()).error, null);
      await route.abort("failed");
    });
  }
  await startTrading(b.page);
  await b.cell(274).click();
  await b.page.locator(".partner-site-title").getByText("Arden").waitFor();
  assert.equal((await world(b)).player.district.work.shifts.papers, 180);
  await b.photo("street");
  await b.button("Close").click();
  await plan(b, "Sawmill", 275);
  await settle(a, (w) => w.peers[0].plots[275]?.kind === "mill");
  assert.equal((await world(b)).player.district.plots[275].paid, 36);
  await a.tab("City");
  await a.cell(275).click();
  await a.page.locator(".partner-site-title").getByText("Morgan").waitFor();
  await a.tab("Neighbors");
  await a.button("Post an offer").click();
  const units = a.page.getByLabel("Units", { exact: true });
  await units.fill("1.5");
  assert.ok(await a.button("Offer supply").isDisabled());
  assert.equal(await a.page.locator(".neighbors-page .button-primary").count(), 0);
  assert.match(await a.page.locator(".contract-form .contract-meta b").innerText(), /\$0\.00/);
  await units.fill("1");
  await a.page.getByLabel("Price per unit ($)", { exact: true }).fill("0.25");
  await a.button("Offer supply").click();
  await b.cell(274).click();
  await b.button("View contracts").click();
  await b.button("Show all").waitFor();
  assert.equal(await b.button("Buy now").count(), 0);
  await b.tab("Receipts · 0");
  await b.page.evaluate(() => {
    window.dispatchEvent(new CustomEvent("open-neighbors", { detail: { seat: "red", at: 274 } }));
  });
  assert.ok(await b.page.getByRole("radio", { name: "Offers · 0" }).isChecked());
  await b.button("Show all").click();
  await b.button("Buy now").waitFor();
  await b.photo("contract");
  const reply = b.page.locator(".contract-reply");
  const price = reply.getByLabel("Price per unit ($)", { exact: true });
  await b.button("Counteroffer").click();
  await price.fill("");
  assert.ok(await b.button("Send bid").isDisabled());
  await price.fill("0.20");
  // The guest's 180 shifts unlocked Freight. Learn keeps priority while the bid is editable.
  assert.ok(await b.button("Send bid").isEnabled());
  assert.deepEqual(await b.page.locator(".workspace .button-primary:visible").allInnerTexts(), ["Learn"]);
  await b.act(() => b.button("Send bid").click());
  await b.button("Withdraw bid").waitFor();
  await b.button("Counteroffer").click();
  await price.fill("0.20");
  assert.ok(await b.button("Send bid").isDisabled());
  assert.equal(await b.page.locator(".neighbors-page .button-primary").count(), 0);
  await reply.getByRole("button", { name: "Cancel", exact: true }).click();
  const payment = await b.act(() => b.button("Buy now").click());
  assert.equal(payment.city.contracts.history[0].paid, 25);
  const final = await settle(a, (w) => w.contracts.history.length === 1);
  assert.equal(final.contracts.history[0].paid, 25);
  await b.page.setViewportSize({ width: 390, height: 844 });
  await b.photo("phone");
  assert.ok(await b.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await b.page.setViewportSize({ width: 1120, height: 900 });
  await b.page.reload();
  await b.button("Play together").click();
  let interrupted = false;
  if (local) {
    await b.page.route("**/api/partners", async (route) => {
      const request = route.request();
      if (interrupted || request.postDataJSON()?.op !== "sync") return route.fallback();
      interrupted = true;
      await route.fulfill({ status: 503, json: {} });
    });
  }
  await b.page.getByRole("button", { name: /^Resume Arden/ }).click();
  await b.page.locator(".city-map").waitFor();
  if (local) assert.ok(interrupted, "Resume recovered from a temporary service failure");
  assert.equal((await world(b)).player.district.plots[275].kind, "mill");
  await settings(a);
  await a.button("Return to solo").click();
  await a.button("Solo").waitFor();
  assert.equal(await money(a), before);
  await a.tab("City");
  await a.button("Lot 276 · Vacant lot").waitFor();
  if (local) {
    // The guest can receive the previous break deadline with a newer city clock.
    await b.page.route("**/api/partners", async (route) => {
      if (route.request().postDataJSON()?.op !== "sync") return route.fallback();
      const reply = await (await route.fetch()).json();
      if (reply.city) reply.city.breakUntil = reply.city.player.time.time - 1000;
      await route.fulfill({ json: reply });
    });
    await b.page.getByText("The city keeps running. Back in 0s.").waitFor();
  }
  await remove();
  id = null;
  assert.deepEqual(errors, []);
  console.log(
    "Opened an existing career, joined at zero, built neighboring businesses, traded, resumed and returned to an unchanged solo city.",
  );
} catch (e) {
  console.error(
    await Promise.all(
      players.map(async (p) =>
        (await p.page.locator("body").innerText()).slice(0, 650).replace(/[0-9A-F]{4}(-[0-9A-F]{4}){3}/g, "[private]"),
      ),
    ),
  );
  await Promise.all(players.map((p, i) => p.photo("failure" + i))).catch(() => {});
  await remove().catch(() => {});
  throw e;
} finally {
  await browser.close();
  if (server) await server.close();
  if (api) api.close();
}
