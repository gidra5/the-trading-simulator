import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { createDistrict, cycleMs } from "../src/economy/district";
import { createInventory, Resource } from "../src/economy/inventory";
import { validInvestment } from "../src/economy/finance";
import { validCrew } from "../src/economy/company";
import { ProgressionNode } from "../src/progression/data";
import { createJobs } from "../src/economy/jobs";
import { actor, district, time, restore, resetProgress, snapshot } from "../src/routes/game/state";
import { validSave, versionedStore, type SaveFile } from "../src/routes/game/saveFormat";

const { Management, Investment, Trading } = ProgressionNode;
const career = (license: ProgressionNode, wallet: number) =>
  createRoot(() => {
    const inventory = createInventory();
    inventory.addResource(Resource.Money, wallet);
    const city = createDistrict(
      inventory,
      () => 17,
      () => 1,
      (n) => n === license,
      { train: () => {}, brokerage: () => 0 },
    );
    city.found("classic", "Jo");
    return {
      city,
      bank: city.bank,
      crew: city.crew,
      book: city.company,
      cash: () => inventory.resources().Money,
      inventory,
      finance: () => city.state().finance,
      advance: (cycles: number) => city.advance((city.state().cycle + cycles) * cycleMs),
    };
  });

test("crew assignments and retail investments need their own license", () => {
  const { city, bank, crew, advance, cash } = career(Trading, 500);
  city.register("Offices");
  crew.assign("dispatcher");
  bank.save(5);
  advance(1);
  bank.back("riverside", 5);
  advance(12);
  expect(crew.active()).toBe(0);
  expect(cash()).toBe(500);
  expect(city.company().name).toBe("");
});

test("Management can earn its way into public contracts without land, credit or a starting grant", () => {
  const { city, crew, advance, cash, book } = career(Management, 0);
  expect(crew.canAssign("dispatcher")).toBe(false);
  city.register("Tin Roof");
  expect(crew.canAssign("engineer")).toBe(false);
  expect(crew.canAssign("agent")).toBe(false);
  expect(crew.canAssign("dispatcher")).toBe(true);
  for (let n = 0; n < 10; n++) {
    crew.assign("dispatcher");
    crew.assign("dispatcher");
    expect(crew.active()).toBe(1);
    expect(crew.capacity()).toBe(n < 4 ? 1 : 2);
    advance(2);
    expect(crew.completed()).toBe(n + 1);
    expect(book().crew.net).toBe(cash());
  }
  expect(crew.capacity()).toBe(3);
  const balance = cash();
  for (const role of ["engineer", "agent", "dispatcher"] as const) crew.assign(role);
  expect(cash()).toBe(balance - 26);
  expect(crew.active()).toBe(3);
  const expected = Object.values(book().crew.bookings).reduce((sum, b) => sum + b!.payment, cash());
  advance(5);
  expect(crew.active()).toBe(0);
  expect(cash()).toBe(expected);
  expect(validCrew(book().crew)).toBe(true);
  expect(city.state().deliveries).toBe(0);
  expect(Object.values(city.state().plots).some(Boolean)).toBe(false);
  for (let i = 0; i < 3 && cash() < 180; i++) {
    crew.assign("engineer");
    advance(5);
  }
  city.bidFor("metro");
  expect(book().project).toBe("metro");
});

test("a priority booking locks its fee, survives a save and pays out once", () => {
  const { city, crew, book, cash, inventory, advance } = career(Management, 20);
  city.register("Tin Roof");
  expect(crew.quote("engineer").priority).toBe(true);
  crew.assign("engineer");
  expect(cash()).toBe(0);
  advance(4);
  expect(crew.quote("engineer").priority).toBe(false);
  const save = structuredClone(city.state());
  const wallet = inventory.snapshot();
  const booking = book().crew.bookings.engineer!;
  expect(validCrew({ ...book().crew, bookings: { ...book().crew.bookings, engineer: { ...booking, due: -1 } } })).toBe(
    false,
  );
  advance(1);
  expect(cash()).toBe(booking.payment);
  city.restore(save);
  inventory.restore(wallet);
  advance(20);
  expect(cash()).toBe(booking.payment);
  expect(crew.completed()).toBe(1);
  expect(crew.quote("engineer").payment).toBeGreaterThan(booking.cost + 42);
});

test("a half-dollar certificate can be the first investment, pays back once and never creates operating revenue", () => {
  const { bank, city, finance, cash, advance } = career(Investment, 0.5);
  bank.borrow();
  expect(cash()).toBe(0.5);
  bank.save(0.5);
  bank.save(0.5);
  expect(cash()).toBe(0);
  expect(finance().savings).toBe(0.5);
  expect(bank.netWorth()).toBe(0.5);
  expect(validInvestment(finance())).toBe(true);
  advance(11);
  expect(cash()).toBe(0);
  advance(1);
  expect(cash()).toBeCloseTo(0.6);
  advance(24);
  expect(bank.profit()).toBeCloseTo(0.1);
  expect(bank.netWorth()).toBeCloseTo(0.6);
  expect(cash()).toBeCloseTo(0.6);
  expect(city.state().earned).toBe(0);
});

test("topping up restarts the full term, and principal never exceeds fifty dollars", () => {
  const { bank, cash, advance, finance } = career(Investment, 100);
  bank.save(25);
  advance(11);
  bank.save(25);
  bank.save(5);
  advance(1);
  expect(cash()).toBe(50);
  expect(finance().savings).toBe(50);
  expect(validInvestment({ ...finance(), savingsDue: 0 })).toBe(false);
  advance(11);
  expect(cash()).toBe(110);
  expect(finance().income).toBe(10);
});

