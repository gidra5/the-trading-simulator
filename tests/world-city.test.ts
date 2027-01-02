import { createRoot } from "solid-js";
import { ProgressionNode } from "../src/progression/data";
import { expect, test } from "vitest";
import { createDistrict, cycleMs } from "../src/economy/district";
import { createInventory } from "../src/economy/inventory";
import { validNetwork } from "../src/economy/logistics";
import { worldId, worldMin, worldMax } from "../src/economy/world";
import { adjoining } from "../src/economy/terrain";

function city() {
  return createRoot(() => {
    const inv = createInventory();
    const d = createDistrict(
      inv,
      () => 1729,
      () => 1,
      (node) => node === ProgressionNode.Science || node === ProgressionNode.Engineering,
      { train: () => {}, brokerage: () => 0 },
    );
    d.found("builder", "Ann");
    return { d, stock: inv.resources, advance: (n: number) => d.advance((d.state().cycle + n) * cycleMs) };
  });
}
test("a single construction plan and a staffed production line span the Ironworks boundary", () => {
  const { d, advance, stock } = city();
  const garden = worldId(23, 11),
    pharmacy = worldId(24, 11),
    depot = worldId(25, 11);
  d.center(garden);
  d.sketch(garden, "farm");
  d.center(pharmacy);
  d.sketch(pharmacy, "clinic");
  d.sketch(depot, "depot");
  expect(d.draft()).toHaveLength(3);
  d.construct();
  expect(d.state().metro.current).toBe("foundry");
  expect(d.production(pharmacy)?.connected).toBe(true);
  expect(d.logistics.connect(garden, pharmacy)).toBe(true);
  d.logistics.employ(pharmacy);
  advance(1);
  const shipment = d.state().network.trips.find((t) => t.good === "Food");
  expect(shipment?.path).toEqual([garden, pharmacy]);
  d.restore(JSON.parse(JSON.stringify(d.state())));
  advance(6);
  expect(stock().Medicine).toBeGreaterThan(0);
  expect(d.state().metro.production.riverside).toBeGreaterThan(0);
  expect(d.state().metro.production.foundry).toBeGreaterThan(0);
  expect(validNetwork(d.state())).toBe(true);
});
test("remote industrial sites use the local railhead and sparse saves even near the edge", () => {
  const { d, advance, stock } = city();
  const station = worldId(16 - 5208 * 96, 11 + 5208 * 96);
  expect(d.land(station)).toBe("station");
  const [a, b, c] = adjoining(station);
  d.center(a);
  d.build(a, "mill");
  d.build(b, "forge");
  d.pave(c);
  expect(d.links().has(c)).toBe(true);
  expect(d.logistics.connect(a, b)).toBe(true);
  d.logistics.employ(b);
  advance(1);
  expect(d.state().network.trips.find((t) => t.destination === b && t.kind === "commute")?.path).toEqual([station, b]);
  const raw = JSON.stringify(d.state().plots);
  expect(Object.keys(JSON.parse(raw))).toHaveLength(2);
  // Two sparse plots now also store their local stock caps.
  expect(raw.length).toBeLessThan(180 + 2 * ',"cap":null'.length);
  d.move(a, 274);
  expect(d.state().plots[274]?.kind).toBe("mill");
  expect(d.logistics.transit(274, b).rail).toBe(true);
  advance(8);
  expect(stock().Tools).toBeGreaterThan(0);
  for (const x of [worldMin, worldMax])
    for (const y of [worldMin, worldMax]) {
      d.center(worldId(x, y));
      expect(d.state().metro.center).toBe(worldId(x, y));
    }
  expect(validNetwork(d.state())).toBe(true);
});
test("unclaimed land can be inspected before buying rights, but cannot be built on", () => {
  const { d } = city();
  d.restore({ ...d.state(), metro: { ...d.state().metro, open: ["riverside"] } });
  const remote = worldId(24, 11);
  d.center(remote);
  d.build(remote, "farm");
  d.pave(remote);
  expect(d.state().metro.current).toBe("foundry");
  expect(d.state().plots[remote]).toBeUndefined();
  expect(d.state().roads).toEqual([]);
});

test("distant freight boards the train, survives a reload, then arrives by cart exactly once", () => {
  const { d, advance, stock } = city();
  const mill = worldId(15, 11),
    forge = worldId(15 - 5208 * 96, 11 + 5208 * 96);
  d.build(mill, "mill");
  d.build(forge, "forge");
  expect(d.logistics.connect(mill, forge)).toBe(true);
  const { cycles, rail } = d.logistics.transit(mill, forge);
  expect(rail).toBe(true);
  const shipment = () => d.state().network.trips.find((t) => t.good === "Commodities")!;
  advance(1);
  d.manage(mill, "pause");
  expect(shipment().kind).toBe("transfer");
  const units = shipment().units;
  advance(1);
  expect(shipment().kind).toBe("rail");
  expect(shipment().path).toHaveLength(2);
  expect(validNetwork(d.state())).toBe(true);
  d.restore(JSON.parse(JSON.stringify(d.state())));
  advance(cycles - 2);
  expect(shipment().kind).toBe("freight");
  expect(d.logistics.shop(forge).input).toEqual({});
  advance(1);
  expect(d.logistics.shop(forge).input.Commodities).toBe(units);
  expect(shipment()).toBeUndefined();
  d.manage(forge, "remove");
  expect(stock().Commodities).toBe(units);
  expect(validNetwork(d.state())).toBe(true);
});
test("rail signals extend delivery beyond cart range in a working career", () => {
  const { d } = city();
  const farm = worldId(15, 11),
    store = worldId(15 - 480, 11);
  d.build(farm, "farm");
  d.build(store, "depot");
  d.restore({ ...d.state(), deliveries: 5, campaign: { ...d.state().campaign, mode: "classic" } });
  expect(d.logistics.connect(farm, store)).toBe(false);
  d.practice(500);
  d.learn("machining");
  d.learn("switchyard");
  expect(d.logistics.connect(farm, store)).toBe(true);
  expect(validNetwork(d.state())).toBe(true);
});
test("a named place can move the camera after a restore without changing development rights", () => {
  const { d } = city();
  const i = worldId(-495234, 452319);
  d.bookmark(i, " Pine Grove ");
  d.bookmark(i, "Freight yard");
  d.bookmark(-1, "Unknown");
  d.restore(JSON.parse(JSON.stringify(d.state())));
  expect(d.state().metro.bookmarks).toEqual([{ i, name: "Freight yard" }]);
  d.center(d.state().metro.bookmarks[0].i);
  expect(d.state().metro.current).toBe("uptown");
  d.bookmark(i, null);
  expect(d.state().metro.bookmarks).toEqual([]);
});
