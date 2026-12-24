import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { createDistrict, cycleMs } from "../src/economy/district";
import { createInventory, Resource } from "../src/economy/inventory";
import { landStock, validSources } from "../src/economy/sources";
import { validNetwork } from "../src/economy/logistics";
import { worldId, worldMin, worldMax } from "../src/economy/world";

const start = () =>
  createRoot(() => {
    const inventory = createInventory();
    const d = createDistrict(
      inventory,
      () => 17,
      () => 1,
      () => false,
      { train: () => {}, brokerage: () => 0 },
    );
    d.found("builder", "Kay");
    const step = (n = 1) => d.advance((d.state().cycle + n) * cycleMs);
    const harvest = (i: number) => d.logistics.source(i)!;
    return {
      d,
      network: () => d.state().network,
      harvest,
      ops: d.logistics,
      inventory,
      stock: inventory.resources,
      step,
    };
  });

test("reserves depend on the land and seed and need no world-sized grid", () => {
  const { network } = start();
  const i = worldId(worldMin, worldMax);
  const sample = (terrain: "grass" | "loam" | "grove", kind: "farm" | "mill") =>
    landStock(network().sources, 17, i, terrain, kind, 0, "builder");
  expect(sample("grass", "farm")).toEqual(sample("grass", "farm"));
  expect(sample("loam", "farm").capacity).toBeGreaterThan(sample("grass", "farm").capacity);
  expect(sample("grove", "mill").renewal).toBeGreaterThan(sample("grass", "mill").renewal);
  expect(Object.keys(network().sources)).toHaveLength(0);
});

test.each(["farm", "mill"] as const)(
  "%s draws every output unit from the parcel, waits for a new harvest and recovers when rested",
  (kind) => {
    const { d, step, harvest, ops, inventory, stock } = start();
    const good = kind === "farm" ? Resource.Food : Resource.Commodities;
    const i = 274;
    d.build(i, kind);
    d.build(i + 1, "depot"); // Clear the larger spring batches before the next harvest.
    d.manage(i, "upgrade");
    d.manage(i, "upgrade");
    const full = harvest(i).capacity;
    let waits = 0;
    for (let turn = 0; turn < 65; turn++) {
      if (d.state().plots[i].wear >= 68) d.maintain(i);
      if (stock()[good]) inventory.removeResource(good, stock()[good]);
      const before = harvest(i);
      const available = Math.min(full, before.stock + (before.next === 1 ? before.renewal : 0));
      const produced = d.state().produced;
      const batches = ops.shop(i).batches;
      step();
      const drawn = d.state().produced - produced;
      expect(harvest(i).stock).toBe(available - drawn);
      expect(harvest(i).stock).toBeGreaterThanOrEqual(0);
      if (!drawn) {
        waits++;
        expect(ops.shop(i).batches).toBe(batches);
        expect(d.production(i)?.reason).toBe("regrowing");
      }
    }
    expect(waits).toBeGreaterThan(0);
    d.manage(i, "pause");
    step(harvest(i).interval * 2);
    expect(harvest(i).stock).toBe(full);
    expect(validNetwork(d.state())).toBe(true);
  },
);

test("harvest history survives moves, changes of crop, demolition and reload", () => {
  const { d, step, harvest, network } = start();
  d.build(274, "mill");
  step(2);
  const before = harvest(274);
  expect(before.stock).toBeLessThan(before.capacity);
  d.move(274, 275);
  expect(harvest(275).stock).toBe(harvest(275).capacity);
  d.build(274, "farm");
  expect(harvest(274).stock).toBe(harvest(274).capacity);
  d.manage(274, "remove");
  const saved = structuredClone(d.state());
  step(15);
  d.restore(saved);
  d.build(274, "mill");
  expect(harvest(274)).toEqual(before);
  expect(Object.keys(network().sources)).toEqual(["274"]);
});

test("tending consumes nursery inputs once and doubles the next three natural harvests", () => {
  const { d, step, harvest, ops, stock, inventory } = start();
  d.build(274, "farm");
  d.manage(274, "upgrade");
  d.manage(274, "upgrade");
  for (let i = 0; i < 30 && harvest(274).stock >= 9; i++) {
    inventory.removeResource(Resource.Food, stock().Food);
    step();
  }
  ops.tend(274);
  expect(harvest(274).tended).toBe(0);
  inventory.addResource(Resource.Commodities, 2);
  const before = stock().Food;
  const old = harvest(274);
  ops.tend(274);
  ops.tend(274);
  expect(harvest(274).stock).toBe(old.stock);
  expect(stock()).toMatchObject({ Food: before - 2, Commodities: 1 });
  d.manage(274, "pause");
  step(old.next);
  expect(harvest(274)).toMatchObject({ stock: old.capacity, tended: 2 });
  step(old.interval * 2);
  expect(harvest(274).tended).toBe(0);
});

test("an organized crew can stop one minimum-rate workshop without collecting wages or cutting trees", () => {
  const { d, inventory, step, harvest, ops, network } = start();
  d.build(274, "farm");
  d.build(275, "mill");
  ops.employ(275);
  step(2);
  expect(ops.shop(275).shift).toBe("working");
  const wages = network().wages;
  const before = harvest(275);
  const batches = ops.shop(275).batches;
  const owner = ops.shop(274).batches;
  inventory.circulation.update({ strike: 275 });
  expect(d.production(275)?.reason).toBe("strike");
  step();
  expect(ops.shop(274).batches).toBe(owner + 1);
  expect(ops.shop(275).batches).toBe(batches);
  expect(network().wages).toBe(wages);
  expect(harvest(275).stock).toBe(Math.min(before.capacity, before.stock + (before.next === 1 ? before.renewal : 0)));
  inventory.circulation.update({ strike: 275 });
  ops.setWage(275, 2);
  expect(d.production(275)?.reason).toBe("running");
  step();
  expect(network().wages).toBeCloseTo(wages + 1.4);
  expect(ops.shop(275).batches).toBe(batches + 1);
  inventory.circulation.update({ strike: 274 });
  ops.setWage(274, 2);
  expect(ops.shop(274).wageBand).toBe(0);
  expect(d.production(274)?.reason).toBe("running");
});

