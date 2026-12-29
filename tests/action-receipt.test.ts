import { afterEach, expect, test } from "vitest";
import { receiptChanges, receiptValues } from "../src/components/game/receipt";
import { ProgressionNode as N } from "../src/progression/data";
import { district, economy, resetProgress } from "../src/routes/game/state";

afterEach(resetProgress);

test("a workshop action shows the wallet, lots, goods, study and needs with their own signs", () => {
  const before = receiptValues();
  const after = {
    ...before,
    stock: { ...before.stock, Money: before.stock.Money + 12.5, Food: before.stock.Food + 3 },
    lots: { bread: { units: 2, grade: 100, made: 2 } },
    points: before.points + 1,
    needs: { ...before.needs, Stress: before.needs.Stress - 1.1251 },
  };
  expect(receiptChanges(before, after)).toEqual([
    { label: "+$12.50", positive: true },
    { label: "+2 Bakery loaves", positive: true },
    { label: "+3 Food", positive: true },
    { label: "+1 Study", positive: true },
    { label: "−1.13% Calm", positive: false },
  ]);
  expect(receiptChanges(after, before)[1]).toEqual({ label: "−2 Bakery loaves", positive: false });
});

test("a brokerage deposit pairs wallet spending with the cash credited to the account", () => {
  const before = receiptValues();
  const after = {
    ...before,
    stock: { ...before.stock, Money: before.stock.Money - 10 },
    portfolio: { Money: 10, Stock: 0 },
  };
  expect(receiptChanges(before, after)).toEqual([
    { label: "−$10.00", positive: false },
    { label: "+$10.00 Brokerage", positive: true },
  ]);
});

test.each([0.001, 0.01, 0.1234])("buying and selling %s shares preserves fractional lots", (size) => {
  const before = { ...receiptValues(), portfolio: { Money: 10, Stock: 0.2 } };
  const after = { ...before, portfolio: { Money: 10 - size, Stock: 0.2 + size } };
  expect(receiptChanges(before, after)).toEqual([
    { label: "−$" + size + " Brokerage", positive: false },
    { label: "+" + size + " Shares", positive: true },
  ]);
  expect(receiptChanges(after, before)).toEqual([
    { label: "+$" + size + " Brokerage", positive: true },
    { label: "−" + size + " Shares", positive: false },
  ]);
});

test("a gift and a finished tender count trust across firms and show the supplies spent", () => {
  const before = receiptValues();
  const city = structuredClone(district.state());
  city.neighbors.firms.foundry.trust++;
  city.neighbors.firms.heights.trust++;
  district.restore(city);
  expect(
    receiptChanges({ ...before, stock: { ...before.stock, Tools: before.stock.Tools + 2 } }, receiptValues()),
  ).toEqual([
    { label: "−2 Tools", positive: false },
    { label: "+2 Trust", positive: true },
  ]);
});

test("refilling the tank and drinking show the actual change in stored water", () => {
  const before = receiptValues();
  const full = { ...before, stock: { ...before.stock, Money: before.stock.Money - 1 }, water: 8 };
  expect(receiptChanges(before, full)).toEqual([
    { label: "−$1.00", positive: false },
    { label: "+8 Water", positive: true },
  ]);
  expect(receiptChanges(full, { ...full, water: 7 })).toEqual([{ label: "−1 Water", positive: false }]);
});

test("savings and local company shares are distinct from brokerage assets", () => {
  const before = receiptValues();
  const city = structuredClone(district.state());
  city.finance.savings = 50;
  city.finance.holdings.uptown++;
  district.restore(city);
  const after = receiptValues();
  expect(receiptChanges(before, after)).toEqual([
    { label: "+$50.00 Savings", positive: true },
    { label: "+1 Share", positive: true },
  ]);
  expect(receiptChanges(after, before)).toEqual([
    { label: "−$50.00 Savings", positive: false },
    { label: "−1 Share", positive: false },
  ]);
});

test("City Hall receipts show treasury flows, influence spent and net support across blocs", () => {
  const before = receiptValues();
  const city = structuredClone(district.state());
  city.council.support.labor += 5;
  city.council.support.industry -= 5;
  district.restore(city);
  expect(receiptChanges(before, receiptValues())).toEqual([]);
  expect(receiptChanges(before, { ...before, treasury: before.treasury + 40 })).toEqual([
    { label: "+$40.00 Treasury", positive: true },
  ]);
  const next = structuredClone(city);
  next.council.support.mainStreet += 6;
  next.council.treasury -= 14;
  district.restore(next);
  expect(receiptChanges({ ...before, influence: before.influence + 2 }, receiptValues())).toEqual([
    { label: "−$14.00 Treasury", positive: false },
    { label: "−2 Influence", positive: false },
    { label: "+6% Support", positive: true },
  ]);
});

test("sub-precision noise and unchanged values produce no entries", () => {
  const before = receiptValues();
  expect(receiptChanges(before, before)).toEqual([]);
  expect(receiptChanges(before, { ...before, portfolio: { Money: 1e-10, Stock: 0.00004 } })).toEqual([]);
});

test("standing for a new City Hall term does not flash a support reset delta", () => {
  economy.train(N.Government);
  const beforeFirst = receiptValues();
  district.council.stand("labor");
  expect(receiptChanges(beforeFirst, receiptValues())).toEqual([]);

  const prior = structuredClone(district.state());
  prior.council.ticket = null;
  prior.council.promised = 0;
  prior.council.wins = 1;
  prior.council.support = { labor: 70, mainStreet: 60, industry: 55 };
  district.restore(prior);
  const beforeSecond = receiptValues();
  district.council.stand("mainStreet");
  expect(receiptChanges(beforeSecond, receiptValues())).toEqual([]);
});

test("margin purchases, repayments and sub-cent brokerage fills preserve sign and precision", () => {
  const before = { ...receiptValues(), portfolio: { Money: 0.5, Stock: 0 } };
  const marginBuy = { ...before, portfolio: { Money: -1.5, Stock: 2 } };
  expect(receiptChanges(before, marginBuy)).toEqual([
    { label: "−$2.00 Brokerage", positive: false },
    { label: "+2 Shares", positive: true },
  ]);
  const repaid = {
    ...marginBuy,
    stock: { ...marginBuy.stock, Money: marginBuy.stock.Money - 1.5 },
    portfolio: { Money: 0, Stock: 2 },
  };
  expect(receiptChanges(marginBuy, repaid)).toEqual([
    { label: "−$1.50", positive: false },
    { label: "+$1.50 Brokerage", positive: true },
  ]);
  const subCent = { ...before, portfolio: { Money: 0.5 - 0.001004, Stock: 0.001 } };
  expect(receiptChanges(before, subCent)).toEqual([
    { label: "−$0.001004 Brokerage", positive: false },
    { label: "+0.001 Shares", positive: true },
  ]);
});
