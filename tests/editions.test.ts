import { createRoot } from "solid-js";
import { ProgressionNode } from "../src/progression/data";
import { test, expect } from "vitest";
import { createDistrict, cycleMs, goods } from "../src/economy/district";
import { validFabrication } from "../src/economy/fabrication";
import { createInventory, Resource } from "../src/economy/inventory";
import { channels, newBrand, opening, signatures, terms, validBrand, visit } from "../src/economy/editions";
import { techs, theories } from "../src/economy/knowledge";

const setup = () =>
  createRoot(() => {
    const inventory = createInventory();
    const city = createDistrict(
      inventory,
      () => 17,
      () => 1,
      (node) => node === ProgressionNode.Science || node === ProgressionNode.Engineering,
      { train: () => {}, brokerage: () => 0 },
    );
    city.found("builder", "Ellis");
    for (const g of goods) inventory.addResource(g, 150);
    const bench = city.fabrication;
    city.restore({ ...city.state(), academy: { ...city.academy(), tech: [...techs], theories: [...theories] } });
    const advance = (n: number) => city.advance((city.state().cycle + n) * cycleMs);
    const cash = () => inventory.resources().Money;
    const master = () => {
      for (let i = 0; i < 19; i++) bench.craft("flour");
      for (let i = 0; i < 4; i++) bench.craft("bread");
      bench.craft("preserves");
    };
    return { inventory, city, bench, advance, cash, master, ...bench.editions };
  });

test("marketing waits for mastery or revenue, then reserves a single real limited run", () => {
  const { bench, master, brand, launch, hasBrand, city, cash, quote, preview, archive, advance } = setup();
  expect(hasBrand()).toBe(false);
  launch("bread", "press");
  expect(brand().current).toBeNull();
  master();
  expect(hasBrand()).toBe(true);
  const cost = quote(preview("bread", "press")).cost;
  const wallet = cash();
  launch("bread", "press");
  launch("bread", "press");
  archive();
  expect(cash()).toBe(wallet - cost);
  expect(city.state().ledger[0]).toMatchObject({ kind: "advert", amount: -cost });
  expect(brand().serial).toBe(1);
  expect(bench.lot("bread").units).toBe(2);
  expect(validFabrication(bench.bench())).toBe(true);
  advance(1);
  expect(brand().current!.visits).toBe(0);
  advance(1);
  expect(brand().current!.visits).toBe(1);
  const save = structuredClone(city.state());
  advance(20);
  const result = brand();
  expect(quote(result.current!).closed).toBe(true);
  expect(cash()).toBe(wallet - cost + result.current!.income);
  expect(bench.bench().sold).toBe(6);
  city.restore(save);
  advance(20);
  expect(brand()).toEqual(result);
  advance(2);
  expect(brand()).toEqual(result);
  archive();
  expect(brand().current).toBeNull();
  expect(brand().serial).toBe(1);
});

test("sale proceeds unlock marketing too, with no free launch for underfunded or missing stock", () => {
  const { bench, inventory, launch, hasBrand, brand, cash } = setup();
  for (const item of bench.plan({ tram: 2 }).steps) bench.craft(item);
  bench.sell("tram", 2);
  expect(hasBrand()).toBe(true);
  launch("bread", "window");
  expect(brand().serial).toBe(0);
  for (const item of bench.plan({ bread: 8 }).steps) bench.craft(item);
  inventory.removeResource(Resource.Money, cash());
  launch("bread", "air");
  expect(cash()).toBe(0);
  expect(bench.lot("bread").units).toBe(8);
  expect(brand().serial).toBe(0);
  launch("bread", "window");
  expect(brand().serial).toBe(1);
});

test("a sellout lifts shop prices, with a one-way markdown available to trade margin for reach", () => {
  const { bench, master, launch, brand, quote, markdown, advance } = setup();
  master();
  const before = bench.price("tram");
  launch("bread", "window");
  const regular = quote(brand().current!);
  markdown();
  const sale = quote(brand().current!);
  expect(sale.chance).toBeGreaterThan(regular.chance);
  expect(sale.price).toBeLessThan(regular.price);
  markdown();
  expect(quote(brand().current!)).toEqual(sale);
  advance(12);
  expect(brand().loyalty).toBe(1);
  expect(bench.price("tram")).toBeGreaterThan(before);
  expect(brand().current!.sold).toBe(4);
  expect(brand().current!.income).toBe(4 * sale.price);
});

test("a weak broadcast clears surplus below cost, loses followers and pays nothing after closing", () => {
  const current = opening("radio", "air", 60, 300, 0);
  let brand = { ...newBrand(), current, serial: 1, loyalty: 1 };
  const offer = terms(current, brand, false);
  let revenue = 0,
    units = 0;
  for (let n = 0; n < offer.visits; n++) {
    const result = visit(brand, 2 * (n + 1), false)!;
    revenue += result.amount;
    units += result.units;
    brand = { ...result.brand, current: result.brand.current! };
  }
  expect(units).toBe(8);
  expect(brand.loyalty).toBe(0);
  expect(revenue).toBe(brand.current.sold * offer.price + (8 - brand.current.sold) * offer.clearance);
  expect(revenue - offer.cost).toBeLessThan(current.regular * 8);
  expect(visit(brand, 100, false)).toBeUndefined();
  expect(validBrand(brand)).toBe(true);
  expect(validBrand({ ...brand, current: { ...brand.current, sold: 9 } })).toBe(false);
});

test("all ten signature products can run through every channel and respond to market demand", () => {
  for (const item of signatures)
    for (const channel of channels) {
      const { master, bench, preview, launch, quote, brand, advance } = setup();
      master();
      const stock = quote(preview(item, channel)).size;
      for (const job of bench.plan({ [item]: stock }).steps) bench.craft(job);
      launch(item, channel);
      const issue = brand().current!;
      expect(issue.item).toBe(item);
      expect(terms(issue, brand(), true).chance).toBeGreaterThan(terms(issue, brand(), false).chance);
      advance(24);
      expect(quote(brand().current!).closed).toBe(true);
      expect(bench.bench().sold).toBe(stock);
    }
});
