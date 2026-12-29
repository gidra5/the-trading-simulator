import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { createDistrict, cycleMs } from "../src/economy/district";
import { optionKinds, validInvestment } from "../src/economy/finance";
import { createInventory, Resource } from "../src/economy/inventory";
import { ProgressionNode } from "../src/progression/data";

const setup = (wallet: number, investor: boolean) =>
  createRoot(() => {
    const inventory = createInventory();
    inventory.addResource(Resource.Money, wallet);
    const city = createDistrict(
      inventory,
      () => 17,
      () => 1,
      (n) => investor && n === ProgressionNode.Investment,
      { train: () => {}, brokerage: () => 0 },
    );
    city.found("classic", "Jo");
    const advance = (n: number) => city.advance((city.state().cycle + n) * cycleMs);
    const balance = () => city.state().finance;
    return { city, bank: city.bank, inventory, advance, balance, cash: () => inventory.resources().Money };
  });

test("stock options require a license, an operating firm and the full premium", () => {
  for (const [wallet, investor] of [
    [5, false],
    [0.49, true],
  ] as const) {
    const { bank, cash, advance, balance } = setup(wallet, investor);
    advance(1);
    bank.buyOption("riverside", "call");
    expect(balance().options).toHaveLength(0);
    expect(cash()).toBe(wallet);
  }
  const { bank, cash, advance, balance } = setup(0.5, true);
  bank.buyOption("riverside", "call");
  advance(1);
  bank.buyOption("uptown", "put");
  expect(balance().options).toHaveLength(0);
  bank.buyOption("riverside", "call");
  expect(cash()).toBe(0);
  expect(bank.profit()).toBe(-0.5);
  expect(validInvestment(balance())).toBe(true);
});

test.each(optionKinds)("a %s uses the locked strike, pays cash once and cannot lose more than its premium", (kind) => {
  const results = new Set<number>();
  for (let delay = 1; delay <= 28; delay++) {
    const { city, bank, cash, advance, balance } = setup(50, true);
    advance(delay);
    const { strike, premium } = bank.optionTerms("riverside");
    bank.buyOption("riverside", kind);
    const option = balance().options[0];
    expect(option).toMatchObject({ kind, strike, premium, close: null, due: delay + 2 });
    expect(city.state().ledger[0]).toMatchObject({ kind: "equity", amount: -premium });
    advance(1);
    expect(cash()).toBe(50 - premium);
    expect(bank.netWorth()).toBe(50 + bank.optionValue(option).net);
    expect(balance().income).toBe(0);
    advance(1);
    const mark = bank.stockPrice("riverside").mark;
    const gross = Math.max(0, kind === "call" ? mark - strike : strike - mark);
    results.add(gross);
    expect(balance().lastOption?.close).toBe(mark);
    expect(cash()).toBe(50 - premium + gross);
    expect(balance().income).toBe(gross - premium);
    expect(city.state().ledger[0]).toMatchObject({ kind: "maturity", amount: gross });
    expect(bank.netWorth()).toBe(cash());
    expect(bank.profit()).toBe(gross - premium);
    expect(validInvestment(balance())).toBe(true);
    advance(15);
    expect(bank.optionValue(balance().lastOption!).price).toBe(mark);
    expect(cash()).toBe(50 - premium + gross);
    expect(city.state().earned).toBe(0);
    bank.buyOption("riverside", kind);
    expect(balance().options[0].close).toBeNull();
  }
  expect(results.has(0)).toBe(true);
  expect(results.size).toBeGreaterThan(1);
});

test("option validation, simultaneous settlement and save replay", () => {
  const { city, inventory, bank, balance, advance, cash } = setup(100, true);
  bank.save(25);
  advance(6);
  bank.back("riverside", 5);
  advance(4);
  bank.buyOption("riverside", "put");
  const option = balance().options[0];
  for (const bad of [{ premium: -1 }, { premium: 999 }, { strike: 0 }, { close: 1e6 }, { due: 1.5 }])
    expect(validInvestment({ ...balance(), options: [{ ...option, ...bad }] })).toBe(false);
  const save = structuredClone(city.state());
  const wallet = inventory.snapshot();
  advance(2);
  const after = cash();
  expect(after).toBeCloseTo(100 + balance().income);
  expect(city.state().ledger.filter((e) => e.kind === "maturity")).toHaveLength(3);
  city.restore(save);
  inventory.restore(wallet);
  advance(20);
  expect(cash()).toBe(after);
});

