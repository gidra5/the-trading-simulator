import { freightActivity } from "../src/simulation/types";
import { createRoot } from "solid-js";
import { test, expect } from "vitest";
import { createDistrict, cycleMs, goods, plans, stages } from "../src/economy/district";
import { createInventory, Resource } from "../src/economy/inventory";

const start = () =>
  createRoot(() => {
    const inventory = createInventory();
    const port = createDistrict(
      inventory,
      () => 17,
      () => 1,
      () => false,
      { train: () => {}, brokerage: () => 0 },
    );
    return { inventory, port, stock: inventory.resources };
  });

test("either starter charges its full price and earns a guaranteed first delivery exactly once", () => {
  for (const type of ["farm", "mill"] as const) {
    const { port, stock, inventory } = start();
    const price = plans[type].cost;
    inventory.addResource(Resource.Money, price - 1);
    port.build(274, type);
    expect(port.state().plots[274]).toBeUndefined();
    expect(port.state().contracts).toHaveLength(0);
    expect(stock().Money).toBe(price - 1);
    inventory.addResource(Resource.Money, 1);
    port.build(280, type);
    expect(port.state().plots[280]).toBeUndefined();
    port.build(274, type);
    expect(port.state().plots[274].paid).toBe(price);
    expect(port.state().network.shops[274].shift).toBe("owner");
    expect(stock().Money).toBe(0);
    port.build(275, type);
    expect(port.state().plots[275]).toBeUndefined();
    const first = port.state().contracts[0];
    port.advance(cycleMs);
    port.dispatch(first);
    expect(stock().Money).toBe(0);
    port.advance(2 * cycleMs);
    port.dispatch(first);
    port.dispatch(first);
    expect(stock().Money).toBe(55);
    expect(port.state().deliveries).toBe(1);
    expect(port.state().contracts).toHaveLength(2);
    port.advance(27 * cycleMs);
    expect(port.state().expired).toBe(0);
    expect(port.state().contracts.every((c) => c.due === 0)).toBe(true);
    const next = port.state().contracts[0];
    expect(port.canDispatch(next)).toBe(true);
    expect(next.cargo).toEqual(type === "farm" ? { Food: 12 } : { Commodities: 8 });
    port.dispatch(next);
    expect(port.state().contracts.filter((c) => c.due > 0)).toHaveLength(2);
  }
});

test("Open City keeps construction, blueprints and upgrades free and retains its own freight orders", () => {
  const { port, stock } = start();
  port.found("builder", "Jo");
  const { contracts } = port.state();
  const cash = stock().Money;
  expect(port.cost("homes", "riverside")).toBe(0);
  port.build(274, "homes");
  port.sketch(275, "mill");
  port.sketch(276, "road");
  expect(port.pricePlan()).toBe(0);
  port.construct();
  port.manage(275, "upgrade");
  expect(port.state().plots[275]).toMatchObject({ level: 2, paid: 0 });
  expect(port.state().contracts).toEqual(contracts);
  expect(stock().Money).toBe(cash);
});

test("placement, pause and swapping change real production, inventory never overflows", () => {
  const { port, inventory, stock } = start();
  port.restore({ ...port.state(), deliveries: 7 });
  inventory.addResource(Resource.Money, 1000);
  port.build(274, "mill");
  port.build(275, "forge");
  port.build(276, "turbine");
  port.logistics.employ(275);
  port.advance(cycleMs);
  expect(stock().Tools).toBe(0);
  expect(port.production(275)?.reason).toBe("commute");
  port.advance(cycleMs * 2);
  expect(port.state().network.trips.some((t) => t.good === "Tools" && t.units === 3)).toBe(true);
  port.manage(276, "pause");
  port.advance(cycleMs * 3);
  expect(stock().Tools).toBe(3);
  port.move(274, 298);
  expect(port.production(275)?.connected).toBe(false);
  port.advance(cycleMs * 4);
  expect(stock().Tools).toBe(5);
  port.advance(cycleMs * 100);
  expect(stock().Tools).toBe(port.capacity());
  expect(stock().Commodities).toBeLessThanOrEqual(port.capacity());
});

