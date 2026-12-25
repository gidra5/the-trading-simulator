import { createRoot } from "solid-js";
import { afterEach, expect, test } from "vitest";
import { accounts, validCirculation } from "../src/economy/circulation";
import { cycleMs } from "../src/economy/district";
import { projectGoal, validHousehold } from "../src/economy/household";
import { Resource } from "../src/economy/inventory";
import { Need } from "../src/economy/needs";
import { validNeighbors } from "../src/economy/neighbors";
import { applyCommand } from "../src/partners/commands";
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
  const { actor, district: d, economy } = game;
  const { inventory: inv, progression } = actor;
  const c = inv.circulation;
  const shape = game.snapshot();
  game.settings.setSeed(3);
  d.found("builder", "Rosa");
  progression.addMetric(ProgressionMetric.Handwork, 30);
  progression.advanceFrontier(ProgressionNode.Entrepreneur);
  const command = (group: string, method: string, ...args: unknown[]) => applyCommand(game, { group, method, args });
  const save = (): SaveFile => ({ ...structuredClone(game.snapshot()), format: saveFormat });
  const valid = (file: SaveFile) => validSave(file, shape);
  const neighbors = () => d.state().neighbors;
  const firm = () => neighbors().firms.riverside;
  const check = () => {
    const args = [c.state(), d.state(), inv.resources().Money, actor.account.portfolio().Money] as const;
    const { issued, held } = accounts(...args);
    expect(held).toBe(issued);
    expect(validCirculation(...args)).toBe(true);
    expect(validNeighbors(neighbors())).toBe(true);
  };
  const advance = (cycle: number) => {
    while (d.state().cycle < cycle) {
      const time = (d.state().cycle + 1) * cycleMs;
      game.time.restore({ time });
      d.advance(time);
      check();
    }
  };
  const home = economy.office.household;
  const shifts = (n: number) => {
    for (let i = 0; i < n; i++) economy.office.shift("papers");
  };
  return { game, d, actor, home, shifts, inv, c, command, save, valid, check, advance, neighbors, firm };
}

test("townhouse requires all four payments, fills a 32-water tank and rewards only equipped shifts", () => {
  const { actor, d, inv, c, home, command, shifts, check, save, valid } = setup();
  inv.removeResource(Resource.Money, inv.resources().Money - 59);
  inv.addResource(Resource.Commodities, 16);
  inv.addResource(Resource.Tools, 4);
  inv.addResource(Resource.Engines, 1);
  expect(home.canMove("townhouse")).toBe(false);
  inv.addResource(Resource.Money, 1);
  for (const good of [Resource.Commodities, Resource.Tools, Resource.Engines]) {
    inv.removeResource(good, 1);
    expect(command("household", "move", "townhouse")).toBe(false);
    inv.addResource(good, 1);
  }
  const bank = c.balance("bank");
  expect(command("household", "move", "townhouse")).toBe(true);
  expect(inv.resources()).toMatchObject({ Commodities: 0, Tools: 0, Engines: 0, Money: 0 });
  expect(c.balance("bank")).toBe(bank + 60);
  expect(home.read()).toMatchObject({ house: "townhouse", water: 32 });
  expect(validHousehold(home.read())).toBe(true);
  expect(valid(save())).toBe(true);
  const broken = save();
  broken.district.work.household.water++;
  expect(validHousehold(broken.district.work.household)).toBe(false);
  expect(valid(broken)).toBe(false);
  for (const need of Object.values(Need)) actor.needs.consumeNeed(need, 20);
  shifts(1);
  expect(actor.needs.needs()).toEqual({ Stress: 81, Food: 80, Sleep: 81, Health: 81 });
  expect(d.academy().points).toBe(1);
  home.enable(false);
  shifts(1);
  expect(home.read()).toMatchObject({ shifts: 1, water: 31 });
  expect(d.academy().points).toBe(1);
  check();
});

function improved(id: "study" | "solar" | "workbench") {
  const city = setup();
  const { home, shifts, command, valid, save } = city;
  home.move("flat");
  shifts(16);
  home.tailor("coat");
  home.refill(false);
  shifts(projectGoal - 17);
  expect(command("household", "improve", id)).toBe(false);
  shifts(1);
  home.refill(false);
  expect(command("household", "improve", id)).toBe(true);
  expect(command("household", "improve", "well")).toBe(false);
  expect(valid(save())).toBe(true);
  return city;
}

test("the library grants extra study only on each fourth supplied shift", () => {
  const { d, shifts } = improved("study");
  const points = d.academy().points;
  shifts(3);
  expect(d.academy().points).toBe(points);
  shifts(1);
  expect(d.academy().points).toBe(points + 3);
});

