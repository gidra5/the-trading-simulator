import { ProgressionNode } from "../src/progression/data";
import { createRoot } from "solid-js";
import { test, expect } from "vitest";
import { auctionCycles, catalog, newAuction, validAuction } from "../src/economy/auction";
import { createDistrict, cycleMs, goods, type Charter } from "../src/economy/district";
import { createInventory, Resource } from "../src/economy/inventory";

const { Money, Food, Commodities, Tools, Engines, Medicine } = Resource;
function setup(charter: Charter | null = null) {
  const inventory = createInventory();
  const licenses = new Set<ProgressionNode>();
  const city = createRoot(() =>
    createDistrict(
      inventory,
      () => 5,
      () => 1,
      (node) => licenses.has(node),
      { train: () => {}, brokerage: () => 0 },
    ),
  );
  city.restore({ ...city.state(), deliveries: 8, stage: 2, charter });
  for (const resource of [...goods, Money]) inventory.addResource(resource, 80);
  const state = () => city.state().auction;
  const run = (steps: number) => {
    for (let i = 0; i < steps; i++) {
      city.advance((city.state().cycle + 1) * cycleMs);
      expect(validAuction(state())).toBe(true);
    }
  };
  return { room: city.auction, state, run, inventory, city, licenses };
}

test("eight deliveries unlock binding listings and barter. Short stock or ad funds cannot consume goods", () => {
  const { room, state, city, inventory } = setup();
  city.restore({ ...city.state(), deliveries: 7 });
  const initial = inventory.snapshot();
  room.list("radio", true, false);
  room.swap(Food, Tools, 1);
  expect(inventory.snapshot()).toEqual(initial);
  expect(state()).toEqual(newAuction());
  city.restore({ ...city.state(), deliveries: 8 });
  inventory.removeResource(Money, 30);
  room.list("radio", true, false);
  expect(inventory.resources().Commodities).toEqual(80);
  inventory.removeResource(Tools, 76);
  room.list("radio", false, false);
  expect(state().live).toBeNull();
  expect(city.state().ledger).toEqual([]);
});

test("advertising attracts a fourth bidder, consumes a single recipe and pays the last bid only once", () => {
  const { room, state, inventory, city, run } = setup("merchant");
  expect(room.featured()).toBe("radio");
  expect(room.opening("radio")).toBe(Math.round(catalog.radio.opening * 1.25));
  expect(room.paperRate()).toBe(40);
  room.list("radio", true, false);
  room.list("tonic", true, false);
  expect(inventory.resources()).toMatchObject({ Commodities: 68, Tools: 75, Medicine: 80 });
  expect(city.state().ledger).toMatchObject([{ kind: "auction", amount: -40 }]);
  run(auctionCycles - 1);
  const live = state().live!;
  expect(live.bids[1].bidder).toBe("york");
  const winner = live.bids.at(-1)!;
  expect(winner.amount).toBeGreaterThan(live.bids[0].amount);
  expect(inventory.resources().Money).toBe(40);
  run(5);
  expect(room.featured()).toBe("tonic");
  expect(inventory.resources().Money).toBe(40 + winner.amount);
  expect(city.state().earned).toBe(winner.amount);
  expect(state().live).toBeNull();
  expect(state().recent).toEqual([{ product: "radio", promoted: true, ...winner }]);
  expect(state().sold.radio).toBe(1);
});

test("limited edition runs sell out, with one extra edition for manufacturers", () => {
  for (const charter of [null, "maker"] as const) {
    const { room, state, run, inventory } = setup(charter);
    expect(room.editions()).toBe(charter ? 4 : 3);
    for (let i = 0; i < room.editions(); i++) {
      room.list("express", false, false);
      run(auctionCycles);
    }
    const before = inventory.snapshot();
    room.list("express", false, false);
    expect(inventory.snapshot()).toEqual(before);
    expect(state().live).toBeNull();
    expect(state().sold.express).toBe(room.editions());
    expect(room.canList("radio", false)).toBe(true);
  }
});

