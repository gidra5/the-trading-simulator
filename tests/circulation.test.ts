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
    { train: () => {}, brokerage: () => 0 },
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

test("yard restocking and hand mining draw on the same limited deposits", () =>
  city(({ c, d, check }) => {
    c.update({ plots: { ...c.state().plots, Stone: 0, Iron: 0, Copper: 0 } });
    c.move(Resource.Copper, -15, "factory");
    d.advance(4 * cycleMs);
    expect(c.state().plots).toMatchObject({ Stone: 22, Iron: 16, Copper: 0 });
    expect(c.available(Resource.Copper)).toBe(c.target(Resource.Copper) - 5);
    expect(c.harvest(Resource.Copper, 1, "wallet")).toBe(false);
    d.advance(8 * cycleMs);
    expect(c.state().plots).toMatchObject({ Stone: 44, Iron: 32, Copper: 5 });
    expect(c.available(Resource.Copper)).toBe(c.target(Resource.Copper));
    expect(c.state().supplied.Copper).toBe(15);
    check();
  }));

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

test("a walkout lasts through commutes, costs trust each market and settles from the wallet once", () =>
  city(({ inv, c, d, check }) => {
    d.build(274, "farm");
    d.build(275, "mill");
    d.logistics.employ(275);
    d.advance(2 * cycleMs);
    const batches = d.logistics.shop(275).batches;
    c.update({ strike: 275 });
    const trust = d.council.legitimacy("labor");
    d.advance(13 * cycleMs);
    expect(c.strike()).toBe(275);
    expect(d.council.legitimacy("labor")).toBe(trust - 3);
    expect(d.logistics.shop(275).batches).toBe(batches);
    const saved = structuredClone(inv.snapshot());
    const before = saved.circulation;
    check();
    inv.restore(saved);
    d.residents.settleStrike();
    d.residents.settleStrike();
    expect(c.strike()).toBeNull();
    expect(d.council.legitimacy("labor")).toBe(trust - 2);
    expect(inv.resources().Money).toBe(saved.resources.Money - 8);
    expect(c.state().balances).toEqual(before.balances);
    c.state().residents.forEach((h, i) => {
      const paid = [3, 3, 2, 0, 0, 0][i];
      expect(h.cash).toBe(before.residents[i].cash + paid);
      expect(h.income).toBe(before.residents[i].income + paid);
    });
    check();
  }));

test("raises, bargaining, pausing, automation and demolition end walkouts without orphaned lots", () =>
  city(({ inv, c, d, check }) => {
    d.build(274, "farm");
    d.build(275, "mill");
    d.logistics.employ(275);
    c.update({ strike: 275 });
    d.logistics.setWage(275, 1);
    expect(d.council.legitimacy("labor")).toBe(51);
    expect(c.strike()).toBeNull();
    d.logistics.setWage(275, 0);
    c.update({ strike: 275 });
    d.move(275, 276);
    expect(c.strike()).toBe(276);
    d.manage(276, "pause");
    expect(c.strike()).toBeNull();
    d.manage(276, "pause");
    c.update({ strike: 276, influence: 4 });
    d.residents.bargain();
    expect(c.strike()).toBeNull();
    c.update({ strike: 276 });
    d.manage(276, "remove");
    expect(c.strike()).toBeNull();
    d.build(277, "mill");
    d.logistics.employ(277);
    d.restore({ ...d.state(), academy: { ...d.state().academy, tech: ["automation"] } });
    inv.addResource(Resource.Engines, 2);
    c.update({ strike: 277 });
    d.logistics.automate(277);
    expect(c.strike()).toBeNull();
    check();
  }));

test("workshop retail is opt-in, keeps a unit, and records the family's purchase and trust", () =>
  city(({ inv, c, d, check }) => {
    const fabrication = { ...d.state().fabrication, lots: { bread: { units: 2, grade: 100, made: 1 } } };
    d.restore({ ...d.state(), fabrication });
    d.advance(4 * cycleMs);
    expect(d.fabrication.lot("bread").units).toBe(2);
    d.residents.craftRetail(true);
    const before = inv.resources().Money;
    const prosperity = c.state().residents[2].prosperity;
    d.advance(8 * cycleMs);
    expect(d.fabrication.lot("bread").units).toBe(1);
    expect(c.state().stand).toMatchObject({ crafted: 1, revenue: 6, sales: 1 });
    expect(inv.resources().Money).toBe(before + 6);
    expect(c.state().history).toContainEqual({ cycle: 8, from: "wallet", to: "chen", item: "bread", amount: 1 });
    expect(c.state().residents[2].prosperity).toBe(prosperity + 6);
    expect(d.council.legitimacy("labor")).toBe(51);
    check();
    for (const invalid of [{ craftRetail: 1 }, { visits: -1 }, { tuition: 0.1 }, { crafted: 2 }]) {
      const s = structuredClone(c.state());
      Object.assign(s.stand, invalid);
      expect(validCirculation(s, d.state(), inv.resources().Money, 0)).toBe(false);
    }
  }));

