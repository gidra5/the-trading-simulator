import { test } from "node:test";
import assert from "node:assert/strict";
import { joinWorld, openWorld, removeFounder, simulateWorld } from "../../.partners-build/engine.mjs";
import { roomPath, trainRoom, trainSeat } from "./fixtures.mjs";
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
  const start = (who, at, kind) => work(who, ...Array(36).fill(shift), build(at, kind));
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
  assert.equal(deal("b", { kind: "bid", id: 1, cents: 185, at: null }).error, "refused");
  assert.equal(sync("a").city.contracts.next, 3);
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

function setIndustry(w, amount) {
  const pool = w.players.red.actor.inventory.circulation.balances;
  pool.bank += pool.industry - amount;
  pool.industry = amount;
}

function depart(author, stake, industry) {
  const w = openWorld(null, "Nora", 17);
  assert.ok(joinWorld(w, "blue", "Cam"));
  for (const player of Object.values(w.players)) {
    trainSeat(player, "Venture");
    player.actor.inventory.resources.Money = 200;
    w.players.red.actor.inventory.circulation.balances.bank -= 200;
  }
  const deal = (seat, action) => simulateWorld(w, 0, seat, { kind: "deal", action }, w.connected);
  assert.ok(deal(author, { kind: "venture", project: "canal", pledge: 60 }));
  if (stake) assert.ok(deal(author === "red" ? "blue" : "red", { kind: "pledge", amount: stake }));
  setIndustry(w, industry);
  const bank = w.players.red.actor.inventory.circulation.balances.bank;
  // As in a persisted room, each snapshot starts with its own copy of the treasury.
  w.players = JSON.parse(JSON.stringify(w.players));
  removeFounder(w, "blue");
  const { balances } = w.players.red.actor.inventory.circulation;
  const returned = balances.bank - bank;
  // A clock advance reconciles the entire world even when no venture remains.
  simulateWorld(w, 1, "red", null, ["red"]);
  return {
    w,
    returned,
    cash: () => w.players.red.actor.inventory.resources.Money,
    deal: (action) => deal("red", action),
  };
}

test("a departing author refunds everyone when industry covers the venture", () => {
  const { w, returned, cash } = depart("blue", 40, 100);
  assert.equal(w.contracts.venture, null);
  assert.equal(cash(), 200);
  assert.equal(returned, 200);
});

test("a short author refund preserves the other founder's stake and allows a clamped final pledge", () => {
  const { w, returned, cash, deal } = depart("blue", 40, 7.75);
  assert.equal(returned, 147);
  assert.equal(cash(), 160);
  assert.equal(w.players.red.actor.inventory.circulation.balances.industry, 0.75);
  const v = w.contracts.venture;
  assert.equal(v.author, "red");
  assert.equal(v.funded, 93);
  assert.deepEqual(v.pledges, { red: 40 });
  assert.equal(deal({ kind: "cancelVenture" }), false);
  assert.ok(deal({ kind: "pledge", amount: 20 }));
  assert.ok(deal({ kind: "pledge", amount: 20 }));
  assert.equal(cash(), 133);
  assert.equal(w.contracts.venture.funded, 120);
  assert.equal(w.contracts.venture.until, 24);
  assert.equal(w.contracts.history[0].author, "red");
});

test("the successor and the original author can cancel once industry covers only the live stake", () => {
  for (const [author, stake, returned] of [
    ["blue", 40, 147],
    ["red", 60, 167],
  ]) {
    const { w, returned: refund, cash, deal } = depart(author, 40, 7.75);
    assert.equal(refund, returned);
    assert.equal(w.contracts.venture.funded, 93);
    assert.deepEqual(w.contracts.venture.pledges, { red: stake });
    setIndustry(w, stake);
    assert.ok(deal({ kind: "cancelVenture" }));
    assert.equal(w.contracts.venture, null);
    assert.equal(cash(), 200);
    assert.equal(w.players.red.actor.inventory.circulation.balances.industry, 0);
  }
});

test("a sole departing author recovers available whole dollars without leaving a venture", () => {
  const { w, returned } = depart("blue", 0, 7.75);
  assert.equal(returned, 147);
  assert.equal(w.contracts.venture, null);
  assert.equal(w.players.red.actor.inventory.circulation.balances.industry, 0.75);
});
