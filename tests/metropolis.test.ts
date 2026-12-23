import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { createDistrict, cycleMs } from "../src/economy/district";
import { createInventory, Resource } from "../src/economy/inventory";

function city() {
  return createRoot(() => {
    const inventory = createInventory();
    const d = createDistrict(
      inventory,
      () => 17,
      () => 1,
    );
    inventory.addResource(Resource.Money, 100000);
    const advance = (cycles: number) => d.advance((d.state().cycle + cycles) * cycleMs);
    return { d, inventory, advance, stock: inventory.resources };
  });
}
test("a concession opens twelve new sites without linking factories across district boundaries", () => {
  const { d, advance, stock } = city();
  d.annex("foundry");
  expect(d.state().metro.open).toEqual(["riverside"]);
  d.restore({ ...d.state(), deliveries: 24 });
  d.annex("heights");
  expect(d.state().metro.current).toBe("riverside");
  d.annex("foundry");
  d.annex("foundry");
  expect(stock().Money).toBe(99650);
  d.build(10, "mill");
  d.build(14, "forge");
  expect(d.production(14)?.connected).toBe(false);
  expect(d.production(14)?.regional).toBe(true);
  advance(1);
  expect(stock().Tools).toBe(2);
  expect(d.state().metro.production).toMatchObject({ riverside: 2, foundry: 2 });
  d.move(10, 13);
  expect(d.production(14)?.connected).toBe(true);
  d.visit("uptown");
  expect(d.state().metro.current).toBe("foundry");
});
test("local tenants benefit from parks and leave when their food runs out", () => {
  const { d, advance, inventory, stock } = city();
  d.restore({ ...d.state(), deliveries: 14 });
  d.annex("uptown");
  d.build(29, "homes");
  d.build(30, "park");
  expect(d.housing("uptown")).toBe(28);
  inventory.addResource(Resource.Food, 3);
  const before = stock().Money;
  advance(8);
  expect(d.state().metro.population.uptown).toBe(8);
  expect(stock().Money).toBeGreaterThan(before);
  advance(4);
  expect(d.state().metro.population.uptown).toBe(2);
  d.manage(30, "pause");
  expect(d.housing("uptown")).toBe(16);
});
test("research, tutors, publishing and spoilage persist across cycle boundaries", () => {
  const { d, advance, inventory, stock } = city();
  d.restore({ ...d.state(), deliveries: 5 });
  d.build(5, "college");
  d.tutor();
  d.tutor();
  inventory.addResource(Resource.Food, 40);
  advance(10);
  expect(stock().Food).toBe(38);
  expect(d.academy().points).toBe(50);
  d.learn("library");
  expect(d.learned("library")).toBe(false);
  d.learn("coldStorage");
  d.learn("coldStorage");
  advance(10);
  expect(stock().Food).toBe(38);
  expect(d.academy().points).toBe(72);
  advance(1);
  expect(d.academy().points).toBe(74);
  d.study(100);
  d.learn("apprentices");
  d.learn("library");
  d.publish("coldStorage");
  d.publish("coldStorage");
  expect(d.academy().books).toEqual(["coldStorage"]);
  const cash = stock().Money;
  advance(4);
  expect(stock().Money).toBe(cash + 14);
});
test("civic sites accept partial shipments and collect each stage budget only once", () => {
  const { d, stock, inventory } = city();
  d.restore({ ...d.state(), deliveries: 10 });
  d.annex("foundry");
  d.build(17, "forge");
  d.fund("foundry");
  expect(d.site("foundry")!.remaining).toBeNull();
  d.restore({
    ...d.state(),
    metro: { ...d.state().metro, production: { ...d.state().metro.production, foundry: 250 } },
  });
  const money = stock().Money;
  inventory.addResource(Resource.Tools, 48);
  d.fund("foundry");
  d.fund("foundry");
  expect(d.site("foundry")!.remaining).toEqual({ Commodities: 120 });
  expect(stock().Money).toBe(money - 1800);
  inventory.addResource(Resource.Commodities, 120);
  d.fund("foundry");
  expect(d.state().metro.levels.foundry).toBe(1);
  expect(stock().Money).toBe(money - 1800);
});
