import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { openWorld, joinWorld, simulateWorld, viewWorld } from "../../.partners-build/engine.mjs";
import { openRooms } from "./rooms.mjs";
import { roomPath, trainRoom, trainSeat } from "./fixtures.mjs";
const shift = { group: "office", method: "shift", args: ["papers"] };
const startupShifts = Array(36).fill(shift);
const study = (skill) => ({ group: "progression", method: "advanceFrontier", args: [skill] });
const craft = { group: "economy", method: "makeResource", args: ["Food"] };
const build = { group: "district", method: "build", args: [276, "farm"] };
function city(t) {
  const path = roomPath(t);
  const db = openRooms(path);
  t.after(() => db.close());
  let now = 10000;
  const call = (key, r) => db.command(key, r, now);
  const { id, code } = call("a", { op: "open", snapshot: null, name: "Angela" });
  const sync = (k) => call(k, { op: "sync", id });
  const act = (k, ...commands) => call(k, { op: "act", id, action: { kind: "commands", commands } });
  const join = call("b", { op: "join", code, name: "Bruno" });
  assert.equal(join.seat, "blue");
  return {
    id,
    code,
    train: (courses) => trainRoom(path, id, courses),
    call,
    sync,
    act,
    step: () => {
      now += 3000;
      sync("a");
      now += 3000;
      return sync("b");
    },
  };
}

test("each founder must pay for their own apprenticeship to learn the other path", (t) => {
  const { sync, act, step, call, id } = city(t);
  const actor = (key) => sync(key).city.player.actor;
  const skills = (key) => actor(key).progression;
  const wallet = (key) => actor(key).inventory.resources;
  const apprentice = { group: "economy", method: "apprentice", args: [] };
  const sell = { group: "district", method: "trade", args: ["Food", 1, "sale"] };
  const queueCraft = { group: "scheduler", method: "scheduleLast", args: ["Crafting"] };
  for (const action of [shift, craft, apprentice, build, queueCraft, study("Entrepreneur")]) {
    assert.equal(act("a", action).error, "refused");
  }
  assert.deepEqual(Object.keys(skills("a")).sort(), ["completed", "metrics", "scheduler"]);
  assert.equal(act("a", study("Handwork")).error, null);
  assert.equal(act("b", study("Crafting")).error, null);
  assert.equal(act("a", study("Crafting")).error, "refused");
  assert.equal(act("b", study("Handwork")).error, "refused");
  assert.equal(act("a", apprentice).error, "refused");
  assert.equal(act("b", apprentice).error, "refused");
  assert.equal(act("b", shift).error, "refused");
  assert.equal(act("a", queueCraft).error, null);
  for (const n of [40, 40, 40, 40, 20]) assert.equal(act("a", ...Array(n).fill(shift)).error, null);
  assert.equal(skills("a").metrics.Handwork, 180);
  assert.equal(skills("a").metrics.SeedKits, 0);
  assert.equal(act("a", { ...sell, args: ["Food", 2, "sale"] }).error, "refused");
  assert.equal(act("a", sell).error, null);
  assert.equal(skills("a").metrics.FoodSales, 1);
  assert.equal(skills("a").metrics.Sales, 0);
  assert.equal(act("a", craft).error, "refused");
  assert.deepEqual(skills("a").scheduler.nodes, ["Crafting"]);
  const cash = wallet("a").Money;
  assert.equal(act("a", { ...apprentice, args: [1] }).error, "refused");
  assert.equal(act("a", apprentice).error, null);
  assert.equal(act("a", apprentice).error, "refused");
  assert.equal(Math.round((cash - wallet("a").Money) * 100), 16000);
  assert.equal(skills("a").metrics.SeedKits, 1);
  assert.deepEqual(skills("a").completed, ["Handwork", "Crafting"]);
  assert.deepEqual(skills("a").scheduler.nodes, []);
  assert.equal(act("a", craft).error, null);
  assert.deepEqual(skills("b").completed, ["Crafting"]);
  assert.equal(act("b", shift).error, "refused");
  assert.equal(act("b", ...Array(30).fill(craft)).error, null);
  assert.equal(act("b", sell).error, null);
  assert.equal(skills("b").metrics.FoodSales, 1);
  for (let i = 0; i < 4 && wallet("b").Food < 30; i++) {
    assert.equal(call("b", { op: "act", id, action: { kind: "break" } }).error, null);
    step();
    step();
    assert.equal(act("b", ...Array(10).fill(craft)).error, null);
  }
  const food = wallet("b").Food;
  assert.equal(act("b", study("Handwork")).error, "refused");
  assert.equal(act("b", apprentice).error, null);
  assert.equal(wallet("b").Food, food - 30);
  assert.equal(skills("b").metrics.LunchOrders, 1);
  assert.equal(skills("b").metrics.Handwork, 0);
  assert.equal(act("b", study("Handwork")).error, null);
  assert.deepEqual(skills("b").completed, ["Crafting", "Handwork"]);
  assert.equal(act("b", shift).error, null);
});

