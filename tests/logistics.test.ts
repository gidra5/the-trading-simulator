import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { createDistrict, cycleMs } from "../src/economy/district";
import { createInventory, Resource } from "../src/economy/inventory";
import { validNetwork } from "../src/economy/logistics";

const start = () =>
  createRoot(() => {
    const inv = createInventory();
    const d = createDistrict(
      inv,
      () => 17,
      () => 1,
      () => false,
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
  d.move(275, 298);
  expect(ops.line(274)?.to).toBe(298);
  expect(n().trips[0].destination).toBe(298);
  step();
  expect(ops.shop(298).input.Commodities).toBe(2);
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
