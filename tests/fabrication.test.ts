import { createRoot } from "solid-js";
import { ProgressionNode } from "../src/progression/data";
import { expect, test } from "vitest";
import { createDistrict, cycleMs, goods } from "../src/economy/district";
import { createInventory, Resource } from "../src/economy/inventory";
import { items, validFabrication } from "../src/economy/fabrication";
import { createNeeds, Need } from "../src/economy/needs";
import { techs } from "../src/economy/knowledge";
const start = () =>
  createRoot(() => {
    const inv = createInventory();
    const d = createDistrict(
      inv,
      () => 17,
      () => 1,
      (node) => node === ProgressionNode.Science || node === ProgressionNode.Engineering,
      { train: () => {}, brokerage: () => 0 },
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
  b.sell("bread", 2);
  b.sell("bread", 2);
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

const resident = () =>
  createRoot(() =>
    createNeeds({
      base: () => ({ Food: 100, Health: 100, Sleep: 100, Stress: 100 }),
      recovery: () => null,
      decayRates: () => ({ Food: 0, Health: 0, Sleep: 0, Stress: 0 }),
      dt: () => 0,
      thresholds: () => ({
        Food: [0.35, 0.7, 0.9, 1.5],
        Health: [0.35, 0.7, 0.9, 1.5],
        Sleep: [0.35, 0.7, 0.9, 1.5],
        Stress: [0.35, 0.7, 0.9, 1.5],
      }),
    }),
  );

test("one loaf restores food and calm at the batch grade and can't be sold afterwards", () => {
  const { b, d } = start();
  const person = resident();
  b.craft("flour");
  expect(b.supplies()).toEqual([]);
  b.craft("bread");
  expect(b.supplies()).toEqual(["bread"]);
  expect(b.use("bread", person)).toBeUndefined();
  expect(b.lot("bread").units).toBe(2);
  person.consumeNeed(Need.Food, 50);
  person.consumeNeed(Need.Stress, 2);
  expect(b.use("bread", person)).toEqual([
    { need: Need.Food, amount: 33 },
    { need: Need.Stress, amount: 2 },
  ]);
  expect(b.lot("bread").units).toBe(1);
  expect(b.use("bread", person)).toEqual([{ need: Need.Food, amount: 17 }]);
  expect(b.supplies()).toEqual([]);
  person.consumeNeed(Need.Food, 50);
  expect(b.use("bread", person)).toBeUndefined();
  b.sell("bread", 1);
  expect(d.state().earned).toBe(0);
  expect(b.bench().sold).toBe(0);
  for (let i = 0; i < 6; i++) b.craft("flour");
  b.specialize("bakery");
  b.tune();
  b.craft("bread");
  expect(b.benefits("bread")[0].amount).toBeGreaterThan(33);
  expect(validFabrication(b.bench())).toBe(true);
});

test("jars, soap and first aid restore their advertised needs without spending raw goods twice", () => {
  const { b, d, inv } = start();
  const person = resident();
  d.study(5000);
  for (const tech of techs) d.learn(tech);
  for (const item of ["flour", "preserves", "herbs", "herbs", "solvent", "solvent", "soap", "remedy"] as const)
    b.craft(item);
  expect(b.supplies()).toEqual(["preserves", "soap", "remedy"]);
  const targets = {
    preserves: [Need.Food, Need.Health],
    soap: [Need.Stress, Need.Health],
    remedy: [Need.Health, Need.Stress],
  };
  const stock = inv.resources();
  for (const item of ["preserves", "soap", "remedy"] as const) {
    person.restore({ needs: { Food: 1, Health: 1, Sleep: 1, Stress: 1 } });
    const count = b.lot(item).units;
    const benefits = b.benefits(item);
    expect(benefits.map((effect) => effect.need)).toEqual(targets[item]);
    expect(b.use(item, person)).toEqual(benefits);
    expect(b.lot(item).units).toBe(count - 1);
    expect(inv.resources()).toEqual(stock);
  }
  person.consumeNeed(Need.Health, 100);
  expect(b.use("remedy", person)).toBeUndefined();
  expect(b.lot("remedy").units).toBe(1);
  expect(validFabrication(b.bench())).toBe(true);
});

const industrial = () => {
  const state = start();
  state.d.study(5000);
  for (const tech of techs) state.d.learn(tech);
  return state;
};

test("the foundry and rail works plan their mineral inputs across intermediate batches", () => {
  const { b, inv } = industrial();
  const targets = { sand: 3, ingot: 2, coil: 2 };
  const { cost, steps } = b.plan(targets);
  expect(cost).toEqual({ Stone: 4, Food: 1, Iron: 7, Commodities: 4, Copper: 4 });
  const before = inv.resources();
  for (const step of steps) b.craft(step);
  expect(b.plan(targets).steps).toEqual([]);
  for (const good of goods) expect(before[good] - inv.resources()[good]).toBe(cost[good] ?? 0);
});

test("a bill of materials reuses leftovers across products and exactly matches every real stock debit", () => {
  const { b, inv } = industrial();
  b.craft("cotton");
  const targets = { blanket: 1, atlas: 2, canvas: 1, robot: 1, fieldKit: 2 };
  const { steps, cost } = b.plan(targets);
  const initial = inv.resources();
  expect(steps.length).toBeGreaterThan(30);
  for (const item of steps) {
    expect(b.possible(item), item).toBe(true);
    b.craft(item);
  }
  expect(b.plan(targets).steps).toEqual([]);
  for (const good of goods) expect(initial[good] - inv.resources()[good]).toBe(cost[good] ?? 0);
  expect(validFabrication(b.bench())).toBe(true);
});

test("a mixed plan bakes before replenishing flour at the storage limit", () => {
  const { b, d } = start();
  const cap = b.stockLimit();
  d.restore({
    ...d.state(),
    fabrication: { ...b.bench(), lots: { flour: { units: cap - 2, grade: 100, made: 1 } } },
  });
  const targets = { flour: cap, bread: 4 };
  for (const step of ["bread", "bread", "flour", "flour"] as const) {
    expect(b.plan(targets).steps[0]).toBe(step);
    expect(b.possible(step)).toBe(true);
    b.craft(step);
  }
  expect(b.plan(targets).steps).toEqual([]);
});

test("six increasing guild orders pay once per delivery, including orders which reserve intermediate parts", () => {
  const { b, inv } = industrial();
  for (let index = 0; index < 6; index++) {
    for (const good of goods) inv.addResource(good, 50);
    const before = inv.resources().Money;
    const { pay } = b.commission();
    b.deliver();
    expect(b.bench().missions.completed).toBe(index);
    const plan = b.plan(b.request());
    for (const item of plan.steps) b.craft(item);
    expect(b.plan(b.request()).steps).toEqual([]);
    b.deliver();
    expect(b.bench().missions.completed).toBe(index + 1);
    expect(inv.resources().Money).toBe(before + pay);
  }
  expect(b.commission().customer).toBe("kitchen");
  expect(validFabrication(b.bench())).toBe(true);
});

test("six installed items spend a single unit and upgrade tools, shipping, rates and real automatic production", () => {
  const { b, d } = industrial();
  const limit = b.stockLimit();
  const ingredients = { overalls: 1, atlas: 1, lathe: 1, dynamo: 1, robot: 1, tram: 1 };
  b.install("overalls");
  expect(b.bench().installed).toEqual([]);
  for (const item of b.plan(ingredients).steps) b.craft(item);
  const handGrade = b.grade("bread", false);
  const rate = b.price("tram");
  for (const machine of ["overalls", "atlas", "lathe", "dynamo", "robot", "tram"] as const) {
    expect(b.lot(machine).units).toBe(1);
    b.install(machine);
    b.install(machine);
    expect(b.lot(machine).units).toBe(0);
  }
  expect(b.stockLimit()).toBe(limit + 60);
  expect(b.price("tram")).toBeGreaterThan(rate);
  expect(b.grade("bread", false)).toBe(handGrade + 5);
  expect(b.speed()).toBe(3);
  b.assign("bread");
  d.advance(cycleMs);
  expect(b.lot("bread")).toEqual({ units: 4, grade: 110, made: 2 });
  expect(b.bench().installed).toHaveLength(6);
  expect(validFabrication(b.bench())).toBe(true);
  expect(validFabrication({ ...b.bench(), installed: ["lathe", "lathe"] })).toBe(false);
  expect(validFabrication({ ...b.bench(), missions: { completed: -1 } })).toBe(false);
});

test("practice unlocks better prices but master grade requires three distinct designs", () => {
  const { b } = industrial();
  for (let i = 0; i < 24; i++) b.craft("flour");
  expect(b.mastery("bakery")).toBe("skilled");
  const price = b.price("cake");
  b.craft("bread");
  b.craft("preserves");
  expect(b.mastery("bakery")).toBe("master");
  expect(b.price("cake")).toBeGreaterThan(price);
  expect(b.grade("bread", true)).toBe(115);
});

test("a blanket and a weekly restore sleep and calm from the household inventory", () => {
  const { b } = industrial();
  const person = resident();
  for (const item of b.plan({ blanket: 1, weekly: 1 }).steps) b.craft(item);
  person.restore({ needs: { Food: 50, Health: 50, Sleep: 1, Stress: 1 } });
  expect(b.use("blanket", person)).toEqual(b.benefits("blanket"));
  expect(b.use("weekly", person)).toEqual(b.benefits("weekly"));
  expect(b.supplies()).toEqual(["weekly"]);
});

test("engineering specialists improve every batch while guild instructors earn study only by hand", () => {
  const { b, d } = industrial();
  d.restore({
    ...d.state(),
    academy: { ...d.academy(), mastery: { Engineering: "specialist", Handwork: "mentor" } },
  });
  const points = d.academy().points;
  b.craft("flour");
  expect(b.lot("flour").grade).toBe(105);
  expect(d.academy().points).toBe(points + 3);
  b.assign("bread");
  d.advance(cycleMs);
  expect(b.lot("bread").grade).toBe(120);
  expect(d.academy().points).toBe(points + 3);
});
