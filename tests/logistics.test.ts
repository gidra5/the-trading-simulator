import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { createDistrict, cycleMs } from "../src/economy/district";
import { createInventory, Resource } from "../src/economy/inventory";
import { validNetwork } from "../src/economy/logistics";
import { worldId } from "../src/economy/world";

const start = () =>
  createRoot(() => {
    const inv = createInventory();
    const d = createDistrict(
      inv,
      () => 17,
      () => 1,
      () => false,
      { train: () => {}, brokerage: () => 0 },
    );
    d.found("builder", "Ann");
    const step = (cycles = 1) => d.advance((d.state().cycle + cycles) * cycleMs);
    return { d, inv, step, ops: d.logistics, stock: inv.resources, n: () => d.state().network };
  });
test("a vacant shop waits, hires, commutes, earns wages, goes home, and can be automated", () => {
  const { d, inv, ops, step, stock, n } = start();
  d.build(274, "farm");
  d.build(275, "clinic");
  expect(ops.connect(274, 275)).toBe(true);
  expect(ops.connect(275, 274)).toBe(false);
  step(4);
  expect(ops.shop(275)).toMatchObject({ shift: "vacant", batches: 0, input: { Food: 9 } });
  expect(stock().Food).toBe(0);
  ops.employ(275);
  step();
  expect(n().trips.some((t) => t.kind === "commute")).toBe(true);
  step(2);
  expect(stock().Medicine).toBeGreaterThan(0);
  expect(n().wages).toBe(2);
  step(7);
  expect(n().trips.some((t) => t.kind === "return")).toBe(true);
  ops.employ(275);
  inv.addResource(Resource.Engines, 2);
  ops.automate(275);
  expect(ops.shop(275).shift).toBe("vacant");
  d.register("First Street");
  d.hire("engineer");
  ops.automate(275);
  expect(stock().Engines).toBe(0);
  expect(ops.shop(275).shift).toBe("machine");
  const wages = n().wages;
  step(10);
  expect(n().wages).toBe(wages);
  expect(ops.shop(275).batches).toBe(18);
  expect(validNetwork(d.state())).toBe(true);
});
test("a moved delivery follows the workplace and closing it recovers every unit", () => {
  const { d, ops, n, step, stock } = start();
  d.build(274, "mill");
  d.build(275, "forge");
  ops.connect(274, 275);
  step();
  d.manage(274, "pause");
  d.move(275, 298);
  expect(ops.line(274)?.to).toBe(298);
  expect(n().trips[0].destination).toBe(298);
  step();
  const forwarded = n().trips.find((t) => t.good === Resource.Commodities)!;
  expect(forwarded.path[0]).toBe(275);
  expect(forwarded.path.at(-1)).toBe(298);
  expect(ops.shop(298).input).toEqual({});
  step();
  expect(ops.shop(298).input.Commodities).toBe(2);
  d.manage(274, "pause");
  step();
  d.manage(298, "remove");
  d.manage(274, "remove");
  expect(n().lines).toHaveLength(0);
  expect(n().trips.find((t) => t.good === Resource.Commodities)?.destination).toBeNull();
  step(4);
  expect(stock().Commodities).toBe(4);
  expect(validNetwork(d.state())).toBe(true);
});
test("neighboring workshops reserve real plots and settle purchases against their physical stock", () => {
  const { d, n, ops, step, stock } = start();
  d.build(274, "farm");
  d.build(275, "depot");
  step();
  const site = n().sites.find((s) => s.firm === "riverside")!;
  expect(d.isOpen(site.i)).toBe(false);
  d.build(site.i, "mill");
  expect(d.state().plots[site.i]).toBeUndefined();
  expect(ops.connect(274, site.i)).toBe(true);
  expect(ops.connect(site.i, 275)).toBe(true);
  step(18);
  expect(n().purchases).toBeGreaterThan(0);
  expect(stock().Medicine).toBeGreaterThan(0);
  expect(d.state().neighbors.firms.riverside.made).toBeGreaterThanOrEqual(n().purchases);
  expect(validNetwork(d.state())).toBe(true);
});

test("the hiring hall fills later vacancies when families move in", () => {
  const { d, n, ops, step, inv } = start();
  for (let i = 0; i < 15; i++) d.build(216 + (i % 7) + 24 * Math.floor(i / 7), "farm");
  d.build(300, "homes");
  inv.addResource(Resource.Food, 30);
  ops.recruit();
  const vacancies = () => Object.values(n().shops).filter((s) => s.shift === "vacant").length;
  expect(vacancies()).toBe(2);
  step(9);
  expect(vacancies()).toBe(0);
  expect(n().trips.some((t) => t.kind === "commute" || t.kind === "return")).toBe(true);
  expect(validNetwork(d.state())).toBe(true);
});