test("commodity swaps honor the live offer, warehouse and one shared cooldown for all pairs", () => {
  const { room, state, run, city, inventory } = setup("broker");
  const before = inventory.snapshot();
  expect(room.quote(Food, Food, 1).status).toBe("same");
  for (const n of [0, 1.2, 11]) {
    room.swap(Food, Tools, n);
    expect(room.quote(Food, Tools, n).status).toBe("invalid");
  }
  expect(room.quote(Food, Engines, 10).status).toBe("short");
  room.swap(Food, Engines, 10);
  expect(inventory.snapshot()).toEqual(before);
  expect(room.quote(Food, Tools, 2)).toEqual({ cost: 12, status: "ready" });
  city.restore({ ...city.state(), pressure: { ...city.state().pressure, Food: 0.2 } });
  expect(room.quote(Food, Tools, 2).cost).toBe(10);
  room.swap(Food, Tools, 2);
  room.swap(Engines, Commodities, 5);
  expect(inventory.resources()).toMatchObject({ Food: 70, Tools: 82, Engines: 80, Commodities: 80 });
  run(3);
  expect(room.quote(Engines, Medicine, 1).status).toBe("closed");
  run(1);
  inventory.addResource(Medicine, city.capacity() - inventory.resources().Medicine);
  expect(room.quote(Engines, Medicine, 1).status).toBe("full");
  room.swap(Engines, Medicine, 1);
  expect(state().swaps).toBe(1);
  room.swap(Engines, Commodities, 5);
  expect(state().swaps).toBe(2);
  expect(inventory.resources().Commodities).toBe(85);
});

test("restoring a running auction repeats bids and settlement. Invalid and unbounded bid histories are rejected", () => {
  const { city, room, state, run } = setup();
  room.list("radio", false, false);
  run(4);
  const mid = structuredClone(city.state());
  const live = mid.auction.live!;
  expect(validAuction({ ...mid.auction, live: { ...live, bids: [] } })).toBe(false);
  expect(validAuction({ ...mid.auction, live: { ...live, bids: Array(9).fill(live.bids[0]) } })).toBe(false);
  expect(validAuction({ ...mid.auction, live: { ...live, bids: [{ ...live.bids[0], amount: 9999 }] } })).toBe(false);
  expect(validAuction({ ...mid.auction, live: { ...live, bids: [{ ...live.bids[0], bidder: "york" }] } })).toBe(false);
  run(4);
  const replay = setup();
  replay.city.restore(mid);
  replay.run(4);
  expect(replay.state()).toEqual(state());
  for (let i = 0; i < 5; i++) {
    room.list("radio", false, false);
    run(auctionCycles);
  }
  expect(state().sold.radio).toBe(6);
  expect(state().recent).toHaveLength(4);
});

test("the builder campaign can post a lot and barter without freight progress", () => {
  const { city, room, state } = setup();
  city.restore({ ...city.state(), deliveries: 0, campaign: { ...city.state().campaign, mode: "builder" } });
  room.list("tonic", false, false);
  room.swap(Food, Tools, 1);
  expect(state().swaps).toBe(1);
  expect(state().live?.product).toBe("tonic");
});

test("the seller can take a standing bid halfway through a sale and free the floor for another lot", () => {
  const { room, state, run, city } = setup();
  room.list("tonic", false, false);
  run(3);
  room.close();
  expect(state().live).toBeTruthy();
  run(1);
  const standing = state().live!.bids.at(-1)!;
  room.close();
  room.close();
  expect(state().recent[0]).toMatchObject(standing);
  expect(city.state().earned).toEqual(standing.amount);
  expect(room.canList("radio", false)).toBe(true);
});

test("the engineering license opens every commodity and the Market Hall without requiring land", () => {
  const { city, room, state, licenses } = setup();
  city.restore({ ...city.state(), deliveries: 0, stage: 0 });
  expect(room.canList("radio", false)).toBe(false);
  licenses.add(ProgressionNode.Engineering);
  expect(goods.every(city.unlocked)).toBe(true);
  room.list("radio", false, false);
  expect(state().live?.product).toBe("radio");
  expect(room.quote(Commodities, Food, 1).status).toBe("full");
});

test("a competing settlement can exhaust the auction house, returning unsold goods without a phantom sale", () => {
  const { room, state, inventory, city, run } = setup("maker");
  const { circulation } = inventory;
  const before = inventory.resources();
  room.list("express", false, false);
  run(auctionCycles - 1);
  expect(state().live?.bids.length).toBeGreaterThan(0);
  expect(circulation.transfer("auction", "industry", circulation.balance("auction"))).toBe(true);
  run(1);
  expect(state().live).toBeNull();
  expect(state().sold.express).toBe(0);
  expect(state().recent).toHaveLength(0);
  expect(city.state().earned).toBe(0);
  expect(inventory.resources()).toEqual(before);
  room.close();
  expect(inventory.resources()).toEqual(before);
});
