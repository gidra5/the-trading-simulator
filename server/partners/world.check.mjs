import { test } from "node:test";
import assert from "node:assert/strict";
import { openRooms } from "./rooms.mjs";
const shift = { group: "office", method: "shift", args: ["papers"] };
const license = { group: "progression", method: "advanceFrontier", args: ["Entrepreneur"] };
const build = { group: "district", method: "build", args: [276, "farm"] };
function city(t) {
  const db = openRooms(":memory:");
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

test("online founders earn their own choices, compete for the same parcel, and settle one city's books", (t) => {
  const { id, sync, act, step, call } = city(t);
  const earned = act("a", ...Array(10).fill(shift), license, build);
  assert.equal(earned.error, null);
  assert.equal(earned.city.player.district.plots[276].kind, "farm");
  const guest = sync("b").city;
  assert.equal(guest.player.actor.inventory.resources.Money, 0);
  assert.equal(guest.peers[0].plots[276].kind, "farm");
  assert.equal(guest.peers[0].actor, undefined);
  assert.equal(guest.players, undefined);
  assert.equal(act("b", build).error, "refused");
  assert.equal(act("b", ...Array(10).fill(shift), license).error, null);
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
  const { act, step, sync } = city(t);
  const list = (price, reserve) =>
    [
      ["Food", price],
      ["reserve", reserve],
    ].map((args) => ({ group: "residents", method: "post", args }));
  for (const [who, i, price] of [
    ["a", 276, 2],
    ["b", 275, 1],
  ]) {
    assert.equal(
      act(who, ...Array(12).fill(shift), license, { ...build, args: [i, "farm"] }, ...list(price, 0)).error,
      null,
    );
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
  const snapshot = { ...original, format: "capital-city/4" };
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
  const { call, id, sync } = city(t);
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
  const { call, id, act, sync, step } = city(t);
  const rest = (kind) => call("a", { op: "act", id, action: { kind } });
  const calm = () => sync("a").city.player.actor.needs.needs.Stress;
  const craft = { group: "economy", method: "makeResource", args: ["Food"] };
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