test("households rotate among ample workshop goods and pay for the grade of each lot", () =>
  city(({ inv, c, d, check }) => {
    c.update({ residents: c.state().residents.map((h) => ({ ...h, prosperity: 55 })) });
    const lots = { bread: { units: 20, grade: 100, made: 10 }, weekly: { units: 20, grade: 140, made: 10 } };
    d.restore({ ...d.state(), fabrication: { ...d.state().fabrication, lots } });
    d.residents.craftRetail(true);
    const before = inv.resources().Money;
    for (const [cycle, item, amount] of [
      [4, "bread", 6],
      [16, "weekly", 14],
    ] as const) {
      d.advance(cycle * cycleMs);
      expect(c.state().history).toContainEqual({ cycle, from: "wallet", to: "brooks", item, amount: 1 });
      expect(c.state().history).toContainEqual({ cycle, from: "brooks", to: "households", item: "Money", amount });
      const bread = 20 - d.fabrication.lot("bread").units;
      const papers = 20 - d.fabrication.lot("weekly").units;
      expect(bread).toBeGreaterThan(0);
      expect(papers).toBeGreaterThan(0);
      expect(d.fabrication.lot("bread").units).toBeGreaterThan(1);
      expect(c.state().stand.revenue).toBe(6 * bread + 14 * papers);
      expect(inv.resources().Money).toBe(before + c.state().stand.revenue);
      check();
    }
  }));

test("private providers collect only uncovered care and tuition, with no second tuition", () =>
  city(({ inv, c, d, check }) => {
    d.build(274, "clinic");
    d.build(275, "college");
    const office = structuredClone(d.state().council);
    office.publicServices.education.until.labor = 12;
    office.publicServices.health.until.mainStreet = 8;
    d.restore({ ...d.state(), council: office });
    const before = inv.resources().Money;
    d.advance(4 * cycleMs);
    expect(c.state().residents.every((h) => h.skilled)).toBe(true);
    expect(c.state().residents[4].visits).toBe(1);
    expect(c.state().stand).toMatchObject({ tuition: 3, visits: 0, revenue: 30 });
    d.advance(8 * cycleMs);
    expect(c.state().stand).toMatchObject({ tuition: 3, visits: 1, revenue: 36 });
    expect(inv.resources().Money).toBe(before + 36);
    expect(c.state().consumed.Medicine).toBe(0);
    d.manage(274, "pause");
    d.advance(12 * cycleMs);
    expect(c.state().stand.visits).toBe(1);
    expect(c.state().consumed.Medicine).toBe(1);
    check();
  }));

test("household and business schedules rise by bracket and exclude paused workshops", () =>
  city(({ d, check }) => {
    d.build(274, "farm");
    d.build(275, "mill");
    const receipts = (tax: 0 | 1 | 2) => d.council.budget({ ...d.state().council.code, tax }).receipts;
    expect(receipts(0)).toMatchObject({ households: 7, industry: 0 });
    expect(receipts(1)).toMatchObject({ households: 10, industry: 6 });
    expect(receipts(2)).toMatchObject({ households: 14, industry: 13 });
    d.manage(275, "pause");
    expect(receipts(2).industry).toBe(10);
    check();
  }));

test("lobbying uses personal influence, caps support and trust and never spends cash", () =>
  city(({ d, c, check }) => {
    const office = structuredClone(d.state().council);
    office.support.industry = 98;
    office.legitimacy.industry = 99;
    d.restore({ ...d.state(), council: office });
    c.update({ influence: 3 });
    d.residents.lobby("industry");
    d.residents.lobby("labor");
    expect(c.state().influence).toBe(1);
    expect(d.state().council.support).toMatchObject({ industry: 100, labor: 48 });
    expect(d.council.legitimacy("industry")).toBe(100);
    check();
  }));