test("the founder pays for and runs a sawmill, then hires a local worker for a second shop", (t) => {
  const { act, step, sync, train } = city(t);
  train({ red: ["Entrepreneur"] });
  const mill = { ...build, args: [275, "mill"] };
  const hire = { group: "logistics", method: "employ", args: [276] };
  const district = () => sync("a").city.player.district;
  assert.equal(act("a", mill).error, "refused");
  assert.deepEqual(district().contracts, []);
  const cash = act("a", ...startupShifts).city.player.actor.inventory.resources.Money;
  const opened = act("a", mill).city.player;
  assert.equal(Math.round((cash - opened.actor.inventory.resources.Money) * 100), 3600);
  assert.equal(opened.district.plots[275].paid, 36);
  assert.equal(opened.district.network.shops[275].shift, "owner");
  assert.equal(act("a", ...startupShifts, build).error, null);
  assert.equal(district().network.shops[276].shift, "vacant");
  assert.equal(act("a", hire).error, "refused");
  assert.equal(act("a", study("LocalHiring")).error, null);
  assert.equal(act("a", hire).city.player.district.network.shops[276].shift, "home");
  assert.equal(act("a", { group: "logistics", method: "recruit", args: [] }).error, "refused");
  for (let i = 0; i < 6; i++) step();
  const { shops, wages } = district().network;
  assert.ok(shops[275].batches > 0);
  assert.ok(shops[276].batches > 0);
  assert.ok(wages > 0);
});

test("qualified founders compete for the same parcel and settle one city's books", (t) => {
  const { id, sync, act, step, call, train } = city(t);
  train({ red: ["Entrepreneur"] });
  const earned = act("a", ...startupShifts, build);
  assert.equal(earned.error, null);
  assert.equal(earned.city.player.district.plots[276].kind, "farm");
  const guest = sync("b").city;
  assert.equal(guest.player.actor.inventory.resources.Money, 0);
  assert.equal(guest.peers[0].plots[276].kind, "farm");
  assert.equal(guest.peers[0].actor, undefined);
  assert.equal(guest.players, undefined);
  assert.equal(act("b", build).error, "refused");
  train({ blue: ["Entrepreneur"] });
  assert.equal(act("b", ...startupShifts).error, null);
  assert.equal(act("b", build).error, "refused");
  assert.equal(act("b", { ...build, args: [275, "mill"] }).error, null);
  for (let i = 0; i < 5; i++) step();
  const a = sync("a").city,
    b = sync("b").city;
  assert.equal(a.player.district.cycle, 5);
  assert.equal(a.player.time.time, b.player.time.time);
  assert.equal(a.player.district.plots[275], undefined);
  assert.equal(a.peers[0].plots[275].kind, "mill");
  assert.deepEqual(a.player.actor.inventory.circulation.balances, b.player.actor.inventory.circulation.balances);
  assert.equal(call("b", { op: "leave", id }).error, undefined);
  assert.equal(sync("a").city.peers.length, 0);
  assert.equal(sync("b").error, "missing");
  assert.equal(act("a", shift).error, null);
});