test("the savings partner bonus updates even a certificate already in progress", () => {
  const { city, bank, balance, cash, advance } = setup(5, true);
  bank.save(5);
  expect(bank.redemption(5)).toBe(6);
  advance(11);
  city.setWork({ ...city.state().work, deals: { Investment: "partner" } });
  expect(bank.savingsRate()).toBe(30);
  expect(bank.redemption(0.5)).toBe(0.65);
  advance(1);
  expect(cash()).toBe(6.5);
  expect(balance().income).toBe(1.5);
});

test("ten ten-cent interest payments unlock the first investment invitation", () => {
  const { bank, balance, advance } = setup(0.5, true);
  for (let n = 0; n < 10; n++) {
    bank.save(0.5);
    advance(12);
  }
  expect(balance().income).toBe(1);
});

test("futures require the Investment license, an operating business and a full cash deposit", () => {
  for (const [wallet, investor] of [
    [10, false],
    [9.99, true],
  ] as const) {
    const { bank, cash, advance, balance } = setup(wallet, investor);
    advance(1);
    bank.openFuture("riverside", "long");
    expect(balance().futures).toHaveLength(0);
    expect(cash()).toBe(wallet);
  }
  const { bank, advance, balance, cash } = setup(10, true);
  bank.openFuture("riverside", "long");
  advance(1);
  bank.openFuture("uptown", "short");
  expect(balance().futures).toHaveLength(0);
  bank.openFuture("riverside", "long");
  bank.openFuture("riverside", "short");
  expect(balance().futures[0]).toMatchObject({ side: "long", due: 13 });
  expect(cash()).toBe(0);
  expect(bank.netWorth()).toBe(10);
  expect(validInvestment(balance())).toBe(true);
});

test.each(["long", "short"] as const)("a %s future settles once at the last mark and supports early exit", (side) => {
  const { bank, advance, balance, cash, city } = setup(40, true);
  advance(1);
  bank.openFuture("riverside", side);
  const position = balance().futures[0];
  advance(5);
  const result = bank.futureValue(position);
  expect(bank.netWorth()).toBe(40 + result.net);
  expect(bank.profit()).toBe(result.net);
  const saved = structuredClone(city.state());
  bank.closeFuture(position.id);
  expect(cash()).toBe(40 + result.net);
  expect(balance().lastFuture).toMatchObject({ due: 6, close: result.price });
  bank.closeFuture(position.id);
  expect(cash()).toBe(40 + result.net);
  expect(balance().income).toBe(result.net);
  expect(validInvestment(balance())).toBe(true);
  expect(validInvestment({ ...balance(), lastFuture: { ...balance().lastFuture!, entry: -1 } })).toBe(false);
  expect(validInvestment({ ...balance(), lastFuture: { ...balance().lastFuture!, due: -1 } })).toBe(false);
  expect(validInvestment({ ...balance(), lastFuture: { ...balance().lastFuture!, close: 99999 } })).toBe(false);
  const loaded = setup(30, true);
  loaded.city.restore(saved);
  loaded.advance(7);
  const mark = loaded.bank.stockPrice("riverside").mark;
  const change = (side === "long" ? 1 : -1) * (mark - position.entry);
  expect(loaded.cash()).toBe(40 + Math.max(-10, change));
  expect(loaded.balance().lastFuture?.close).toBe(mark);
  loaded.advance(12);
  expect(loaded.cash()).toBe(40 + Math.max(-10, change));
});

test("a short hedge offsets price moves until a gap consumes the deposit", () => {
  const { city, bank, cash, advance, balance } = setup(200, true);
  advance(1);
  bank.shares("riverside", "buy");
  bank.openFuture("riverside", "short");
  const wallet = cash();
  const openValue = bank.netWorth();
  const move = (amount: number) => {
    const state = structuredClone(city.state());
    state.neighbors.firms.riverside.cash += amount * 20;
    city.restore(state);
  };
  move(4);
  expect(bank.netWorth()).toBe(openValue);
  move(25);
  bank.tick();
  expect(balance().lastFuture?.close).not.toBeNull();
  expect(balance().income).toBe(-10);
  expect(cash()).toBe(wallet);
  expect(validInvestment(balance())).toBe(true);
});
