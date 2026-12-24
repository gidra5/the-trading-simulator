import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { createDistrict, cycleMs } from "../src/economy/district";
import { validInvestment } from "../src/economy/finance";
import { createInventory, Resource } from "../src/economy/inventory";
import { ProgressionNode } from "../src/progression/data";

const setup = (seed: number, wallet = 500) =>
  createRoot(() => {
    const inventory = createInventory();
    inventory.addResource(Resource.Money, wallet);
    const city = createDistrict(
      inventory,
      () => seed,
      () => 1,
      (n) => n === ProgressionNode.Investment,
      { train: () => {}, brokerage: () => 0 },
    );
    city.found("classic", "Jo");
    city.setWork({ ...city.state().work, deals: { Investment: "partner" } });
    const advance = (n: number) => city.advance((city.state().cycle + n) * cycleMs);
    const balance = () => city.state().finance;
    const file = () => balance().bulletin!;
    const cash = () => inventory.resources().Money;
    return { city, inventory, bank: city.bank, office: city.bank.disclosures, advance, balance, file, cash };
  });

test("The Board protects the opening period and preexisting investments", () => {
  const { office, bank, advance, balance } = setup(17);
  advance(19);
  office.open();
  expect(balance().bulletin).toBeNull();
  advance(1);
  expect(office.enabled()).toBe(true);
  bank.shares("riverside", "buy");
  office.open();
  expect(balance().bulletin).toBeNull();
  bank.shares("riverside", "sell");
  bank.buyOption("riverside", "call");
  expect(office.candidates()).toEqual([]);
  advance(2);
  bank.openFuture("riverside", "short");
  expect(office.candidates()).toEqual([]);
  bank.closeFuture(balance().futures[0].id);
  bank.back("riverside", 5);
  expect(office.candidates()).toEqual([]);
  advance(6);
  expect(office.candidates()).toEqual(["riverside"]);
});

test("Filing the news publishes the price change, earns one fee and improves standing", () => {
  const { bank, office, advance, balance, file, cash } = setup(5);
  const reference = setup(5);
  advance(20);
  reference.advance(20);
  office.open();
  const sealed = file();
  expect(sealed).toMatchObject({ phase: "sealed", release: 26, standing: 0 });
  expect(validInvestment(balance())).toBe(true);
  const before = bank.stockPrice("riverside").mark;
  bank.openFuture("riverside", "long");
  bank.buyOption("riverside", "put");
  bank.back("riverside", 5);
  bank.shares("riverside", "buy");
  expect(cash()).toBe(500);
  expect(balance().holdings.riverside).toBe(0);
  office.answer(sealed, "publish");
  office.answer(sealed, "publish");
  expect(cash()).toBe(503);
  expect(file()).toMatchObject({ phase: "disclosed", release: 20, standing: 1 });
  expect(bank.stockPrice("riverside").mark - before).toBe(sealed.news === "award" ? 24 : -24);
  expect(office.blocked("riverside")).toBe(false);
  expect(bank.profit()).toBe(3);
  expect(validInvestment(balance())).toBe(true);
  advance(12);
  reference.advance(12);
  expect(bank.stockPrice("riverside")).toEqual(reference.bank.stockPrice("riverside"));
  expect(office.ready()).toBe(false);
  advance(24);
  expect(office.ready()).toBe(true);
  office.open();
  expect(office.exposure(file())).toBe(50);
});

test("A sealed file expires without a trade or earnings, including when a deposit is unaffordable", () => {
  const { office, advance, balance, file, cash } = setup(17, 19.99);
  advance(20);
  office.open();
  office.answer(file(), "trade");
  expect(file().phase).toBe("sealed");
  advance(8);
  expect(file().phase).toBe("released");
  expect(cash()).toBe(19.99);
  expect(balance().income).toBe(0);
  expect(validInvestment(balance())).toBe(true);
});

test("An insider stake uses real capital, survives reload and can settle once before the decision", () => {
  const { office, bank, city, inventory, advance, balance, file, cash } = setup(9);
  advance(20);
  office.open();
  const sealed = file();
  office.answer(sealed, "trade");
  office.answer(sealed, "trade");
  expect(cash()).toBe(480);
  expect(bank.netWorth()).toBe(500);
  expect(file()).toMatchObject({ phase: "exposed", entry: bank.stockPrice("riverside").mark });
  expect(validInvestment(balance())).toBe(true);
  advance(6);
  const hearing = file();
  expect(hearing).toMatchObject({ phase: "hearing", close: bank.stockPrice("riverside").mark });
  const snapshot = structuredClone(city.state());
  const wallet = inventory.snapshot();
  advance(5);
  const result = { file: file(), cash: cash() };
  city.restore(snapshot);
  inventory.restore(wallet);
  advance(5);
  expect({ file: file(), cash: cash() }).toEqual(result);
  city.restore(snapshot);
  inventory.restore(wallet);
  const bill = file();
  office.answer(bill, "confess");
  office.answer(bill, "confess");
  advance(5);
  expect(cash()).toBe(496);
  expect(balance().income).toBe(-4);
  expect(bank.netWorth()).toBe(496);
  expect(file().phase).toBe("confessed");
  expect(office.blocked("riverside")).toBe(false);
  expect(validInvestment(balance())).toBe(true);
});

test("Hearings can clear the stake or confiscate it, with a timed suspension and restorable standing", () => {
  const outcomes = new Set<string>();
  for (let seed = 1; seed <= 12; seed++) {
    const { office, bank, advance, balance, file, cash } = setup(seed);
    advance(20);
    office.open();
    office.answer(file(), "trade");
    advance(11);
    const closed = file();
    expect(validInvestment(balance())).toBe(true);
    outcomes.add(closed.phase);
    const banned = closed.phase === "banned";
    const delta = banned ? -office.deposit : office.net(closed);
    expect(cash()).toBe(500 + delta);
    expect(balance().income).toBe(delta);
    expect(office.blocked("riverside")).toBe(banned);
    if (banned) {
      bank.shares("riverside", "buy");
      bank.buyOption("riverside", "call");
      bank.openFuture("riverside", "long");
      bank.back("riverside", 5);
      expect(cash()).toBe(480);
      advance(23);
      expect(office.blocked("riverside")).toBe(true);
      advance(1);
      expect(office.blocked("riverside")).toBe(false);
      expect(office.ready()).toBe(false);
      advance(7);
      office.open();
      office.answer(file(), "publish");
      expect(file().standing).toBe(-1);
    }
    expect(bank.netWorth()).toBe(cash());
  }
  expect(outcomes).toEqual(new Set(["banned", "cleared"]));
});

test("Invalid regulator states, identifiers and unreleased quotes are rejected on import", () => {
  const { office, advance, balance, file } = setup(3);
  advance(20);
  office.open();
  for (const fake of [
    { phase: "stolen" },
    { release: -1 },
    { news: "none" },
    { standing: 3 },
    { close: 230 },
    { entry: 999 },
    { borough: "none" },
  ]) {
    expect(validInvestment({ ...balance(), bulletin: { ...file(), ...fake } as ReturnType<typeof file> })).toBe(false);
  }
});