test("voluntary rates follow the job and never undercut a new minimum", () => {
  const { d, ops, inventory, step } = start();
  d.build(274, "farm");
  d.build(275, "mill");
  ops.employ(275);
  ops.setWage(275, 1);
  expect(ops.rate(275)).toBeCloseTo(1.2);
  d.move(275, 276);
  expect(ops.shop(276).wageBand).toBe(1);
  const s = structuredClone(d.state());
  s.council.code.wages = 2;
  d.restore(s);
  ops.setWage(276, 0);
  expect(ops.shop(276).wageBand).toBe(1);
  expect(ops.rate(276)).toBeCloseTo(1.4);
  step(2);
  inventory.circulation.update({ strike: 276 });
  expect(d.production(276)?.reason).toBe("running");
});

test("network validation rejects future harvests, invalid cells, fake stock, and illegal pay bands", () => {
  const { d, step } = start();
  d.build(274, "mill");
  step();
  const changed = structuredClone(d.state());
  const field = changed.network.sources[274].mill!;
  expect(validNetwork(changed)).toBe(true);
  for (const key of ["cycle", "stock", "tended"] as const) {
    const was = field[key];
    field[key] = key === "cycle" ? changed.cycle + 1 : -1;
    expect(validNetwork(changed)).toBe(false);
    field[key] = was;
  }
  changed.network.sources[-1] = { mill: field };
  expect(validNetwork(changed)).toBe(false);
  delete changed.network.sources[-1];
  Object.assign(changed.network.shops[274], { wageBand: 3 });
  expect(validNetwork(changed)).toBe(false);
});

test("automatic machinery respects the harvest and cannot run against full storage", () => {
  const { d, stock, step, inventory, harvest, ops, network } = start();
  d.build(274, "farm");
  const ready = structuredClone(d.state());
  ready.academy.tech.push("automation", "robotics", "agronomy");
  d.restore(ready);
  inventory.addResource(Resource.Engines, 2);
  ops.automate(274);
  expect(ops.shop(274).shift).toBe("machine");
  inventory.addResource(Resource.Food, d.capacity());
  step();
  expect(d.production(274)?.status).toBe("full");
  expect(network().sources).toEqual({});
  inventory.removeResource(Resource.Food, stock().Food);
  inventory.circulation.update({ strike: 274 });
  expect(d.production(274)?.reason).toBe("running");
  step();
  const field = harvest(274),
    drawn = field.capacity - field.stock;
  expect(drawn).toBe(d.state().produced);
  expect(drawn).toBeGreaterThan(3);
  expect(network().wages).toBe(0);
  expect(inventory.circulation.state().history).toContainEqual(
    expect.objectContaining({ from: "land", to: "factory", item: "Food", amount: drawn }),
  );
});

test("tool batches exhaust the local vein and prospecting doubles three seam renewals", () => {
  const { d, step, harvest, ops, inventory, stock, network } = start();
  const i = 274;
  d.build(i, "forge");
  d.build(i + 1, "depot");
  d.build(i - 1, "turbine");
  d.manage(i, "upgrade");
  d.manage(i, "upgrade");
  const field = harvest(i);
  expect(field.kind).toBe("forge");
  expect(field.interval).toBeGreaterThan(landStock({}, 17, i, "grove", "mill", 0, "classic").interval);
  expect(landStock({}, 17, i, "ore", "forge", 0, "classic").capacity).toBeGreaterThan(field.capacity);
  inventory.addResource(Resource.Commodities, 2000);
  for (let turn = 0; turn < 160 && d.production(i)?.reason !== "depleted"; turn++) {
    if (d.state().plots[i].wear >= 68) d.maintain(i);
    inventory.removeResource(Resource.Tools, stock().Tools);
    const before = harvest(i);
    const output = d.state().produced;
    step();
    const available = Math.min(before.capacity, before.stock + (before.next === 1 ? before.renewal : 0));
    expect(harvest(i).stock).toBe(available - (d.state().produced - output));
  }
  expect(d.production(i)?.reason).toBe("depleted");
  expect(ops.shop(i).batches).toBeGreaterThan(0);
  expect(validNetwork(d.state())).toBe(true);
  inventory.removeResource(Resource.Tools, stock().Tools);
  ops.tend(i);
  expect(harvest(i).tended).toBe(0);
  inventory.addResource(Resource.Tools, 2);
  const timber = stock().Commodities;
  ops.tend(i);
  ops.tend(i);
  expect(stock()).toMatchObject({ Tools: 1, Commodities: timber - 1 });
  expect(harvest(i).tended).toBe(3);
  d.manage(i, "pause");
  step(harvest(i).next);
  expect(harvest(i)).toMatchObject({ stock: field.capacity, tended: 2 });
  const seam = network().sources[i].forge!;
  for (const invalid of [{ stock: -1 }, { stock: 121 }, { tended: 4 }, { cycle: d.state().cycle + 1 }]) {
    expect(validSources({ [i]: { forge: { ...seam, ...invalid } } }, d.state().cycle)).toBe(false);
  }
  expect(validSources(network().sources, d.state().cycle)).toBe(true);
});
