import { test } from "node:test";
import assert from "node:assert/strict";
import { roomPath, trainRoom } from "./fixtures.mjs";
import { openRooms } from "./rooms.mjs";

test("two independent founders staff a vacancy, counterbid, ship factory inputs and dismiss the worker", (t) => {
  const path = roomPath(t);
  const db = openRooms(path);
  t.after(() => db.close());
  let now = 10000;
  const call = (key, request) => db.command(key, request, now);
  const { id, code } = call("a", { op: "open", name: "Nora", snapshot: null });
  const sync = (k) => call(k, { op: "sync", id });
  const send = (k, action) => call(k, { op: "act", id, action });
  const work = (k, ...commands) => send(k, { kind: "commands", commands });
  const deal = (k, action) => send(k, { kind: "deal", action });
  const advance = () => {
    now += 3000;
    sync("a");
    now += 3000;
    return sync("b");
  };
  assert.equal(call("b", { op: "join", code, name: "Cam" }).seat, "blue");
  trainRoom(path, id, {
    red: ["Staffing", "Neighbors"],
    blue: ["Staffing", "Neighbors", "Clinics"],
  });
  const shift = { group: "office", method: "shift", args: ["papers"] };
  const build = (at, kind) => ({ group: "district", method: "build", args: [at, kind] });
  const start = (who, at, kind) => work(who, ...Array(10).fill(shift), build(at, kind));
  assert.equal(start("a", 274, "farm").error, null);
  assert.equal(start("b", 277, "mill").error, null);
  for (let i = 0; i < 4; i++) assert.equal(work("b", ...Array(35).fill(shift)).error, null);
  advance();
  advance();
  for (const seat of ["a", "b"])
    assert.equal(work(seat, { group: "district", method: "dispatch", args: ["orchard:0:0"] }).error, null);
  assert.equal(work("a", build(275, "mill")).error, null);
  assert.equal(work("b", build(276, "clinic"), { group: "logistics", method: "employ", args: [276] }).error, null);
  const offer = deal("a", { kind: "post", side: "hire", at: 275, units: 12, good: "Commodities", cents: 170 });
  assert.equal(offer.error, null);
  assert.equal(deal("b", { kind: "bid", id: 1, cents: 185, at: null }).error, null);
  assert.equal(deal("b", { kind: "award", id: 1, bid: 2 }).error, "refused");
  assert.equal(deal("a", { kind: "award", id: 1, bid: 2 }).error, null);
  assert.equal(work("b", shift).error, "refused");
  const request = deal("b", { kind: "post", side: "buy", at: 276, good: "Food", units: 18, cents: 200 });
  assert.equal(request.error, null);
  assert.equal(deal("a", { kind: "accept", id: 3, at: 274 }).error, null);
  const startStock = sync("b").city.player.actor.inventory.resources;
  const first = advance().city;
  assert.equal(first.contracts.loads[0].trip.destination, 276);
  assert.equal(first.contracts.loads[0].trip.good, "Food");
  assert.equal(first.player.actor.inventory.resources.Food, startStock.Food);
  const arrived = advance().city;
  assert.ok(arrived.player.district.network.shops[276].input.Food > 0);
  const duty = arrived.contracts.offers.find((o) => o.side === "hire");
  assert.equal(duty.paid, 185);
  assert.equal(arrived.player.district.work.income, first.player.district.work.income + 1.85);
  const running = advance().city;
  assert.equal(running.player.district.network.shops[276].batches, 1);
  assert.equal(running.player.actor.inventory.resources.Medicine, 0);
  assert.equal(deal("b", { kind: "cancel", id: 1 }).error, null);
  assert.equal(sync("a").city.player.district.network.shops[275].shift, "vacant");
  assert.equal(work("b", shift).error, null);
  assert.equal(deal("a", { kind: "cancel", id: 3 }).error, null);
  const settled = advance().city;
  assert.equal(settled.contracts.loads.length, 0);
  assert.equal(settled.contracts.history.filter((e) => e.outcome === "canceled").length, 2);
});