test("moving or swapping jobs checks the net demand for workers on both sides of a district line", () => {
  const { d, ops, n } = start();
  const east = (k: number) => worldId(32 + (k % 4), 9 + Math.floor(k / 4));
  d.build(274, "farm");
  d.build(275, "mill");
  ops.employ(275);
  for (let k = 0; k < 12; k++) {
    d.build(east(k), "farm");
    ops.employ(east(k));
  }
  d.build(east(12), "farm");
  expect(ops.available("foundry")).toBe(0);
  const old = n();
  const shortage = { reason: "workers", area: "foundry" };
  expect(d.move(275, east(13))).toEqual(shortage);
  expect(d.move(275, east(12))).toEqual(shortage);
  expect(d.move(east(12), 275)).toEqual(shortage);
  expect(n()).toBe(old);
  expect(d.state().plots[275].kind).toBe("mill");
  expect(d.state().plots[east(13)]).toBeUndefined();
  expect(d.move(275, east(0))).toBeNull();
  expect(d.state().plots[east(0)].kind).toBe("mill");
  expect(ops.available("foundry")).toBe(0);
  expect(ops.available("riverside")).toBe(11);
  // Owner-operated sites do not reserve a place in the local labor pool.
  expect(d.move(274, east(13))).toBeNull();
  expect(ops.shop(east(13)).shift).toBe("owner");
  ops.employ(east(1));
  expect(d.move(275, east(12))).toBeNull();
  expect(ops.available("foundry")).toBe(0);
  expect(ops.available("riverside")).toBe(12);
  expect(validNetwork(d.state())).toBe(true);
});

test.each(["forge", "depot"] as const)("a relocated %s gets its incoming cart via rail exactly once", (kind) => {
  const { d, ops, n, step, stock } = start();
  const mill = worldId(14, 11),
    old = worldId(15, 11),
    remote = worldId(15 - 5208 * 96, 11 + 5208 * 96);
  d.build(mill, "mill");
  d.build(old, kind);
  expect(ops.connect(mill, old)).toBe(true);
  step();
  d.manage(mill, "pause");
  const shipment = () => n().trips.find((t) => t.good === Resource.Commodities);
  const units = shipment()!.units;
  const received = () => (kind === "forge" ? (ops.shop(remote).input.Commodities ?? 0) : stock().Commodities);
  expect(d.move(old, remote)).toBeNull();
  expect(shipment()!.destination).toBe(remote);
  expect(shipment()!.path.at(-1)).toBe(old);
  step();
  expect(received()).toBe(0);
  expect(shipment()).toMatchObject({ kind: "transfer", destination: remote });
  expect(shipment()!.path[0]).toBe(old);
  const { cycles } = ops.transit(old, remote);
  step();
  expect(shipment()!.kind).toBe("rail");
  expect(validNetwork(d.state())).toBe(true);
  d.restore(JSON.parse(JSON.stringify(d.state())));
  step(cycles - 2);
  expect(shipment()!.kind).toBe("freight");
  expect(received()).toBe(0);
  step();
  expect(received()).toBe(units);
  expect(shipment()).toBeUndefined();
  expect(validNetwork(d.state())).toBe(true);
});

test("disconnecting a route cannot send a cart beyond its range before rail is researched", () => {
  const { d, ops, n, step } = start();
  const remote = worldId(15 - 480, 11);
  d.build(274, "mill");
  d.build(275, "forge");
  d.restore({ ...d.state(), campaign: { ...d.state().campaign, mode: "classic" } });
  expect(ops.connect(274, 275)).toBe(true);
  step();
  d.manage(274, "pause");
  expect(d.move(275, remote)).toEqual({ reason: "range" });
  ops.connect(274, null);
  const before = n();
  expect(d.move(275, remote)).toEqual({ reason: "inTransit" });
  expect(n()).toBe(before);
  expect(d.state().plots[remote]).toBeUndefined();
  step();
  expect(d.move(275, remote)).toBeNull();
  expect(ops.shop(remote).input.Commodities).toBe(2);
  expect(validNetwork(d.state())).toBe(true);
});

test("an inbound cart outside the current rail concession unloads to storage without losing its load", () => {
  const { d, ops, n, step, stock } = start();
  d.build(274, "mill");
  d.build(275, "forge");
  expect(ops.connect(274, 275)).toBe(true);
  step();
  d.manage(274, "pause");
  ops.connect(274, null);
  const remote = worldId(15 - 480, 11);
  expect(d.move(275, remote)).toBeNull();
  const units = n().trips.find((t) => t.good === Resource.Commodities)!.units;
  d.restore({ ...d.state(), campaign: { ...d.state().campaign, mode: "classic" } });
  expect(validNetwork(d.state())).toBe(true);
  step(3);
  expect(validNetwork(d.state())).toBe(true);
  expect(stock().Commodities).toEqual(units);
  expect(n().trips.some((t) => t.good)).toBe(false);
  expect(ops.shop(remote).input.Commodities).toBeUndefined();
});