test("the same households compare both founders' stores and respect each reserve", (t) => {
  const { act, step, sync, train } = city(t);
  train({ red: ["Entrepreneur", "Retail"], blue: ["Entrepreneur", "Retail"] });
  const list = (price, reserve) =>
    [
      ["Food", price],
      ["reserve", reserve],
    ].map((args) => ({ group: "residents", method: "post", args }));
  for (const [who, i, price] of [
    ["a", 276, 2],
    ["b", 275, 1],
  ]) {
    assert.equal(act(who, ...startupShifts, { ...build, args: [i, "farm"] }, ...list(price, 0)).error, null);
  }
  for (let i = 0; i < 4; i++) step();
  const a = sync("a").city.player,
    b = sync("b").city.player;
  const register = (p) => p.actor.inventory.circulation.stand;
  assert.equal(register(b).sales, 3);
  assert.equal(register(a).sales, 0);
  assert.equal(register(b).revenue, 3);
  assert.equal(act("b", ...list(1, 100)).error, null);
  for (let i = 0; i < 4; i++) step();
  assert.equal(register(sync("b").city.player).sales, 3);
  assert.ok(register(sync("a").city.player).sales > 0);
});
test("private saves, scenarios and client controls cannot overwrite a joined founder", (t) => {
  const { call, id, sync, act } = city(t);
  const original = sync("a").city.player;
  const snapshot = { ...original, format: "capital-city/6" };
  for (const mode of ["builder", "rush"]) {
    snapshot.district.campaign.mode = mode;
    assert.equal(call("a", { op: "open", name: "Test", snapshot }).error, "invalid");
  }
  snapshot.district.campaign.mode = "classic";
  snapshot.actor.inventory.resources.Money = 1e9;
  assert.equal(call("a", { op: "open", name: "Test", snapshot }).error, "invalid");
  for (const group of ["time", "settings", "story", "campaign", "inventory", "desk"]) {
    assert.equal(act("b", { group, method: "restore", args: [snapshot] }).error, "refused");
  }
  assert.equal(call("b", { op: "kick", seat: "red", id }).error, "forbidden");
  assert.equal(sync("a").city.player.actor.inventory.resources.Money, 0);
});

test("an interrupted reply can be retried without a second payday and receipts stay private to a seat", (t) => {
  const { call, id, sync, act } = city(t);
  for (const seat of ["a", "b"]) assert.equal(act(seat, study("Handwork")).error, null);
  const packet = {
    op: "act",
    id,
    token: "12345678-0012-4000-abcd-000000000001",
    action: { kind: "commands", commands: [shift] },
  };
  const wages = (k) => sync(k).city.player.district.work.shifts.papers;
  assert.equal(call("a", packet).error, null);
  assert.equal(call("a", packet).error, null);
  assert.equal(wages("a"), 1);
  assert.equal(call("b", packet).error, null);
  assert.equal(wages("b"), 1);
  assert.equal(call("b", { ...packet, token: "" }).error, "invalid");
  assert.equal(wages("b"), 1);
});

test("breaking, sleeping and waking affect only the founder doing them", (t) => {
  const { call, id, act, sync, step, train } = city(t);
  train({ red: ["Handwork", "Crafting"] });
  assert.equal(act("b", study("Handwork")).error, null);
  const rest = (kind) => call("a", { op: "act", id, action: { kind } });
  const calm = () => sync("a").city.player.actor.needs.needs.Stress;
  assert.equal(act("a", ...Array(15).fill(craft)).error, null);
  const initial = calm();
  assert.equal(rest("break").error, null);
  assert.equal(act("a", shift).error, "refused");
  assert.equal(act("b", shift).error, null);
  step();
  assert.ok(calm() > initial && calm() < initial + 15);
  assert.equal(rest("interrupt").error, null);
  const interrupted = calm();
  step();
  assert.equal(calm(), interrupted);
  assert.equal(rest("sleep").error, null);
  assert.equal(act("a", shift).error, "refused");
  assert.equal(act("b", shift).error, null);
  assert.equal(rest("interrupt").error, null);
  assert.equal(act("a", shift).error, null);
});

test("the lobby uses current room metadata and neither opening nor idle sync rewrites the city", (t) => {
  const path = roomPath(t);
  const service = openRooms(path);
  t.after(() => service.close());
  const db = new DatabaseSync(path);
  t.after(() => db.close());
  const { id, city } = service.command("owner", { op: "open", snapshot: null, name: "Ada" }, 1000);
  db.exec(
    "CREATE TRIGGER preserve_city BEFORE UPDATE OF city ON rooms BEGIN SELECT RAISE(ABORT, 'city rewritten'); END",
  );
  const opened = service.command("new", { op: "open", snapshot: null, name: "Ben" }, 1000);
  assert.equal(opened.city.player.actor.meta.name, "Ben");
  assert.deepEqual(opened.members, [{ seat: "red", online: true }]);
  const sync = (version, now) => service.command("owner", { op: "sync", id, version }, now);
  assert.equal(sync(-1, 1200).city.player.actor.meta.name, "Ada");
  // A current client and a lobby listing need only the metadata.
  db.exec("DROP TRIGGER preserve_city; UPDATE rooms SET city='unreadable'");
  const current = sync(0, 1700);
  assert.equal(current.city, null);
  assert.equal(current.elapsed, 700);
  assert.equal(db.prepare("SELECT seen FROM members WHERE owner='owner'").get().seen, 1700);
  const [room] = service.command("owner", { op: "lobby" }, 1700).rooms;
  assert.deepEqual({ ...room }, { id, seat: "red", updated: 1700, host: "Ada", seed: city.player.settings.seed });
});