test("sunroom recovery stacks with the apartment", () => {
  const { actor, shifts } = improved("solar");
  for (const need of Object.values(Need)) actor.needs.consumeNeed(need, 20);
  shifts(1);
  expect(actor.needs.needs()).toEqual({ Stress: 82, Food: 81, Sleep: 81, Health: 80 });
});

test("workbench adds a single unit with matching command, plot, storage and transfer accounting", () => {
  const { game, inv, home, d, c, command, valid, save } = improved("workbench");
  const balances = () => accounts(c.state(), d.state(), inv.resources().Money, game.actor.account.portfolio().Money);
  const initial = balances();
  const start = structuredClone(game.snapshot());
  home.enable(false);
  game.economy.makeResource(Resource.Medicine);
  const plain = inv.resources().Medicine;
  game.restore(start);
  expect(command("economy", "makeResource", Resource.Medicine)).toBe(true);
  expect(inv.resources().Medicine).toBeCloseTo(plain + 1);
  expect(inv.resources().Food).toBe(start.actor.inventory.resources.Food - 2);
  expect(c.state().history[0]).toMatchObject({
    from: "workbench",
    to: "wallet",
    item: "Medicine",
    amount: inv.resources().Medicine,
  });
  game.restore(start);
  game.economy.makeResource(Resource.Medicine);
  expect(inv.resources().Medicine).toBeCloseTo(plain + 1);
  c.update({ plots: { ...c.state().plots, Food: 0.75 } });
  const before = inv.resources().Food;
  game.economy.makeResource(Resource.Food);
  expect(inv.resources().Food).toBe(before + 0.75);
  expect(c.state().plots.Food).toBe(0);
  expect(c.state().history[0]).toMatchObject({ from: "land", to: "wallet", item: "Food", amount: 0.75 });
  expect(command("economy", "makeResource", Resource.Food)).toBe(false);
  inv.addResource(Resource.Commodities, d.capacity() - 0.25);
  const wood = c.state().plots.Commodities;
  game.economy.makeResource(Resource.Commodities);
  expect(inv.resources().Commodities).toBe(d.capacity());
  expect(c.state().plots.Commodities).toBe(wood - 0.25);
  expect(balances()).toEqual(initial);
  expect(valid(save())).toBe(true);
});

function season() {
  const city = setup();
  city.d.restore({ ...city.d.state(), deliveries: 5 });
  city.advance(17);
  expect(city.neighbors().tender).toBeNull();
  return city;
}

test("the seeded tender accepts whole units in stages, pays once and launches a festival", () => {
  const { d, c, inv, firm, neighbors, advance, command, save, valid, check } = season();
  const state = structuredClone(d.state());
  Object.assign(state.neighbors.firms.riverside, { gifts: 3, trust: 3 });
  d.restore(state);
  advance(18);
  expect(neighbors().tender).toEqual({
    borough: "riverside",
    good: "Food",
    target: 9,
    delivered: 0,
    closes: 34,
    reward: 37,
    bonus: 9,
  });
  expect(command("district", "deliverTender")).toBe(false);
  const { raw, cash } = firm();
  const wallet = inv.resources().Money;
  inv.addResource(Resource.Food, 3.75);
  expect(command("district", "deliverTender")).toBe(true);
  expect(c.state().history[0]).toMatchObject({ from: "wallet", to: "neighbors", item: "Food", amount: 3 });
  expect(neighbors().tender?.delivered).toBe(3);
  expect(inv.resources().Food).toBe(0.75);
  expect(firm()).toMatchObject({ raw: raw + 3, cash, tenders: 0 });
  expect(valid(save())).toBe(true);
  check();
  inv.addResource(Resource.Food, 10);
  expect(command("district", "deliverTender")).toBe(true);
  expect(command("district", "deliverTender")).toBe(false);
  expect(inv.resources()).toMatchObject({ Food: 4.75, Money: wallet + 46 });
  expect(firm()).toMatchObject({ raw: raw + 9, cash: cash - 46, tenders: 1, trust: 4, festival: 24 });
  expect(neighbors().last).toEqual({ borough: "riverside", decision: "tender", amount: 46 });
  expect(neighbors().tender).toBeNull();
  expect(valid(save())).toBe(true);
  check();
});

test.each([
  [28, 0, 46],
  [29, 5, 37],
  [33, 6, 46],
])("cycle %i with %i shares pays %i", (cycle, shares, payout) => {
  const { d, inv, advance, neighbors, check } = season();
  advance(cycle);
  const state = structuredClone(d.state());
  state.finance.holdings.riverside = shares;
  state.finance.shareCost.riverside = shares * 100;
  d.restore(state);
  inv.addResource(Resource.Food, 9);
  d.deliverTender();
  expect(neighbors().last?.amount).toBe(payout);
  check();
});

