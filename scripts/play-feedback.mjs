import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const url = new URL(process.argv[2] ?? "http://127.0.0.1:4211/game");
const real = process.argv.includes("--api");
if (real)
  assert.ok(
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname),
    "Only post test feedback to a local test server",
  );
const output = "test-results/capital-city/feedback";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: "en-US" });
page.setDefaultTimeout(30000);
page.setDefaultNavigationTimeout(120000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const button = (name) => page.getByRole("button", { name, exact: true });
const click = (name) => button(name).click();
const tab = (name) => page.getByRole("radio", { name, exact: true }).click();
const field = page.getByRole("textbox", { name: "Message", exact: true });
const close = async () => {
  await click("Close feedback");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
};
const shot = (name) => page.screenshot({ path: output + "/" + name + ".png" });
const message = "Line 1\n<em>Can we mark a route on the map?</em> **Thanks**";
const reply = "Yes. <b>Use Dispatch</b>\nMap routes are available.";
const calls = [];
const items = [];
let status = 200;
let html = false;
if (!real) {
  await page.route("**/api/feedback", async (route) => {
    const req = route.request();
    assert.equal(new URL(req.url()).origin, url.origin);
    if (req.method() === "POST") assert.equal((await req.allHeaders()).origin, url.origin);
    if (html) return route.fulfill({ contentType: "text/html", body: "<html>Static preview</html>" });
    if (status !== 200) return route.fulfill({ status, json: { error: "unavailable" } });
    if (req.method() === "POST") {
      const now = new Date().toISOString();
      items.unshift({ id: 42, ...req.postDataJSON(), createdAt: now, updatedAt: now, status: "new", answer: null });
    }
    await route.fulfill({ status: req.method() === "POST" ? 201 : 200, json: { items } });
  });
}
page.on("request", (req) => {
  if (new URL(req.url()).pathname === "/api/feedback") calls.push([req.method(), req.postData()]);
});
try {
  await page.goto(url.href, { waitUntil: "domcontentloaded" });
  await click("Start working");
  assert.deepEqual(calls, []);
  await click("Feedback");
  if (url.protocol === "file:") {
    await page.getByRole("link", { name: "https://vmi3395973.contaboserver.net/game#feedback" }).waitFor();
    assert.deepEqual(calls, []);
    console.log("The offline game offered a browser link without contacting the feedback service.");
  } else {
    await field.waitFor();
    assert.deepEqual(calls, [["GET", null]]);
    assert.ok(await button("Send feedback").isDisabled());
    await field.fill("🚂🚂🚂");
    assert.ok(await button("Send feedback").isDisabled());
    await field.fill("   test   ");
    assert.ok(await button("Send feedback").isDisabled());
    await field.fill("  " + message + "  ");
    await page.getByRole("combobox", { name: "Category" }).selectOption("feature");
    await shot("composer");
    if (!real) {
      for (const [code, error] of [
        [400, /Check the category/],
        [428, /Allow site cookies/],
        [429, /wait a few minutes/],
        [503, /confirm delivery/],
      ]) {
        status = code;
        await click("Send feedback");
        await page.getByRole("alert").filter({ hasText: error }).waitFor();
        assert.equal(await field.inputValue(), "  " + message + "  ");
      }
      status = 200;
    }
    await click("Send feedback");
    await page.getByText(/^Feedback sent/).waitFor();
    const entry = page.locator(".feedback-history article").first();
    assert.equal(await entry.locator(":scope > p").textContent(), message);
    assert.equal(await entry.locator("em").count(), 0);
    for (const [method, body] of calls.filter(([m]) => m === "POST")) {
      assert.equal(method, "POST");
      assert.deepEqual(JSON.parse(body), { kind: "feature", message });
    }
    assert.equal(calls.filter(([m]) => m === "POST").length, real ? 1 : 5);
    await close();
    if (!real) Object.assign(items[0], { status: "planned", answer: reply });
    await page.setViewportSize({ width: 390, height: 844 });
    await click("Feedback");
    await tab("My feedback");
    await entry.waitFor();
    assert.equal(calls.filter(([m]) => m === "GET").length, 2);
    if (!real) {
      await entry.getByText("Planned", { exact: true }).waitFor();
      assert.equal(await entry.locator("section p").textContent(), reply);
      assert.equal(await entry.locator("section b").count(), 0);
    }
    assert.ok(await page.locator(".feedback-sheet").evaluate((el) => el.scrollWidth <= el.clientWidth));
    await shot("history");
    await close();
    if (!real) {
      await page.goto("about:blank");
      await page.goto(url.href + "#feedback");
      await field.waitFor();
      assert.equal(new URL(page.url()).hash, "#feedback");
      assert.equal(await page.evaluate(() => typeof window.capitalCitySaveOnExit), "undefined");
      assert.equal(await page.locator(".game-shell").count(), 0);
      await shot("browser-handoff");
      await close();
      await button("Start working").waitFor({ state: "hidden" });
      html = true;
      await click("Feedback");
      await page.getByRole("link", { name: "https://vmi3395973.contaboserver.net/game#feedback" }).waitFor();
      assert.equal(await field.count(), 0);
    } else {
      const visitor = await browser.newPage();
      await visitor.goto(url.href);
      await visitor.getByRole("button", { name: "Start working", exact: true }).click();
      await visitor.getByRole("button", { name: "Feedback", exact: true }).click();
      await visitor.getByRole("radio", { name: "My feedback", exact: true }).click();
      await visitor.getByText(/Your reports, suggestions and replies/).waitFor();
      await visitor.close();
    }
    assert.deepEqual(errors, []);
    console.log(
      real
        ? "A local server stored one message and kept it private to the submitting browser."
        : "Draft validation, request contents, error recovery, private history, plain text replies and the offline link passed.",
    );
  }
} catch (error) {
  console.error(error, errors, (await page.locator("body").innerText()).slice(-1800));
  await shot("failure");
  throw error;
} finally {
  await browser.close();
}
