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
