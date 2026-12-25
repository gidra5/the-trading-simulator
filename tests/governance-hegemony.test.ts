import { createRoot } from "solid-js";
import { afterEach, expect, test } from "vitest";
import { accounts, validCirculation } from "../src/economy/circulation";
import { blocs, validCouncil } from "../src/economy/council";
import { cycleMs } from "../src/economy/district";
import { validInvestment } from "../src/economy/finance";
import { Resource } from "../src/economy/inventory";
import { validNeighbors } from "../src/economy/neighbors";
import { applyCommand, recordCommands, type Command } from "../src/partners/commands";
import { ProgressionMetric, ProgressionNode } from "../src/progression/data";
import { createGame } from "../src/routes/game/createGame";
import { saveFormat, validSave, type SaveFile } from "../src/routes/game/saveFormat";

const roots: VoidFunction[] = [];
afterEach(() => roots.splice(0).forEach((dispose) => dispose()));

function setup() {
  const game = createRoot((dispose) => {
    roots.push(dispose);
    return createGame();
  });
  const shape = game.snapshot();
  const {
    district: d,
    actor: { inventory: inv, progression },
  } = game;
  const { state, council, bank, logistics } = d;
  const c = inv.circulation;
  game.settings.setSeed(17);
  d.found("builder", "June");
  progression.addMetric(ProgressionMetric.Handwork, 10);
  progression.advanceFrontier(ProgressionNode.Government);
  const office = () => state().council;
  const step = (n: number) => {
    game.time.advance(n * cycleMs);
    d.advance(game.time.time());
  };
  const save = (): SaveFile => ({ ...structuredClone(game.snapshot()), format: saveFormat });
  const valid = (file: SaveFile) => validSave(file, shape);
  const check = () => {
    const args = [c.state(), state(), inv.resources().Money, game.actor.account.portfolio().Money] as const;
    expect(validCirculation(...args)).toBe(true);
    const { held, issued } = accounts(...args);
    expect(Math.round(100 * held)).toBe(100 * issued);
    expect(validCouncil(office())).toBe(true);
    expect(validNeighbors(state().neighbors)).toBe(true);
    expect(validInvestment(state().finance)).toBe(true);
  };
  const win = () => {
    council.stand("labor");
    council.move("wages", 1);
    step(3);
    council.move("services", 1);
    step(3);
    council.move("forum", 0);
    step(3);
    council.election();
    expect(office().wins).toBe(1);
    council.stand("labor");
  };
  const buy = (n: number) => {
    for (let i = 0; i < n; i++) bank.shares("riverside", "buy");
  };
  return { game, d, inv, c, state, office, council, bank, logistics, step, save, valid, check, win, buy };
}

test("bond quotes lock before proceeds settle arrears or lift reserves into AAA", () => {
  const { d, c, office, council, win, check } = setup();
  const rating = (grade: string, cost: number) => {
    expect(council.creditRating()).toBe(grade);
    expect(council.bondCost()).toBe(cost);
  };
  rating("AA", 33);
  win();
  const treasury = (amount: number) => {
    c.external("bank", "treasury", office().treasury - amount);
    d.restore({ ...d.state(), council: { ...office(), treasury: amount } });
  };
  treasury(39);
  rating("AA", 33);
  council.bond();
  expect(office().bond).toBe(33);
  rating("AAA", 30);
  council.bond();
  treasury(40);
  rating("AAA", 30);
  const snapshot = structuredClone(d.state());
  Object.assign(snapshot.council, { hearing: 3, support: { labor: 95, mainStreet: 95, industry: 95 } });
  d.restore(snapshot);
  const trust = office().legitimacy;
  council.election();
  for (const b of blocs) expect(council.legitimacy(b)).toBe(trust[b] + (b === "labor" ? 3 : 1));
  council.stand("labor");
  council.print(120);
  rating("A", 36);
  treasury(0);
  const due = (bank: number) =>
    d.restore({ ...d.state(), council: { ...office(), arrears: { ...office().arrears, bank } } });
  due(1);
  rating("BBB", 39);
  due(19);
  rating("BBB", 39);
  due(20);
  rating("BB", 42);
  due(1);
  c.issue(40);
  c.external("bank", "treasury", 40);
  rating("BB", 42);
  d.restore({ ...d.state(), council: { ...office(), code: { ...office().code, credit: 2 } } });
  rating("BB", 48);
  council.bond();
  expect(office().bond).toBe(48);
  rating("A", 42);
  check();
  for (const bond of [0, 30, 33, 36, 39, 42, 45, 48]) expect(validCouncil({ ...office(), bond })).toBe(true);
  for (const bond of [-3, 27, 30.5, 31, 49, 51]) expect(validCouncil({ ...office(), bond })).toBe(false);
});

