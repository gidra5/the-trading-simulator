import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { preview } from "vite";
import { controls } from "./career-controls.mjs";
import { startTrading } from "./start-city.mjs";

const dir = "test-results/capital-city/p2p";
await mkdir(dir, { recursive: true });
const server = await preview({
  configFile: false,
  build: { outDir: process.argv[2] || "dist" },
  preview: { host: "127.0.0.1", port: 4298, strictPort: true },
});
const browser = await chromium.launch();
const errors = [];
async function player(url) {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    locale: "en-US",
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(35000);
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.stack);
  });
  const file = url.startsWith("file:");
  let serverLobby = false;
  page.on("request", (r) => {
    if (new URL(r.url()).pathname !== "/api/partners") return;
    if (!serverLobby || r.method() !== "GET") errors.push(r.url());
    serverLobby = false;
  });
  if (!file) await page.route("**/api/partners", (route) => route.fulfill({ json: { rooms: [] } }));
  const { button, click, tab } = controls(page);
  const field = (name) => page.getByLabel(name, { exact: true });
  const signal = async (label) => {
    const code = field(label);
    const value = await code.inputValue();
    assert.match(value, /^CC1:/);
    if (file) {
      // Offline browsers may deny clipboard access. The matching field must be selected for manual copy.
      await page.evaluate(() => {
        Object.defineProperty(navigator, "clipboard", { value: undefined });
      });
      await click("Copy code");
      assert.ok(await code.evaluate((e) => e.selectionStart === 0 && e.selectionEnd === e.value.length));
    }
    return value;
  };
  const text = (value) => page.getByText(value, { exact: true }).first().waitFor();
  const photo = async (name) => {
    assert.ok(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          [...document.querySelectorAll("[data-dialog-content], .game-shell section")].every(
            (e) => e.scrollWidth <= e.clientWidth + 1,
          ),
      ),
      name,
    );
    await page.screenshot({ path: dir + "/" + name + ".png" });
  };
  const lobby = async () => {
    serverLobby = !file;
    await click("Play together");
    if (file) assert.ok(await page.getByRole("radio", { name: "Direct (P2P)" }).isChecked());
    else await tab("Direct (P2P)");
    serverLobby = false;
    await button("Host a fresh world").waitFor();
  };
  const cell = (i) => page.locator('[data-cell="' + i + '"]');
  async function build(name, i, cost) {
    await startTrading(page);
    const plan = page.locator(".plan").filter({ hasText: name });
    assert.equal(await plan.locator("b").innerText(), "$" + cost.toFixed(2));
    await plan.click();
    await cell(i).click();
    await page.locator(`[data-cell="${i}"][aria-label*="${name}"]`).waitFor();
  }
  await page.goto(url);
  await lobby();
  return { page, button, click, tab, field, signal, text, photo, lobby, cell, build };
}

async function connect(a, b, photo) {
  await a.click("Invite guest");
  const offer = await a.signal("Host invite code");
  if (photo) await a.photo("host-invite");
  await b.field("Your name").last().fill("Morgan");
  await b.field("Host invite code").fill(offer);
  await b.click("Create reply code");
  const reply = await b.signal("Your reply code");
  await a.field("Guest reply code").fill(reply);
  await a.click("Connect guest");
  await a.text("Morgan · Blue");
}
async function checkConnection(a, b) {
  for (const p of [a, b]) await p.button("P2P · 2/4").waitFor();
  assert.equal(await a.button("P2P · 2/4").getAttribute("title"), "Hosted in this browser");
  assert.equal(await b.button("P2P · 2/4").getAttribute("title"), "Connected to host");
}