test("sales depress demand, routes honor reserves and floors, snapshots resume exactly", () => {
  const { port, inventory, stock } = start();
  port.restore({ ...port.state(), deliveries: 3 });
  inventory.addResource(Resource.Money, 500);
  inventory.addResource(Resource.Food, 15);
  port.build(274, "depot");
  const price = port.quoteTrade(Resource.Food, 1, "sale").price;
  port.setRoute(Resource.Food, { reserve: 10, floor: price + 1 });
  port.advance(cycleMs);
  expect(stock().Food).toBe(15);
  port.setRoute(Resource.Food, { reserve: 10, floor: 0 });
  port.advance(cycleMs * 3);
  expect(stock().Food).toBe(10);
  expect(port.quoteTrade(Resource.Food, 1, "sale").price).toBeLessThan(price);
  const copy = start();
  copy.inventory.restore(structuredClone(inventory.snapshot()));
  copy.port.restore(structuredClone(port.state()));
  port.advance(100 * cycleMs);
  for (let i = 4; i <= 100; i++) copy.port.advance(i * cycleMs);
  expect(copy.port.state()).toEqual(port.state());
  expect(copy.stock()).toEqual(stock());
});

test("landmark construction checks reputation, cash and cargo at every stage", () => {
  const { inventory, port, stock } = start();
  for (const stage of stages) {
    inventory.addResource(Resource.Money, stage.cash);
    for (const g of goods) inventory.addResource(g, stage.cargo[g] ?? 0);
    port.invest();
    expect(stock().Money).toBe(stage.cash);
    port.restore({ ...port.state(), deliveries: stage.deliveries });
    port.invest();
    expect(Object.values(stock()).every((v) => v === 0)).toBe(true);
  }
  expect(port.state().stage).toBe(stages.length);
});

test("staff earns wages before exports and resigns if payroll fails", () => {
  const { port, stock, inventory } = start();
  port.restore({ ...port.state(), deliveries: 4 });
  port.register("Signal Works");
  port.hire("engineer");
  port.hire("agent");
  inventory.addResource(Resource.Money, 14);
  port.advance(cycleMs);
  expect(stock().Money).toBe(0);
  expect(port.company().staff.length).toBe(2);
  port.advance(2 * cycleMs);
  expect(port.company().staff.length).toBe(0);
  expect(port.company().strikes).toBe(1);
});

test("public works accept partial loads and return deposits only when fulfilled", () => {
  const { port, inventory, stock } = start();
  port.restore({ ...port.state(), deliveries: 4 });
  port.register("Signal Works");
  inventory.addResource(Resource.Money, 180);
  port.bidFor("metro");
  expect(stock().Money).toBe(0);
  inventory.addResource(Resource.Tools, 18);
  port.supply();
  expect(port.company().remaining).toEqual({ Commodities: 30 });
  inventory.addResource(Resource.Commodities, 30);
  port.supply();
  port.supply();
  expect(stock().Money).toBe(1030);
  expect(port.company().wins.metro).toBe(1);
  port.bidFor("metro");
  expect(port.company().remaining).toEqual({ Tools: 27, Commodities: 45 });
  port.advance(18 * cycleMs);
  expect(port.company().failed).toBe(1);
  expect(stock().Money).toBe(760);
  expect(port.company().project).toBeNull();
});

test("a fresh city can finish Exchange Tower through production and trade alone", () => {
  const results: number[] = [];
  for (const seed of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 101, 492, 5876, 51325, 0xffffffff]) {
    createRoot((dispose) => {
      const inventory = createInventory();
      const stock = inventory.resources;
      const city = createDistrict(
        inventory,
        () => seed,
        () => 1,
        () => false,
        { train: () => {}, brokerage: () => 0 },
      );
      const { state } = city;
      inventory.addResource(Resource.Money, plans.farm.cost);
      city.build(274, "farm");
      city.logistics.recruit();
      for (let cycle = 1; cycle <= 400 && state().stage < stages.length; cycle++) {
        city.advance(cycleMs * cycle);
        const stage = stages[state().stage];
        if (state().deliveries < stage.deliveries) {
          for (const contract of state().contracts) if (city.has(contract.cargo)) city.dispatch(contract);
        }
        city.choose("maker");
        for (const [lot, kind] of [
          [275, "mill"],
          [298, "clinic"],
          [299, "forge"],
          [250, "farm"],
          [251, "mill"],
          [297, "works"],
          [273, "turbine"],
        ] as const) {
          if (!state().plots[lot]) city.build(lot, kind);
        }
        if (state().plots[297] && state().plots[299]?.level === 1) city.manage(299, "upgrade");
        for (const g of goods) {
          const reserve = Math.max(16, stage.cargo[g] ?? 0);
          if (stock()[g] >= reserve + 5) city.trade(g, 5, "sale");
        }
        city.invest();
        expect(Math.min(...Object.values(stock()))).toBeGreaterThanOrEqual(0);
      }
      expect(state().stage, `seed ${seed}, deliveries ${state().deliveries}: ${JSON.stringify(stock())}`).toBe(3);
      results.push(state().cycle);
      dispose();
    });
  }
  console.info("Cycles to finish", results);
});

