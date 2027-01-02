import { createRoot } from "solid-js";
import { ProgressionNode } from "../src/progression/data";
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
      (node) => node === ProgressionNode.Science || node === ProgressionNode.Engineering,
      { train: () => {}, brokerage: () => 0 },
    );
    inventory.addResource(Resource.Money, 100000);
    const advance = (cycles: number) => d.advance((d.state().cycle + cycles) * cycleMs);
    return { d, inventory, advance, stock: inventory.resources };
  });
}
test("a concession opens land for relocation and a nearby supplier can serve the new factory", () => {
  const { d, advance, stock } = city();
  d.annex("foundry");
  expect(d.state().metro.open).toEqual(["riverside"]);
  d.restore({ ...d.state(), deliveries: 24 });
  d.annex("heights");
  expect(d.state().metro.current).toBe("riverside");
  d.annex("foundry");
  d.annex("foundry");
  expect(stock().Money).toBe(99650);
  d.build(299, "mill");
  d.build(827, "forge");
  expect(d.production(827)?.connected).toBe(false);
  expect(d.production(827)?.regional).toBe(true);
  d.logistics.employ(827);
  advance(1);
  expect(stock().Tools).toBe(0);
  advance(4);
  expect(stock().Tools).toBe(2);
  expect(d.state().metro.production).toMatchObject({ riverside: 10, foundry: 4 });
  d.move(299, 826);
  expect(d.state().plots[826]?.kind).toBe("mill");
  expect(d.state().plots[299]).toBeUndefined();
  expect(d.production(827)?.connected).toBe(true);
  d.visit("uptown");
  expect(d.state().metro.current).toBe("foundry");
});
test("local tenants benefit from parks and leave when their food runs out", () => {
  const { d, advance, inventory, stock } = city();
  d.restore({ ...d.state(), deliveries: 14 });
  d.annex("uptown");
  d.build(1426, "homes");
  d.build(1427, "park");
  expect(d.housing("uptown")).toBe(28);
  inventory.addResource(Resource.Food, 3);
  const before = stock().Money;
  advance(8);
  expect(d.state().metro.population.uptown).toBe(8);
  expect(stock().Money).toBeGreaterThan(before);
  advance(4);
  expect(d.state().metro.population.uptown).toBe(2);
  d.manage(1427, "pause");
  expect(d.housing("uptown")).toBe(16);
});
test("research, tutors, publishing and spoilage persist across cycle boundaries", () => {
  const { d, advance, inventory, stock } = city();
  d.restore({ ...d.state(), deliveries: 5 });
  d.build(274, "college");
  d.tutor();
  d.tutor();
  inventory.addResource(Resource.Food, 40);
  advance(10);
  expect(stock().Food).toBe(38);
  expect(d.academy().points).toBe(50);
  d.practice(200);
  d.learn("library");
  expect(d.learned("library")).toBe(false);
  d.learn("coldStorage");
  d.learn("coldStorage");
  advance(10);
  expect(stock().Food).toBe(38);
  expect(d.academy().points).toBe(100);
  advance(1);
  expect(d.academy().points).toBe(102);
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
  d.build(850, "forge");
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

test("the bank distinguishes borrowed capital, municipal bonds and operating income", () => {
  const { d, stock, advance } = city();
  d.bank.borrow();
  expect(stock().Money).toBe(100000);
  d.restore({ ...d.state(), deliveries: 10 });
  d.register("Lake Street");
  d.bank.borrow();
  d.bank.borrow();
  expect(stock().Money).toBe(101500);
  d.bank.buyBond();
  d.bank.buyBond();
  expect(stock().Money).toBe(101000);
  advance(20);
  expect(d.state().finance.debt).toBe(0);
  expect(stock().Money).toBe(99300);
  advance(20);
  expect(stock().Money).toBe(99860);
  expect(d.state().earned).toBe(0);
});
test("public offering is irreversible, and city ordinances tax only new operations", () => {
  const { d, stock, inventory, advance } = city();
  d.restore({ ...d.state(), deliveries: 15, stage: 3, earned: 20000 });
  d.register("Lake Street");
  d.annex("foundry");
  const start = stock().Money;
  d.bank.list();
  d.bank.list();
  d.bank.vote("freight");
  d.bank.vote("housing");
  expect(stock().Money).toBe(start + 5000);
  expect(d.exportRate()).toBe(7);
  inventory.addResource(Resource.Engines, 1);
  const sale = d.quoteTrade(Resource.Engines, 1, "sale").price;
  d.trade(Resource.Engines, 1, "sale");
  expect(stock().Money).toBeCloseTo(start + 5000 + sale * 0.84, 1);
  expect(d.state().finance.shareholderPayments).toBeCloseTo(sale * 0.12);
  expect(d.state().finance.taxes).toBeCloseTo(sale * 0.04);
  advance(48);
  d.bank.vote("housing");
  expect(d.arrivals()).toBe(8);
});
test("investments follow rivals and cannot be flipped without paying the spread", () => {
  const { d, stock, advance } = city();
  d.restore({ ...d.state(), deliveries: 8 });
  d.register("Lake Street");
  advance(1);
  const start = stock().Money;
  d.bank.shares("riverside", "buy");
  d.bank.shares("riverside", "sell");
  expect(stock().Money).toBe(start - 6);
  for (let i = 0; i < 15; i++) d.bank.shares("riverside", "buy");
  expect(d.state().finance.holdings.riverside).toBe(10);
  advance(96);
  expect(d.state().finance.income).toBeGreaterThan(0);
});
