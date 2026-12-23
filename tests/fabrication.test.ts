import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { createDistrict, cycleMs, goods } from "../src/economy/district";
import { createInventory, Resource } from "../src/economy/inventory";
import { items, validFabrication } from "../src/economy/fabrication";
import { techs } from "../src/economy/knowledge";
const start = () =>
  createRoot(() => {
    const inv = createInventory();
    const d = createDistrict(
      inv,
      () => 17,
      () => 1,
      () => false,
    );
    d.found("builder", "Ellis");
    for (const g of goods) inv.addResource(g, 150);
    return { d, inv, b: d.fabrication };
  });
test("manual batches consume stored goods and components, carry quality and pay exactly once", () => {
  const { inv, b, d } = start();
  b.craft("bread");
  expect(b.lot("bread").units).toBe(0);
  b.craft("flour");
  b.craft("bread");
  expect(inv.resources().Food).toBe(146);
  expect(b.lot("flour").units).toBe(1);
  expect(b.lot("bread")).toEqual({ units: 2, grade: 79, made: 1 });
  expect(b.requiredTech("tram")).toBe("electrics");
  expect(b.requiredTech("soap")).toBe("chemistry");
  for (let i = 0; i < 6; i++) b.craft("flour");
  b.specialize("bakery");
  b.specialize("railshop");
  expect(b.bench().specialty).toBe("bakery");
  b.tune();
  expect(inv.resources().Tools).toBe(148);
  expect(b.grade("bread", false)).toBeGreaterThan(100);
  const value = b.price("bread") * 2;
  b.sell("bread");
  b.sell("bread");
  expect(b.lot("bread").units).toBe(0);
  expect(d.state().earned).toBe(value);
  expect(inv.resources().Money).toBe(100000 + value);
  expect(validFabrication(b.bench())).toBe(true);
});
test("an engineer runs exactly one real operation per cycle and stops on dismissal or shortages", () => {
  const { d, b, inv } = start();
  b.assign("bread");
  expect(b.bench().line).toBeNull();
  d.register("Civic Goods");
  d.hire("engineer");
  b.assign("bread");
  d.advance(cycleMs);
  expect(b.lot("flour").units).toBe(2);
  expect(b.lot("bread").units).toBe(0);
  d.advance(2 * cycleMs);
  expect(b.lot("bread")).toEqual({ units: 2, grade: 100, made: 1 });
  d.hire("engineer");
  d.advance(6 * cycleMs);
  expect(b.lot("bread").units).toBe(2);
  d.study(5000);
  for (const tech of techs) d.learn(tech);
  for (const i of items) expect(b.known(i)).toBe(true);
  b.assign("tram");
  d.advance(25 * cycleMs);
  expect(b.lot("tram").units).toBeGreaterThan(0);
  expect(b.lot("meter").made).toBeGreaterThanOrEqual(2);
  const previous = b.lot("tram").units;
  inv.removeResource(Resource.Engines, inv.resources().Engines);
  d.advance(50 * cycleMs);
  expect(b.lot("tram").units).toBe(previous);
  expect(validFabrication(b.bench())).toBe(true);
});