test("public works compete for workers, replace relief and pay households through the hearing budget", () => {
  const { game, d, c, council, office, logistics, state, step, win, check } = setup();
  council.stand("labor");
  council.setPublicJobs(2);
  expect(office().publicJobs).toBe(0);
  // Close the first term before hiring. Isolate the hiring market from rival mill demand.
  win();
  const next = structuredClone(state());
  for (const firm of Object.values(next.neighbors.firms)) firm.active = false;
  next.neighbors.offer = null;
  d.restore(next);
  const budget = () => council.budget(office().code);
  const baseline = budget();
  expect(baseline.labor?.relief).toBe(2);
  const pool = logistics.available("riverside");
  for (const n of [6, 0, 1, 2, 3]) {
    council.setPublicJobs(n);
    expect(logistics.available("riverside")).toBe(pool - n);
    expect(budget().labor?.employed).toBe(Math.min(12, 10 + n));
    expect(budget().expenses.households).toBe(baseline.expenses.households + 2 * n - Math.min(2, n));
    expect(budget().legitimacyAfter.labor).toBe(council.legitimacy("labor") + Number(n >= 2));
  }
  for (const n of [-1, 1.5, 7]) council.setPublicJobs(n);
  expect(office().publicJobs).toBe(3);
  const trust = council.legitimacy("labor");
  const before = structuredClone(game.snapshot());
  council.setPublicJobs(0);
  step(3);
  const without = c.state().residents.map((h) => h.prosperity);
  game.restore(before);
  council.move("forum", 0);
  council.setPublicJobs(0);
  expect(office().publicJobs).toBe(3);
  step(3);
  expect(council.legitimacy("labor")).toBe(trust + 1);
  expect(c.state().residents.map((h) => h.prosperity)).toEqual(without.map((n) => n + 1));
  check();
});

test.each([
  ["transitAct", 14, "employers", [5, 4, -3]],
  ["greenBelt", 10, "households", [4, 5, -4]],
  ["tariffShield", 0, "industry", [-5, 2, 7]],
  ["welfareCompact", 16, "households", [8, 0, -6]],
] as const)(
  "%s transfers the outlay once, changes support and expires at the ballot",
  (id, cost, recipient, swings) => {
    const { council, office, c, step, check, valid, save } = setup();
    council.passCharter(id);
    expect(office().activeCharter).toBeNull();
    council.stand("mainStreet");
    const prior = office();
    const balance = c.balance(recipient);
    council.passCharter(id);
    expect(office()).toMatchObject({ treasury: prior.treasury - cost, activeCharter: id, charterTerm: 1 });
    expect(c.balance(recipient)).toBe(balance + cost);
    expect(blocs.map((b) => office().support[b] - prior.support[b])).toEqual(swings);
    const enacted = office();
    council.passCharter(id === "greenBelt" ? "tariffShield" : "greenBelt");
    expect(office()).toBe(enacted);
    expect(valid(save())).toBe(true);
    check();
    for (let i = 0; i < 3; i++) {
      council.move("forum", 0);
      step(3);
    }
    council.election();
    expect(office().activeCharter).toBeNull();
    expect(council.tradeFactor(false)).toBe(1);
    council.stand("industry");
    council.passCharter("tariffShield");
    expect(office().charterTerm).toBe(2);
    check();
  },
);

test("transit cuts only paved cart trips, green belts add housing and tariffs affect only sales", () => {
  const { d, council, logistics, state, check } = setup();
  d.restore({ ...state(), roads: Array.from({ length: 17 }, (_, i) => 265 + i) });
  const paved = () => logistics.transit(264, 282).cycles;
  const unpaved = () => logistics.transit(288, 306).cycles;
  expect(paved()).toBe(2);
  const slow = unpaved();
  const rate = d.freightRate();
  council.stand("labor");
  council.passCharter("transitAct");
  expect(d.freightRate()).toBeCloseTo(rate * 1.1);
  expect(paved()).toBe(1);
  expect(logistics.transit(264, 265).cycles).toBe(1);
  expect(unpaved()).toBe(slow);
  check();

  const green = setup();
  green.d.build(274, "homes");
  green.d.build(275, "homes");
  const housing = green.d.housing("riverside");
  green.council.stand("labor");
  green.council.passCharter("greenBelt");
  expect(green.d.housing("riverside")).toBe(housing + 12);
  green.check();

  const tariff = setup();
  tariff.council.stand("industry");
  tariff.council.passCharter("tariffShield");
  expect(tariff.council.tradeFactor(false)).toBe(1.08);
  expect(tariff.council.tradeFactor(true)).toBe(1);
  tariff.check();
});

