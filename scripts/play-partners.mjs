import { chromium, firefox } from "playwright";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { preview } from "vite";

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
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    page.setDefaultTimeout(50000);
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.stack?.slice(0, 440));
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
          ["create", "join", "act", "leave"].includes(r.request().postDataJSON()?.op),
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
async function remove() {
  if (await a.page.locator(".union-screen").isVisible()) {
    await a.tab("Team");
    a.page.once("dialog", (dialog) => dialog.accept());
    await a.button("Delete shared city").click({ timeout: 4000 });
    await a.button("Start a shared city").waitFor();
  }
}
try {
  await a.page.goto(origin + "/game");
  await a.button("Play together").click();
  await a.button("Start a shared city").waitFor();
  await a.photo("lobby");
  await a.act(() => a.button("Start a shared city").click());
  const speed = (n) => a.act(() => a.page.locator("select[aria-label='City speed']").selectOption(String(n)));
  await speed(0);
  await a.photo("start");
  await a.tab("Team");
  const code = await a.page.locator(".union-code input").inputValue();
  assert.equal(code.length, 19);
  await b.page.goto(origin + "/partners");
  await b.page.locator(".union-lobby input").fill(code);
  await b.act(() => b.button("Join").click());
  await a.synced("Blue");
  await b.tab("Team");
  assert.equal(await b.page.locator(".union-code input").count(), 0);
  assert.equal(await b.page.locator("select[aria-label='City speed']").count(), 0);
  await a.tab("Freight");
  await a.page.locator(".union-plan").filter({ hasText: "Market garden" }).click();
  await a.act(() => a.cell(274).click());
  await b.button("Lot 275 · Market garden").waitFor();
  await b.tab("Freight");
  await b.page.locator(".union-plan").filter({ hasText: "Sawmill" }).click();
  await b.act(() => b.cell(275).click());
  await b.act(() => b.page.getByRole("button", { name: /^Hire/ }).first().click());
  await b.button("Send a signal").click();
  await b.act(() => b.button("Send supplies").click());
  await a.page.locator(".union-ping").click();
  await a.synced("Sawmill");
  await a.act(() => a.button("Earn $8").click());
  await speed(4);
  await b.page.locator(".union-card.ready").first().waitFor();
  await b.act(() => b.button("Send materials").first().click());
  await a.synced("1 delivered");
  await speed(0);
  await a.photo("city");
  await b.tab("Goods");
  await b.page.setViewportSize({ width: 390, height: 844 });
  await b.photo("phone");
  assert.ok(await b.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await b.page.reload();
  await b.page.locator(".union-resume button").first().click();
  await b.button("Lot 275 · Market garden").waitFor();
  await b.tab("Projects");
  await b.synced("Exchange Tower");
  await remove();
  await b.synced("This seat is no longer available.");
  assert.deepEqual(errors, []);
  console.log("Created, joined, built, hired, signalled, shipped, resumed and retired one private city.");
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
