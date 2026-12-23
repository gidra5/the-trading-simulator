import { createRoot } from "solid-js";
import { test, expect } from "vitest";
import { createDistrict, cycleMs, goods, stages } from "../src/economy/district";
import { createInventory, Resource } from "../src/economy/inventory";

const start = () =>
  createRoot(() => {
    const inventory = createInventory();
    const port = createDistrict(
      inventory,
      () => 17,
      () => 1,
    );
    return { inventory, port, stock: inventory.resources };
  });

test("either free starter earns a guaranteed first delivery, exactly once", () => {
  for (const type of ["farm", "mill"] as const) {
    const { port, stock } = start();
    port.build(0, type);
    expect(port.state().plots[0]).toBeNull();
    port.build(5, type);
    port.build(6, type);
    expect(port.state().plots[6]).toBeNull();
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
    expect(port.state().expired).toBe(2);
    expect(port.state().contracts.every((c) => c.due > 27)).toBe(true);
  }
});

test("placement, pause and swapping change real production, inventory never overflows", () => {
  const { port, inventory, stock } = start();
  port.restore({ ...port.state(), deliveries: 7 });
  inventory.addResource(Resource.Money, 1000);
  port.build(5, "mill");
  port.build(6, "forge");
  port.build(7, "turbine");
  port.advance(cycleMs);
  expect(stock().Tools).toBe(3);
  port.manage(7, "pause");
  port.advance(cycleMs * 2);
  expect(stock().Tools).toBe(5);
  port.move(5, 9);
  expect(port.production(6)?.connected).toBe(false);
  port.advance(cycleMs * 3);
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
  port.build(5, "depot");
  const price = port.bid(Resource.Food);
  port.setRoute(Resource.Food, { reserve: 10, floor: price + 1 });
  port.advance(cycleMs);
  expect(stock().Food).toBe(15);
  port.setRoute(Resource.Food, { reserve: 10, floor: 0 });
  port.advance(cycleMs * 3);
  expect(stock().Food).toBe(10);
  expect(port.bid(Resource.Food)).toBeLessThan(price);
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