async function walkthrough(url, web) {
  const [a, b] = await Promise.all([player(url), player(url)]);
  try {
    await a.field("Your name").first().fill("Arden");
    if (web) await a.photo("lobby");
    await a.click("Host a fresh world");
    await connect(a, b, web);
    await a.click("Choose a path");
    for (const p of [a, b]) await p.click("Work for wages");
    await checkConnection(a, b);
    console.log("Connected", web ? "web" : "file://");
    if (!web) {
      await a.click("Settings");
      await a.click("Remove Morgan");
      await a.click("Confirm");
      await b.button("Start working").waitFor();
      await a.button("P2P · 1/4").waitFor();
      await a.click("Delete hosted city");
      await a.click("Confirm");
      await a.lobby();
      assert.equal(await a.button("Resume hosted world").count(), 0);
      await a.page.keyboard.press("Escape");
      await a.click("Start working");
      await a.click("Work for wages");
      const shift = a.page.locator('[data-job="papers"] button').last();
      const money = () => a.page.locator(".stockbar .money").innerText();
      await shift.click();
      const solo = await money();
      await a.click("Settings");
      await a.click("Multiplayer");
      await a.click("Host this world");
      await a.button("P2P · 1/4").waitFor();
      assert.equal(await money(), solo);
      await a.tab("Work");
      await shift.click();
      assert.notEqual(await money(), solo);
      await a.click("Settings");
      await a.click("Return to solo");
      await a.button("Solo").waitFor();
      assert.equal(await money(), solo);
      await a.page.reload();
      await a.button("Solo").waitFor();
      assert.equal(await money(), solo);
      console.log("Removed a guest, deleted a city, hosted an existing career and preserved its solo save.");
      return;
    }
    await a.build("Market garden", 274, 32);
    await b.build("Sawmill", 275, 36);
    for (const [p, i, owner] of [
      [a, 275, "Morgan"],
      [b, 274, "Arden"],
    ]) {
      await p.page.locator(`[data-cell="${i}"][data-owner="${owner}"]`).waitFor();
      await p.cell(i).click();
      await p.page.locator(".partner-site-title").getByText(owner).waitFor();
      await p.click("Close");
      await p.tab("Neighbors");
    }
    await a.click("Post an offer");
    await a.field("Units").fill("1");
    await a.field("Price per unit ($)").fill("0.25");
    await a.click("Offer supply");
    await b.click("Buy now");
    for (const [p, owner] of [
      [a, "Morgan"],
      [b, "Arden"],
    ]) {
      await p.tab("Receipts · 1");
      await p.page.locator(".contract-board").getByText(owner, { exact: false }).first().waitFor();
    }
    await a.click("Settings");
    await a.page.locator('[role="status"]').filter({ hasText: "paid" }).waitFor({ state: "hidden" });
    await a.photo("connected");
    await a.page.setViewportSize({ width: 390, height: 844 });
    await a.photo("phone");
    await a.page.setViewportSize({ width: 1440, height: 900 });
    await b.click("Settings");
    await b.click("Return to solo");
    await a.text("Away");
    await b.lobby();
    await connect(a, b, false);
    await checkConnection(a, b);
    await b.tab("City");
    await b.page.locator('[data-cell="275"][aria-label*="Sawmill"]').waitFor();
    await a.click("Return to solo");
    const disconnected = b.page.getByRole("dialog").getByRole("button", { name: "Return to solo" });
    await disconnected.waitFor();
    assert.ok(await disconnected.evaluate((button) => button.matches(".button-primary:enabled")));
    await disconnected.click();
    await b.button("Start working").waitFor();
    await a.page.reload();
    await a.lobby();
    await a.click("Resume hosted world");
    await a.text("Morgan · Blue");
    await a.text("Away");
    await a.tab("City");
    await a.page.locator('[data-cell="274"][aria-label*="Market garden"]').waitFor();
    console.log("Built, traded, reconnected to blue, restored both solo games and resumed the hosted city.");
  } catch (e) {
    for (const [index, p] of [a, b].entries()) {
      console.error((await p.page.locator("body").innerText()).slice(0, 1250));
      await p.page.screenshot({ path: dir + "/failure-" + index + ".png" });
    }
    throw e;
  } finally {
    await Promise.all([a.page.close(), b.page.close()]);
  }
}
try {
  await walkthrough("http://127.0.0.1:4298/game", true);
  await walkthrough(pathToFileURL("release/Capital City.html").href, false);
  assert.deepEqual(errors, []);
  console.log("No page errors or /api/partners requests during Direct P2P or file:// play.");
} finally {
  await browser.close();
  await server.close();
}