test("a tender expires without a payout and rotates to the next active borough", () => {
  const { d, inv, advance, neighbors, firm } = season();
  advance(33);
  inv.addResource(Resource.Food, 3);
  d.deliverTender();
  expect(neighbors().tender?.delivered).toBe(3);
  advance(34);
  expect(neighbors().tender).toBeNull();
  expect(firm().tenders).toBe(0);
  advance(36);
  expect(neighbors().tender?.borough).toBe("foundry");
});

test("a firm cannot open a tender on its first active cycle", () => {
  const { d, advance, neighbors, firm } = season();
  const state = structuredClone(d.state());
  state.neighbors.firms.riverside.active = false;
  d.restore(state);
  advance(18);
  expect(firm().active).toBe(true);
  expect(neighbors().tender).toBeNull();
});

test("tenders require five deliveries and available cash beyond the outstanding bid", () => {
  for (const [deliveries, cash, opens] of [
    [4, 300, false],
    [5, 55, false],
    [5, 56, true],
  ] as const) {
    const { d, c, advance, neighbors } = season();
    const state = structuredClone(d.state());
    const firm = state.neighbors.firms.riverside;
    state.deliveries = deliveries;
    c.external("industry", "neighbors", firm.cash - cash);
    Object.assign(firm, { cash, raw: 0, stock: 0, made: firm.sold });
    state.neighbors.offer = { borough: "riverside", units: 1, requested: 1, bid: 10, closes: 35 };
    d.restore(state);
    advance(18);
    expect(!!neighbors().tender).toBe(opens);
    expect(neighbors().offer?.bid).toBe(10);
  }
});

test("invoices, wholesale purchases, patent royalties and logistics cannot spend the reserved prize", () => {
  const { d, c, inv, advance, neighbors, firm, check } = season();
  advance(18);
  const state = structuredClone(d.state());
  const block = state.neighbors.firms.riverside;
  c.external("industry", "neighbors", block.cash - 46 - 1);
  Object.assign(block, { cash: 46, raw: 0, stock: 0, made: block.sold, licensed: true, trust: 1 });
  state.academy.licenses.riverside = "library";
  state.academy.tech = ["apprentices", "library"];
  state.academy.books = ["library"];
  state.neighbors.invoice = {
    borough: "riverside",
    phase: "hearing",
    wait: 0,
    units: 1,
    face: 20,
    held: 1,
    risk: 10,
    standing: { riverside: 0, foundry: 0, heights: 0, uptown: 0 },
  };
  state.neighbors.offer = null;
  state.neighbors.visits = 1;
  d.restore(state);
  d.build(274, "farm");
  const site = d.state().network.sites.find((s) => s.firm === "riverside")!;
  expect(d.logistics.connect(274, site.i)).toBe(true);
  advance(29);
  expect(neighbors().offer).toMatchObject({ borough: "riverside", bid: 0 });
  expect(neighbors().invoice?.held).toBe(1);
  expect(firm().cash).toBe(46);
  expect(d.state().ledger.some((e) => e.kind === "patent")).toBe(false);
  inv.addResource(Resource.Food, 9);
  d.deliverTender();
  expect(firm().cash).toBe(9);
  check();
});

test("invalid tenders, unfunded joint promises and false trust fail both neighbor and save validation", () => {
  const { advance, save, valid } = season();
  advance(18);
  const file = save();
  const n = file.district.neighbors;
  const tender = n.tender!;
  expect(valid(file)).toBe(true);
  const reject = () => {
    expect(validNeighbors(n)).toBe(false);
    expect(valid(file)).toBe(false);
  };
  for (const bad of [
    { borough: "invalid" },
    { good: "Tools" },
    { target: 0 },
    { delivered: -1 },
    { delivered: 1.5 },
    { delivered: 9 },
    { reward: 0 },
    { bonus: 0 },
    { closes: -1 },
    { closes: 3.5 },
    { reward: 3000 },
    { extra: 1 },
  ]) {
    Object.assign(n, { tender: { ...tender, ...bad } });
    reject();
  }
  n.tender = tender;
  const firm = n.firms.riverside;
  firm.active = false;
  reject();
  firm.active = true;
  firm.tenders++;
  reject();
  firm.tenders = 0;
  n.offer = { borough: "riverside", closes: 35, units: 1, requested: 1, bid: firm.cash - 45 };
  reject();
});
