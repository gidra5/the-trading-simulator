import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { roomPath, trainRoom } from "./fixtures.mjs";
import { openRooms } from "./rooms.mjs";
import { partnersServer } from "./http.mjs";

const open = { op: "open", snapshot: null, name: "Jamie" };
const shift = { group: "office", method: "shift", args: ["papers"] };
const commands = (...commands) => ({ kind: "commands", commands });
const work = commands(...Array(36).fill(shift));
const beginner = commands({ group: "progression", method: "advanceFrontier", args: ["Handwork"] });
const build = commands({ group: "district", method: "build", args: [274, "farm"] });
test("a second founder can build, ship, and resume the same personal city across a service restart", (t) => {
  const path = roomPath(t);
  let db = openRooms(path);
  t.after(() => db.close());
  let now = 1000;
  const { code, id } = db.command("a", open, now);
  const call = (op, args = {}) => db.command("b", { op, id, ...args }, now);
  assert.equal(call("join", { code, name: "Pat" }).seat, "blue");
  const act = (action) => assert.equal(call("act", { action }).error, null);
  trainRoom(path, id, { blue: ["Entrepreneur"] });
  act(work);
  act(build);
  for (let i = 0; i < 8; i++) {
    now += 3000;
    call("sync");
  }
  const order = call("sync").city.player.district.contracts[0];
  act(commands({ group: "district", method: "dispatch", args: [order.town + ":" + order.due + ":0"] }));
  const prior = call("sync");
  db.close();
  db = openRooms(path);
  const resumed = call("sync");
  assert.deepEqual(resumed.city, prior.city);
  assert.equal(resumed.city.player.district.deliveries, 1);
  assert.equal(resumed.city.player.actor.meta.name, "Pat");
  assert.equal(call("sync", { version: prior.version }).city, null);
  assert.equal(call("lobby").rooms[0].host, "Jamie");
  now += 60000;
  assert.equal(call("sync").city.player.time.time - prior.city.player.time.time, 3000);
});
test("membership, code changes, four seats, host permissions and dormant expiry", (t) => {
  const path = roomPath(t);
  const db = openRooms(path);
  t.after(() => db.close());
  const { id, code } = db.command("a", open, 0);
  const call = (key, op, args = {}) => db.command(key, { id, op, rev: 3, name: key, ...args }, 0);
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
test("a replacement seat starts from zero and cannot be removed by a stale kick", (t) => {
  const path = roomPath(t);
  const db = openRooms(path);
  t.after(() => db.close());
  const { id, code } = db.command("a", open, 0);
  const call = (key, op, args = {}) => db.command(key, { id, op, name: key, ...args }, 0);
  const past = call("b", "join", { code });
  trainRoom(path, id, { blue: ["Entrepreneur"] });
  assert.equal(call("b", "act", { action: work }).error, null);
  assert.equal(call("b", "act", { action: build }).error, null);
  call("b", "leave");
  const next = call("c", "join", { code });
  assert.equal(next.city.player.actor.inventory.resources.Money, 0);
  assert.deepEqual(next.city.player.district.plots, {});
  assert.equal(next.city.player.district.work.shifts.papers, 0);
  assert.equal(call("a", "kick", { rev: past.rev, seat: "blue" }).error, "stale");
  assert.deepEqual(next.city.player.actor.progression.completed, []);
  assert.equal(call("c", "act", { action: commands(shift) }).error, "refused");
  assert.equal(call("c", "act", { action: beginner }).error, null);
  assert.equal(call("c", "act", { action: commands(shift) }).error, null);
});
test("the simulation rejects client cash, clock, prices, out of bounds plots and fabricated roles", (t) => {
  const path = roomPath(t);
  const db = openRooms(path);
  t.after(() => db.close());
  const { id } = db.command("a", open, 0);
  const call = (action) => db.command("a", { op: "act", id, action }, 0);
  trainRoom(path, id, { red: ["Entrepreneur"] });
  const start = call(work).city;
  assert.equal(start.player.district.work.shifts.papers, work.commands.length);
  for (const [group, method, ...args] of [
    ["district", "build", -1, "farm"],
    ["district", "build", 2 ** 52, "farm"],
    ["district", "build", 275, "works"],
    ["district", "build", 275, "unknown"],
    ["district", "trade", "Food", 1, "sale", 30000],
    ["progression", "grant", "Factories"],
    ["economy", "train", "Factories"],
    ["inventory", "addResource", "Money", 99999],
    ["time", "advance", 2 ** 52],
    ["office", "shift", "invalid"],
    ["council", "print", 120],
    ["__proto__", "valueOf"],
  ]) {
    const reply = call(commands({ group, method, args }));
    assert.equal(reply.error, "refused", method);
    assert.deepEqual(reply.city, start);
  }
});
test("the public endpoint isolates sessions, checks origin and serializes simultaneous actions", async (t) => {
  const origin = "https://city.test";
  const path = roomPath(t);
  const api = partnersServer(path, origin);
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
  const req = open;
  assert.equal((await call(req)).status, 428);
  assert.equal((await call(req, { ...headers, origin: "https://other.test" })).status, 403);
  assert.equal((await call(req, { ...headers, "content-type": "text/plain" })).status, 415);
  assert.equal((await call({ op: "sync", content: "x".repeat(1025) }, headers)).status, 400);
  const city = await (await call(req, headers)).json();
  const b = await call();
  assert.deepEqual((await b.json()).rooms, []);
  const other = { cookie: b.headers.get("set-cookie").split(";")[0] };
  const bogus = await (await call({ op: "sync", id: city.id, seat: "red", owner: headers.cookie }, other)).json();
  assert.deepEqual(bogus, { error: "missing" });
  const join = await (await call({ op: "join", code: city.code, name: "Pat" }, other)).json();
  assert.equal(join.seat, "blue");
  assert.ok(!JSON.stringify(join).includes(city.code));
  assert.ok(!JSON.stringify(join).includes(headers.cookie));
  const act = (action) => ({ op: "act", id: city.id, action });
  trainRoom(path, city.id, { red: ["Entrepreneur"], blue: ["Entrepreneur"] });
  for (const seat of [headers, other]) assert.equal((await (await call(act(work), seat)).json()).error, null);
  const action = act(build);
  const race = await Promise.all([call(action, headers), call(action, other)]);
  const results = await Promise.all(race.map((r) => r.json()));
  assert.equal(results.filter((r) => !r.error).length, 1);
  assert.equal(results.filter((r) => r.error === "refused").length, 1);
});
