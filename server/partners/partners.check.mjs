import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { openRooms } from "./rooms.mjs";
import { partnersServer } from "./http.mjs";
import { simulate, startCity } from "../../.partners-build/engine.mjs";

function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), "partners-"));
  const path = join(dir, "test.db");
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return path;
}
test("a second founder can build, hire, ship and resume the same city across a service restart", (t) => {
  const path = setup(t);
  let rooms = openRooms(path);
  let now = 60000;
  const call = (key, r) => rooms.command(key, r, now);
  const { id, code } = call("a", { op: "create" });
  const join = call("b", { op: "join", code });
  assert.equal(join.seat, "blue");
  assert.equal(join.code, null);
  let rev = join.rev;
  function act(who, action) {
    const res = call(who, { op: "act", id, rev, action });
    assert.equal(res.error, null);
    rev = res.rev;
    return res.city;
  }
  const farm = act("a", { kind: "build", plan: "farm", at: 274 });
  assert.equal(farm.stock.Money, 180);
  assert.equal(
    call("b", { op: "act", id, rev: join.rev, action: { kind: "build", plan: "mill", at: 274 } }).error,
    "stale",
  );
  assert.equal(call("b", { op: "sync", id }).city.district.plots[274].kind, "farm");
  now += 3000;
  call("b", { op: "sync", id });
  now += 3000;
  const order = call("a", { op: "sync", id }).city.district.contracts[0];
  const delivered = act("b", { kind: "dispatch", order: 0, due: order.due, reward: order.reward });
  assert.equal(delivered.team.blue.deliveries, 1);
  assert.equal(delivered.district.deliveries, 1);
  act("b", { kind: "build", plan: "clinic", at: 275 });
  act("a", { kind: "employ", at: 275 });
  const last = act("b", { kind: "connect", at: 274, to: 275 });
  rooms.close();
  rooms = openRooms(path);
  t.after(() => rooms.close());
  now += 86400000;
  const current = call("a", { op: "sync", id });
  assert.equal(current.city.district.cycle, last.district.cycle + 1);
  assert.equal(current.city.district.network.lines[0].to, 275);
  assert.ok(current.city.district.network.trips.length);
  assert.equal(call("a", { op: "sync", id, version: current.version }).city, null);
  assert.equal(call("b", { op: "lobby" }).rooms[0].deliveries, 1);
  assert.equal(call("a", { op: "act", id, rev, action: { kind: "speed", speed: 0 } }).city.speed, 0);
  now += 60000;
  assert.equal(call("b", { op: "sync", id }).city.district.cycle, current.city.district.cycle);
});
test("membership, code changes, four seats, host permissions and dormant expiry", (t) => {
  const db = openRooms(setup(t));
  t.after(() => db.close());
  const { id, code } = db.command("a", { op: "create" }, 0);
  const call = (key, op, args = {}) => db.command(key, { id, op, rev: 0, ...args }, 0);
  assert.equal(call("z", "sync").error, "missing");
  assert.deepEqual(call("z", "lobby").rooms, []);
  assert.equal(call("z", "join", { code: "wrong" }).error, "invite");
  for (const key of ["b", "c", "d"]) assert.equal(call(key, "join", { code }).error, null);
  assert.equal(call("e", "join", { code }).error, "full");
  assert.equal(call("b", "lock").error, "forbidden");
  assert.equal(call("b", "act", { action: { kind: "speed", speed: 8 } }).error, "refused");
  const kicked = call("a", "kick", { seat: "green" });
  assert.notEqual(kicked.code, code);
  assert.equal(call("d", "sync").error, "missing");
  assert.equal(call("d", "join", { code }).error, "invite");
  const locked = call("a", "lock", { rev: kicked.rev });
  assert.equal(locked.locked, true);
  assert.equal(call("d", "join", { code: locked.code }).error, "invite");
  assert.equal(db.command("a", { op: "sync", id }, 31 * 86400000).error, "missing");
});
test("a running city can take its next production turn after the workshop update", () => {
  const city = startCity(73);
  assert.ok(simulate(city, 0, "red", { kind: "build", at: 274, plan: "farm" }));
  delete city.district.work.household;
  delete city.district.fabrication.brand;
  simulate(city, 3, "blue", null);
  assert.equal(city.district.cycle, 3);
  assert.equal(city.district.fabrication.brand.serial, 0);
  assert.equal(city.district.work.household.house, null);
  assert.ok(city.stock.Food > 0);
});
test("a replacement seat keeps its cooldown, not the last partner’s work or a pending removal", (t) => {
  const db = openRooms(setup(t));
  t.after(() => db.close());
  const { id, code } = db.command("a", { op: "create" }, 0);
  const call = (key, op, args = {}) => db.command(key, { id, op, ...args }, 0);
  call("b", "join", { code });
  const action = { kind: "shift", job: "papers" };
  const last = call("b", "act", { rev: 0, action });
  assert.equal(last.city.team.blue.shifts, 1);
  call("b", "leave");
  const next = call("c", "join", { code });
  assert.equal(next.city.team.blue.shifts, 0);
  assert.equal(next.city.log.length, 0);
  assert.equal(call("a", "kick", { rev: last.rev, seat: "blue" }).error, "stale");
  assert.equal(call("c", "act", { rev: next.rev, action }).error, "refused");
});
test("the simulation receives no client money, clock, prices or out of bounds plots", () => {
  const city = startCity(17);
  for (const a of [
    { kind: "build", plan: "farm", at: -1 },
    { kind: "build", plan: "farm", at: 2 ** 52 },
    { kind: "build", plan: "works", at: 275 },
    { kind: "purchase", units: 10, price: 0, good: "Food" },
    { kind: "build", plan: "unknown", at: 275 },
    { kind: "sale", units: -5, price: 0, good: "Food" },
    { kind: "clock", money: 10000 },
    { kind: "signal", signal: "invalid", at: 275 },
    null,
  ])
    assert.equal(simulate(city, 0, "red", a), false);
  assert.deepEqual(city, startCity(17));
  assert.equal(simulate(city, 0, "red", { kind: "shift", job: "papers" }), true);
  assert.equal(simulate(city, 0, "red", { kind: "shift", job: "papers" }), false);
  assert.equal(city.stock.Money, 188);
});
test("the public endpoint isolates sessions, checks origin and serializes simultaneous actions", async (t) => {
  const origin = "https://city.test";
  const api = partnersServer(setup(t), origin);
  api.listen(0, "127.0.0.1");
  await once(api, "listening");
  t.after(() => api.close());
  const url = "http://127.0.0.1:" + api.address().port + "/api/partners";
  const call = (data, headers = {}) =>
    fetch(url, {
      method: data ? "POST" : "GET",
      headers: { "X-Game-Address": "127.0.0.1", "content-type": "application/json", origin, ...headers },
      body: data && JSON.stringify(data),
    });
  const a = await call();
  const issued = a.headers.get("set-cookie");
  assert.match(issued, /^__Host-cc_partners=.{43}; .*HttpOnly; Secure; SameSite=Strict$/);
  assert.match(a.headers.get("cache-control"), /no-store/);
  const headers = { cookie: issued.split(";")[0] };
  const req = { op: "create" };
  assert.equal((await call(req)).status, 428);
  assert.equal((await call(req, { ...headers, origin: "https://other.test" })).status, 403);
  assert.equal((await call(req, { ...headers, "content-type": "text/plain" })).status, 415);
  assert.equal((await call({ ...req, content: "x".repeat(1025) }, headers)).status, 400);
  const city = await (await call(req, headers)).json();
  const b = await call();
  assert.deepEqual((await b.json()).rooms, []);
  const other = { cookie: b.headers.get("set-cookie").split(";")[0] };
  const bogus = await (await call({ op: "sync", id: city.id, seat: "red", owner: headers.cookie }, other)).json();
  assert.deepEqual(bogus, { error: "missing" });
  const join = await (await call({ op: "join", code: city.code }, other)).json();
  assert.equal(join.seat, "blue");
  assert.ok(!JSON.stringify(join).includes(city.code));
  assert.ok(!JSON.stringify(join).includes(headers.cookie));
  const action = { op: "act", id: city.id, rev: 0, action: { kind: "build", plan: "farm", at: 274 } };
  const race = await Promise.all([call(action, headers), call(action, other)]);
  const results = await Promise.all(race.map((r) => r.json()));
  assert.equal(results.filter((r) => !r.error).length, 1);
  assert.equal(results.filter((r) => r.error === "stale").length, 1);
});