test("a six-cycle note settles on actual local sales and the player cannot double-book it", () => {
  const outcomes = new Set<number>();
  for (let delay = 1; delay <= 8; delay++) {
    const { bank, city, finance, cash, advance } = career(Investment, 10);
    advance(delay);
    bank.back("riverside", 5);
    bank.back("riverside", 5);
    expect(cash()).toBe(5);
    const note = finance().venture!;
    expect(note.sold).toBeNull();
    expect(bank.netWorth()).toBe(10);
    expect(validInvestment(finance())).toBe(true);
    expect(validInvestment({ ...finance(), venture: { ...note, stake: 1e9 } })).toBe(false);
    advance(5);
    expect(cash()).toBe(5);
    advance(1);
    const sold = city.state().neighbors.firms.riverside.sold - note.baseline;
    expect(finance().venture!.sold).toBe(sold);
    expect(cash()).toBe(sold >= note.target ? 13 : 8.5);
    expect(bank.netWorth()).toBe(cash());
    outcomes.add(cash());
    advance(9);
    expect(bank.profit()).toBeCloseTo(cash() - 10);
    expect(city.state().deliveries).toBe(0);
  }
  expect(outcomes.size).toBe(2);
});

test("investors hold and trade local equity without a registered company", () => {
  const { city, bank, cash, advance, finance } = career(Investment, 500);
  advance(1);
  bank.shares("riverside", "buy");
  expect(bank.stockValue()).toBe(bank.stockPrice("riverside").bid);
  expect(bank.profit()).toBe(-6);
  expect(bank.netWorth()).toBe(494);
  advance(23);
  expect(finance().income).toBeGreaterThan(0);
  bank.shares("riverside", "sell");
  expect(bank.stockValue()).toBe(0);
  expect(cash() - 500).toBeCloseTo(bank.profit());
  expect(city.company().name).toBe("");
});

test("ten paper shifts fund a first investment and a saved crew returns alongside the sales note", async () => {
  const shape = snapshot();
  const work = createJobs(actor, district, () => 0.55);
  const next = (cycles: number) => {
    time.advance(cycles * cycleMs);
    district.advance(time.time());
  };
  try {
    district.found("classic", "Jo");
    actor.progression.grant(ProgressionNode.Handwork);
    for (let i = 0; i < 10; i++) work.shift("papers");
    actor.progression.grant(Investment);
    expect(actor.inventory.resources().Money).toBe(5.5);
    district.bank.save(0.5);
    expect(actor.inventory.resources().Money).toBe(5);
    next(12);
    actor.progression.grant(ProgressionNode.Venture);
    district.bank.back("riverside", 0.5);
    for (let i = 0; i < 22; i++) work.shift("papers");
    actor.progression.grant(Management);
    district.register("Tin Roof");
    district.crew.assign("dispatcher");
    next(1);
    expect(district.crew.active()).toBe(1);
    expect(district.state().finance.venture?.sold).toBeNull();
    let file!: SaveFile;
    await versionedStore({
      save: async (data) => {
        file = JSON.parse(JSON.stringify(data));
      },
      load: async () => file,
    }).save(snapshot());
    expect(validSave(file, shape)).toBe(true);
    next(10);
    const expected = actor.inventory.resources().Money;
    resetProgress();
    restore(file);
    next(10);
    expect(actor.inventory.resources().Money).toBe(expected);
    expect(district.crew.completed()).toBe(1);
    expect(district.state().finance.venture?.sold).toEqual(expect.any(Number));
    expect(Object.values(district.state().plots).some(Boolean)).toBe(false);
  } finally {
    resetProgress();
  }
});

test("renewals remit only the interest until the saver releases the principal", () => {
  const { bank, cash, advance, finance, city } = career(Investment, 50);
  bank.renew(true);
  expect(finance().renewSavings).toBe(false);
  bank.save(50);
  bank.renew(true);
  advance(24);
  expect(cash()).toBe(20);
  expect(bank.netWorth()).toBe(70);
  expect(finance()).toMatchObject({ savings: 50, savingsDue: 36, income: 20 });
  expect(validInvestment(finance())).toBe(true);
  const saved = structuredClone(city.state());
  bank.renew(false);
  advance(12);
  expect(cash()).toBe(80);
  expect(finance()).toMatchObject({ savings: 0, savingsDue: 0, income: 30 });
  expect(validInvestment({ ...finance(), renewSavings: true })).toBe(false);
  expect(saved.finance.renewSavings).toBe(true);
});

test("settled share gains include both sides of the spread and use average purchase cost", () => {
  const { bank, cash, advance, finance } = career(Investment, 1000);
  advance(1);
  const first = bank.stockPrice("riverside").ask;
  bank.shares("riverside", "buy");
  expect(bank.profit()).toBe(-6);
  expect(finance().income).toBe(0);
  bank.shares("riverside", "sell");
  expect(finance().income).toBe(-6);
  bank.shares("riverside", "buy");
  advance(25);
  const second = bank.stockPrice("riverside").ask;
  bank.shares("riverside", "buy");
  const average = (first + second) / 2;
  expect(bank.averageCost("riverside")).toBe(average);
  const realized = finance().income;
  const bid = bank.stockPrice("riverside").bid;
  bank.shares("riverside", "sell");
  expect(finance().income).toBe(realized + bid - average);
  expect(finance().shareCost.riverside).toBe(average);
  expect(validInvestment(finance())).toBe(true);
  bank.shares("riverside", "sell");
  expect(finance().shareCost.riverside).toBe(0);
  expect(finance().income).toBeCloseTo(cash() - 1000);
  expect(bank.profit()).toBeCloseTo(finance().income);
});
