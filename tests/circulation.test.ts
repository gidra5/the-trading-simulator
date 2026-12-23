import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { accounts, families, sectors, validCirculation } from "../src/economy/circulation";
import { createDistrict, cycleMs } from "../src/economy/district";
import { createInventory, Resource } from "../src/economy/inventory";
import { ProgressionNode } from "../src/progression/data";
const { Food, Tools, Money } = Resource;
function city(run: (a: ReturnType<typeof setup>) => void) {
  createRoot((dispose) => {
    try {
      run(setup());
    } finally {
      dispose();
    }
  });
}
function setup() {
  const inv = createInventory(),
    c = inv.circulation;
  const d = createDistrict(
    inv,
    () => 23,
    () => 1,
    (n) => n === ProgressionNode.Entrepreneur,
  );
  d.found("builder", "Canal & Fifth");
  const check = () => {
    const money = accounts(c.state(), d.state(), inv.resources().Money, 0);
    expect(money.held).toBeCloseTo(money.issued, 6);
    expect(validCirculation(c.state(), d.state(), inv.resources().Money, 0)).toBe(true);
    for (const id of sectors) expect(c.balance(id)).toBeGreaterThanOrEqual(0);
  };
  return { inv, c, d, check };
}

test("a purchase or barter order cannot take stock the yard no longer owns", () =>
  city(({ inv, c, d, check }) => {
    const opening = c.state().stock.Food;
    d.trade(Food, 20, "purchase");
    expect(inv.resources().Food).toBe(20);
    expect(c.available(Food)).toBe(opening - 20);
    d.trade(Food, 4, "sale");
    expect(c.available(Food)).toBe(opening - 16);
    c.move(Tools, -c.available(Tools), "factory");
    const previous = inv.snapshot();
    d.trade(Tools, 1, "purchase");
    d.auction.swap(Food, Tools, 1);
    expect(inv.snapshot()).toEqual(previous);
    expect(d.auction.desk.spot({ give: Money, take: Tools, units: 1 })).toBe(false);
    c.transfer("wholesale", "bank", c.balance("wholesale"));
    d.trade(Food, 1, "sale");
    expect(inv.resources().Food).toBe(16);
    check();
  }));

test("families queue by price, protect the seller's reserve, eat and keep their own budgets", () =>
  city(({ inv, c, d, check }) => {
    d.trade(Food, 10, "purchase");
    d.residents.post(Food, 1);
    d.residents.post("reserve", 8);
    d.advance(4 * cycleMs);
    expect(c.state().stand).toMatchObject({ sales: 2, revenue: 2 });
    expect(inv.resources().Food).toBe(8);
    expect(c.state().consumed.Food).toBe(families.length);
    for (const [i, h] of c.state().residents.entries()) {
      expect(h.meals).toBe(1);
      expect(h.cash).toBe([15, 18, 21, 32, 40, 65][i] + h.income - h.spent);
    }
    d.residents.post(Food, 20);
    d.residents.post("reserve", 0);
    d.advance(8 * cycleMs);
    expect(c.state().stand.sales).toBe(2);
    check();
    const wallet = structuredClone(inv.snapshot()),
      district = structuredClone(d.state());
    d.advance(480 * cycleMs);
    check();
    const replay = inv.snapshot();
    inv.restore(wallet);
    d.restore(district);
    d.advance(480 * cycleMs);
    expect(inv.snapshot()).toEqual(replay);
    expect(c.state().history.length).toBeLessThanOrEqual(64);
    expect(c.printed()).toBe(0);
    check();
  }));

test("unsupplied families skip meals and relief draws from the player's actual food", () =>
  city(({ inv, c, d, check }) => {
    d.trade(Food, 6, "purchase");
    // Route all deliveries (including new output) away before three successive markets.
    d.restore({ ...d.state(), campaign: { ...d.state().campaign, mode: "classic" } });
    for (const cycle of [4, 8, 12]) {
      c.move(Food, -c.available(Food), "orders");
      d.advance(cycle * cycleMs);
    }
    expect(c.state().shortage.Food).toBe(6);
    expect(c.state().residents.every((h) => h.short > 0 && !h.food)).toBe(true);
    d.residents.relief();
    expect(inv.resources().Food).toBe(0);
    d.advance(16 * cycleMs);
    expect(c.state().residents.every((h) => h.short === 0)).toBe(true);
    check();
  }));

test("new cash, negative stock and unrecognized transfer parties fail the ledger audit", () =>
  city(({ inv, c, d }) => {
    const valid = () => validCirculation(s, d.state(), inv.resources().Money, 0);
    const s = structuredClone(c.state());
    expect(valid()).toBe(true);
    s.balances.bank += 1;
    expect(valid()).toBe(false);
    s.balances.bank -= 1;
    s.stock.Food = -1;
    expect(valid()).toBe(false);
    s.stock.Food = 210;
    s.history[0].to = "unknown" as never;
    expect(valid()).toBe(false);
  }));
