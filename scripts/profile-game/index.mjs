import { build } from "vite";
import solid from "vite-plugin-solid";
import { chromium } from "playwright";
import { resolve } from "node:path";
import crypto from "node:crypto";
import { syncBuiltinESMExports } from "node:module";
import assert from "node:assert/strict";

// Pin the random seed for room creation without changing the service API.
const randomInt = crypto.randomInt;
crypto.randomInt = () => 42;
syncBuiltinESMExports();
const { openRooms } = await import("../../server/partners/rooms.mjs");
const db = openRooms(":memory:");
let now = 10000;
const { id, code } = db.command("a", { op: "open", snapshot: null, name: "A" }, now);
crypto.randomInt = randomInt;
syncBuiltinESMExports();
let version;
for (const name of ["B", "C", "D"]) ({ version } = db.command(name, { op: "join", code, name }, now));
assert.equal(version, 3);

function bench(op, n, warm, request) {
  let result;
  for (let i = 0; i < warm; i++) result = request();
  const start = performance.now();
  for (let i = 0; i < n; i++) result = request();
  const elapsed = performance.now() - start;
  assert(!result.error, result.error);
  console.log(op, n, elapsed / n, Buffer.byteLength(JSON.stringify(result)));
}

console.log("Room operation, count, mean ms, last reply bytes");
bench("lobby", 1000, 40, () => db.command("a", { op: "lobby" }, now));
bench("idle", 500, 50, () => db.command("a", { op: "sync", id, version }, ++now));
bench("tick", 60, 10, () => db.command("a", { op: "sync", id, version: version++ }, (now += 1000)));
const action = { kind: "commands", commands: [{ group: "office", method: "shift", args: ["papers"] }] };
bench("shift", 80, 10, () => db.command("a", { op: "act", id, action }, now));
db.close();

const outDir = resolve("node_modules/.cache/game-profile");
for (const [name, ext] of [
  ["market", "mjs"],
  ["map", "jsx"],
]) {
  const node = name === "market";
  await build({
    configFile: false,
    publicDir: false,
    logLevel: "error",
    plugins: node ? [] : [solid()],
    resolve: { alias: [{ find: /^solid-js$/, replacement: resolve("node_modules/solid-js/dist/solid.js") }] },
    build: {
      outDir,
      emptyOutDir: false,
      target: "esnext",
      lib: { entry: resolve(import.meta.dirname, name + "." + ext), formats: ["es"], fileName: () => name + ".mjs" },
      rolldownOptions: { external: node ? [/^node:/] : [] },
    },
  });
  if (node) await import(outDir + "/market.mjs");
}
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on("pageerror", console.error);
  await page.setContent("<main></main>");
  await page.addScriptTag({ path: outDir + "/map.mjs", type: "module" });
  await page.waitForFunction(() => window.measure);
  console.log(await page.evaluate(() => window.measure()));
} finally {
  await browser.close();
}