test("bulk quotes match consecutive trades and the buyer cannot flip inventory at a profit", () => {
  const { port, inventory, stock } = start();
  port.restore({ ...port.state(), deliveries: 4, pressure: { ...port.state().pressure, Food: -0.6 } });
  port.register("Merchants");
  port.choose("merchant");
  port.hire("agent");
  inventory.addResource(Resource.Money, 1000);
  const five = port.quoteTrade(Resource.Food, 5, "purchase").price;
  for (let i = 0; i < 5; i++) port.trade(Resource.Food, 1, "purchase");
  expect(stock().Money).toBeCloseTo(1000 - five);
  const sale = port.quoteTrade(Resource.Food, 5, "sale").price;
  port.trade(Resource.Food, 5, "sale");
  expect(stock().Money).toBeCloseTo(1000 - five + sale);
  expect(stock().Money).toBeLessThan(1000);
  expect(stock().Food).toBe(0);
});

test("depots stop filling part way through a batch at the export floor", () => {
  const { port, inventory, stock } = start();
  port.restore({ ...port.state(), deliveries: 3 });
  inventory.addResource(Resource.Money, 200);
  inventory.addResource(Resource.Food, 10);
  port.build(274, "depot");
  const floor = port.quoteTrade(Resource.Food, 1, "sale").price;
  port.setRoute(Resource.Food, { reserve: 0, floor });
  port.advance(cycleMs);
  expect(stock().Food).toBe(9);
  expect(stock().Money).toBeCloseTo(35 + floor);
});

test("freight results move market interest between buyers and sellers, then fade", () => {
  const { port, inventory } = start();
  inventory.addResource(Resource.Money, plans.farm.cost);
  port.build(274, "farm");
  port.advance(2 * cycleMs);
  port.dispatch(port.state().contracts[0]);
  const base = [5, 10, 4, 6, 2, 2];
  expect(freightActivity(base, port.state().sentiment)).toEqual([6, 9, 4, 6, 2, 2]);
  port.advance(3 * cycleMs);
  expect(port.state().sentiment).toBeCloseTo(0.15);
  port.advance(6 * cycleMs);
  port.dispatch(port.state().contracts[0]);
  port.advance(31 * cycleMs);
  expect(port.state().sentiment).toBeLessThan(0);
  expect(freightActivity(base, port.state().sentiment)[1]).toBeGreaterThan(10);
  expect(base).toEqual([5, 10, 4, 6, 2, 2]);
});

test("the fair only counts new work, awards a larger founding grant and can be retried", () => {
  const { port, inventory } = start();
  port.startFair();
  expect(port.state().league.deadline).toBe(0);
  port.restore({ ...port.state(), stage: 3, deliveries: 12, produced: 5000 });
  inventory.addResource(Resource.Money, 2000);
  port.build(274, "farm");
  port.build(275, "farm");
  port.build(299, "farm");
  port.logistics.recruit();
  port.build(298, "depot");
  port.startFair();
  expect(port.state().league.deadline).toBe(0);
  port.setRoute(Resource.Food, { reserve: 0, floor: 0 });
  port.startFair();
  expect(port.state().league.produced).toBe(0);
  port.advance(cycleMs * 24);
  expect(port.state().league.misses).toBe(1);
  expect(port.state().league.round).toBe(0);
  port.startFair();
  expect(port.state().league.exports).toBe(0);
  // One farmer is commuting. The other two finish the final six units on the closing cycle.
  port.restore({
    ...port.state(),
    league: { ...port.state().league, delivered: 4, produced: 174, exports: 20, deadline: 25 },
  });
  const firstGoal = port.fairTargets().delivered;
  port.advance(cycleMs * 25);
  expect(port.state().league.misses).toBe(1);
  expect(port.state().league.round).toBe(1);
  expect(port.state().league.deadline).toBe(0);
  expect(port.nextLegacy()).toBe(2);
  expect(port.fairTargets().delivered).toBeGreaterThan(firstGoal);
});

test("each driver needs three cycles to return even when the next load is in stock", () => {
  const { port, inventory } = start();
  inventory.addResource(Resource.Money, plans.farm.cost);
  port.build(274, "farm");
  port.advance(cycleMs * 2);
  port.dispatch(port.state().contracts[0]);
  const [orchard, quarry] = port.state().contracts;
  for (const g of goods) inventory.addResource(g, 45);
  expect(port.canDispatch(orchard)).toBe(false);
  port.dispatch(orchard);
  port.dispatch(quarry);
  expect(port.state().deliveries).toBe(2);
  port.advance(cycleMs * 5);
  expect(port.canDispatch(orchard)).toBe(true);
  port.dispatch(orchard);
  expect(port.state().deliveries).toBe(3);
});