test.each(["none", "welfareCompact", "profitShare"] as const)(
  "%s under a real threat of a minimum-wage walkout",
  (policy) => {
    const { d, c, council, state, check } = setup();
    d.register("Workers United");
    for (const i of [274, 275, 276, 277, 278]) d.build(i, "farm");
    d.logistics.recruit();
    council.stand("labor");
    if (policy === "welfareCompact") council.passCharter(policy);
    if (policy === "profitShare") d.setProfitShare(5);
    const city = structuredClone(state());
    city.cycle = 24;
    for (const shop of Object.values(city.network.shops)) {
      if (shop.shift === "owner") continue;
      shop.shift = "working";
      shop.until = 32;
    }
    d.restore(city);
    c.update({ residents: c.state().residents.map((h) => ({ ...h, prosperity: 20 })) });
    d.residents.tick([]);
    expect(c.strike() !== null).toBe(policy === "none");
    expect(c.state().residents[0].prosperity).toBe(policy === "welfareCompact" ? 24 : 21);
    check();
  },
);

test("a health plan without covered employees earns no labor trust", () => {
  const { d, council, step, check } = setup();
  d.register("Calder Manufacturing");
  d.toggleBenefit("healthPlan");
  expect(d.payroll()).toBe(0);
  const trust = council.legitimacy("labor");
  step(12);
  expect(council.legitimacy("labor")).toBe(trust);
  check();
});

test("benefits charge fixed per-cycle rates, prevent wear and improve trust, quality and study", () => {
  const { d, inv, council, step, check } = setup();
  d.toggleBenefit("healthPlan");
  d.setProfitShare(10);
  expect(d.company()).toMatchObject({ benefits: [], profitShare: 0 });
  d.register("Calder Manufacturing");
  d.hire("agent");
  d.build(274, "farm");
  d.build(275, "mill");
  d.logistics.employ(275);
  d.manage(274, "upgrade");
  const base = d.payroll();
  const grade = d.fabrication.grade("flour", false);
  d.toggleBenefit("healthPlan");
  expect(d.payroll()).toBe(base + 4);
  d.toggleBenefit("trainingStipend");
  expect(d.payroll()).toBe(base + 6);
  expect(d.fabrication.grade("flour", false)).toBe(grade + 8);
  expect(d.fabrication.grade("flour", true)).toBe(108);
  inv.addResource(Resource.Food, 10);
  d.fabrication.craft("flour");
  expect(d.fabrication.lot("flour").grade).toBe(grade + 8);
  const trust = council.legitimacy("labor");
  const points = d.academy().points;
  const money = inv.resources().Money;
  step(1);
  expect(inv.resources().Money).toBe(money - 11);
  expect(d.state().plots[274].wear).toBe(1);
  d.manage(274, "upgrade");
  step(1);
  expect(d.state().plots[274].wear).toBe(4);
  step(2);
  expect(d.academy().points).toBe(points + 2);
  step(8);
  expect(council.legitimacy("labor")).toBe(trust + 1);
  d.toggleBenefit("healthPlan");
  d.toggleBenefit("trainingStipend");
  expect(d.payroll()).toBe(base);
  check();
});

test("profit sharing rounds commercial receipts to cents and adds output on the first working shift", () => {
  const { game, d, inv, c, step, state, check } = setup();
  d.register("Mill Street");
  d.build(274, "farm");
  d.build(275, "mill");
  d.logistics.employ(275);
  inv.addResource(Resource.Food, 12);
  for (const rate of [5, 10] as const) {
    d.setProfitShare(rate);
    const wallet = inv.resources().Money;
    const households = c.balance("households");
    const payday = c.state().payday;
    d.trade(Resource.Food, 5, "sale");
    const revenue = state().ledger[0].amount;
    const share = Math.round(revenue * rate) / 100;
    expect(share).toBeGreaterThan(0);
    expect(inv.resources().Money).toBeCloseTo(wallet + revenue - share, 8);
    expect(c.balance("households")).toBeCloseTo(households + share, 8);
    expect(c.state().payday).toBeCloseTo(payday + share, 8);
    check();
  }
  const owner = d.production(274)!.amount;
  const initial = structuredClone(game.snapshot());
  d.setProfitShare(5);
  expect(d.production(274)!.amount).toBe(owner);
  step(3);
  const produced = state().produced;
  const batch = d.production(275)!.amount;
  game.restore(initial);
  step(3);
  expect(d.logistics.shop(275).shift).toBe("working");
  expect(d.production(275)!.amount).toBe(batch + 1);
  expect(state().produced).toBe(produced + d.logistics.shop(275).batches);
  check();
});