test("the lobby, room IDs and invites only expose playable worlds", (t) => {
  const path = roomPath(t);
  const service = openRooms(path);
  t.after(() => service.close());
  const db = new DatabaseSync(path);
  t.after(() => db.close());
  const { id, code } = service.command("owner", { op: "open", snapshot: null, name: "Ada" }, 1000);
  db.prepare("UPDATE rooms SET kind='', city='unreadable' WHERE id=?").run(id);
  assert.deepEqual(service.command("owner", { op: "lobby" }, 1100).rooms, []);
  assert.equal(service.command("owner", { op: "sync", id }, 1100).error, "missing");
  assert.equal(service.command("guest", { op: "join", code, name: "Ben" }, 1100).error, "invite");
});

test("tower floors, boroughs and public works appear immediately without transferring a founder's business", () => {
  const w = openWorld(null, "Ada", 17);
  assert.ok(joinWorld(w, "blue", "Ben"));
  const player = (seat) => viewWorld(w, seat).player;
  const act = (...commands) => assert.ok(simulateWorld(w, 0, "red", { kind: "commands", commands }, ["red", "blue"]));
  const command = (method, ...args) => ({ group: "district", method, args });
  trainSeat(player("red"), "Charters", "CityPlanning", "Projects");
  act(...Array(10).fill(shift));
  const a = player("red");
  a.district.deliveries = 5;
  a.actor.inventory.circulation.balances.bank -= 1200;
  Object.assign(a.actor.inventory.resources, {
    Money: a.actor.inventory.resources.Money + 1200,
    Food: 62,
    Commodities: 20,
    Medicine: 25,
  });
  act(command("invest"));
  assert.equal(player("blue").district.stage, 1);
  act(command("annex", "foundry"), command("register", "Ada Ltd"), command("bidFor", "hospital"));
  const blue = () => player("blue").district;
  assert.ok(blue().metro.open.includes("foundry"));
  assert.equal(blue().metro.current, "riverside");
  assert.equal(blue().metro.center, 276);
  assert.equal(blue().company.name, "");
  assert.equal(blue().company.project, null);
  act(command("supply"));
  assert.equal(blue().company.wins.hospital, 1);
  assert.equal(blue().company.wins.hospital, player("red").district.company.wins.hospital);
  assert.equal(player("blue").actor.inventory.resources.Money, 0);
});

test("a non-chair can lobby and take over after twelve consecutive offline cycles", () => {
  const w = openWorld(null, "Ada", 17);
  assert.ok(joinWorld(w, "blue", "Ben"));
  const player = (seat) => viewWorld(w, seat).player;
  const act = (seat, ...commands) => simulateWorld(w, 0, seat, { kind: "commands", commands }, ["red", "blue"]);
  const stand = { group: "council", method: "stand", args: ["labor"] };
  for (const seat of ["red", "blue"]) {
    trainSeat(player(seat), "Legislation");
    assert.ok(act(seat, ...Array(10).fill(shift)));
  }
  assert.ok(act("red", stand));
  assert.equal(w.chair, "red");
  const before = player("red").district.council.support.labor;
  player("blue").actor.inventory.circulation.influence = 2;
  assert.ok(act("blue", { group: "residents", method: "lobby", args: ["labor"] }));
  assert.equal(player("blue").actor.inventory.circulation.influence, 0);
  assert.equal(player("red").district.council.support.labor, before + 6);
  assert.equal(player("red").district.council.legitimacy.labor, 52);
  const vote = { group: "council", method: "move", args: ["forum", 0] };
  assert.equal(act("blue", vote), false);
  assert.ok(act("red", vote));
  const advance = (n, connected) => {
    for (let i = 0; i < n; i++) simulateWorld(w, 6000, "blue", null, connected);
  };
  advance(6, ["blue"]);
  advance(1, ["red", "blue"]);
  advance(11, ["blue"]);
  assert.equal(w.chair, "red");
  advance(1, ["blue"]);
  assert.equal(w.chair, null);
  for (const seat of ["red", "blue"]) {
    const { ticket, hearing, due } = player(seat).district.council;
    assert.deepEqual({ ticket, hearing, due }, { ticket: null, hearing: 0, due: 0 });
  }
  assert.ok(act("blue", stand));
  assert.equal(w.chair, "blue");
});