test("majority controls growth, supply quotes and invitations until the deciding share is sold", () => {
  const { bank, d, state, logistics, step, buy, check } = setup();
  d.register("Mill Street");
  step(1);
  buy(5);
  bank.setDirective("riverside", "supply");
  expect(bank.boardSeat("riverside")).toBe(false);
  expect(state().finance.directives.riverside).toBe("growth");
  buy(1);
  expect(bank.boardSeat("riverside")).toBe(true);
  const made = state().neighbors.firms.riverside.made;
  step(1);
  expect(state().neighbors.firms.riverside.made).toBe(made + 1);
  const ask = logistics.price("riverside", true);
  const bid = logistics.price("riverside", false);
  bank.setDirective("riverside", "supply");
  expect(logistics.price("riverside", true)).toBe(Math.round(ask * 0.85));
  expect(logistics.price("riverside", false)).toBe(bid);
  for (let visits = 0; visits < 5; visits++) {
    const neighbors = { ...state().neighbors, offer: null, cooldown: 0, visits };
    d.restore({ ...state(), neighbors });
    step(1);
    expect(state().neighbors.offer?.borough === "riverside").toBe([0, 4].includes((17 + visits) % 5));
  }
  buy(1);
  bank.shares("riverside", "sell");
  expect(state().finance.directives.riverside).toBe("supply");
  bank.shares("riverside", "sell");
  expect(bank.boardSeat("riverside")).toBe(false);
  expect(state().finance.directives.riverside).toBe("growth");
  expect(logistics.price("riverside", true)).toBe(ask);
  check();
});

test.each([
  [6, 8, 40],
  [7, 6, 34],
])(
  "12-cycle dividend bonus rounds down for %i shares after %i sales and applies only to the directed firm",
  (shares, sales, expected) => {
    const { d, state, bank, inv, step, buy, check } = setup();
    d.register("Mill Street");
    step(1);
    buy(shares);
    bank.shares("foundry", "buy");
    bank.setDirective("riverside", "dividend");
    const snapshot = structuredClone(state());
    snapshot.cycle = 12;
    for (const b of ["riverside", "foundry"] as const)
      Object.assign(snapshot.neighbors.firms[b], { sold: sales, made: sales });
    d.restore(snapshot);
    const money = inv.resources().Money;
    bank.tick();
    expect(inv.resources().Money - money).toBe(expected);
    expect(state().finance.income).toBe(expected);
    check();
  },
);

test("all governance commands replay, persist and reject invalid inputs and inconsistent saves", () => {
  const { game, d, bank, council, win, buy, save, valid, check } = setup();
  d.register("Mill Street");
  win();
  buy(6);
  const other = setup().game;
  other.restore(structuredClone(game.snapshot()));
  const sent: Command[] = [];
  const stop = recordCommands(game, (command) => sent.push(JSON.parse(JSON.stringify(command))));
  council.setPublicJobs(6);
  council.passCharter("greenBelt");
  d.toggleBenefit("trainingStipend");
  d.setProfitShare(10);
  bank.setDirective("riverside", "supply");
  stop();
  expect(sent.map((c) => c.method)).toEqual([
    "setPublicJobs",
    "passCharter",
    "toggleBenefit",
    "setProfitShare",
    "setDirective",
  ]);
  for (const cmd of sent) expect(applyCommand(other, cmd)).toBe(true);
  expect(other.district.state()).toEqual(d.state());
  expect(other.actor.inventory.snapshot()).toEqual(game.actor.inventory.snapshot());
  for (const [i, args] of [
    [0, [7]],
    [0, [2.5]],
    [1, ["invalid"]],
    [2, ["pension"]],
    [3, [8]],
    [4, ["riverside", "sell"]],
    [4, ["uptown", "dividend"]],
  ] as const)
    expect(applyCommand(other, { ...sent[i], args: [...args] })).toBe(false);
  expect(valid(save())).toBe(true);
  for (const patch of [
    { publicJobs: 7 },
    { publicJobs: -1 },
    { publicJobs: 1.5 },
    { activeCharter: "invalid" },
    { charterTerm: 0 },
    { charterTerm: 3 },
    { charterTerm: 1.5 },
    { activeCharter: null },
  ]) {
    const file = save();
    Object.assign(file.district.council, patch);
    expect(valid(file)).toBe(false);
  }
  for (const patch of [
    { benefits: ["pension"] },
    { benefits: ["healthPlan", "healthPlan"] },
    { benefits: null },
    { profitShare: 7 },
    { name: "" },
  ]) {
    const file = save();
    Object.assign(file.district.company, patch);
    expect(valid(file)).toBe(false);
  }
  const current = d.state().finance.directives;
  for (const directives of [
    null,
    {},
    { ...current, heights: "sell" },
    { ...current, foundry: "supply" },
    { ...current, extra: "growth" },
  ]) {
    const file = save();
    Object.assign(file.district.finance, { directives });
    expect(valid(file)).toBe(false);
  }
  check();
});
