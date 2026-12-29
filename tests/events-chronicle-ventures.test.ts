import { trainSeat } from "./trainSeat";
import { createRoot } from "solid-js";
import { afterEach, expect, test } from "vitest";
import { accounts, validCirculation, type Sector } from "../src/economy/circulation";
import { cycleMs } from "../src/economy/district";
import { civicKinds } from "../src/economy/events";
import { Resource } from "../src/economy/inventory";
import { applyCommand } from "../src/partners/commands";
import { neighborhood, type WorldAction } from "../src/partners/common";
import { targets, ventureKinds, type DealAction } from "../src/partners/contracts";
import { seats, type Seat } from "../src/partners/seats";
import { joinWorld, openWorld, removeFounder, simulateWorld, viewWorld } from "../src/partners/world";
import { ProgressionNode } from "../src/progression/data";
import { createGame } from "../src/routes/game/createGame";
import { saveFormat, validSave, type SaveFile } from "../src/routes/game/saveFormat";

const roots: VoidFunction[] = [];
afterEach(() => roots.splice(0).forEach((dispose) => dispose()));
const fresh = () =>
  createRoot((dispose) => {
    roots.push(dispose);
    return createGame();
  });
const { Food, Medicine, Tools, Money } = Resource;
const seeds = { fluOutbreak: 11, railStrike: 5, expoBid: 3, harvestSurplus: 1, creditCrunch: 7, energyBoom: 6 };
function setup(seed: number) {
  const game = fresh();
  const shape = game.snapshot();
  const {
    district: d,
    actor: { inventory: inv },
  } = game;
  const c = inv.circulation;
  game.settings.setSeed(seed);
  d.found("builder", "Rae");
  const step = (n: number) => {
    game.time.advance(cycleMs * n);
    d.advance(game.time.time());
  };
  const save = (): SaveFile => ({ ...structuredClone(game.snapshot()), format: saveFormat });
  const check = () => {
    const args = [c.state(), d.state(), inv.resources().Money, game.actor.account.portfolio().Money] as const;
    expect(validCirculation(...args)).toBe(true);
    const { held, issued } = accounts(...args);
    expect(Math.round(held * 100)).toBe(issued * 100);
    expect(validSave(save(), shape)).toBe(true);
  };
  return { game, d, c, inv, step, save, shape, check };
}
function ready(kind: keyof typeof seeds) {
  const city = setup(seeds[kind]);
  const { d, step } = city;
  d.restore({ ...d.state(), deliveries: 2 });
  step(23);
  expect(d.state().civicEvent.active).toBeNull();
  step(1);
  expect(d.state().civicEvent.active).toBe(kind);
  return city;
}

const costs: Record<keyof typeof seeds, [Sector, number]> = {
  fluOutbreak: ["employers", 30],
  railStrike: ["households", 25],
  expoBid: ["employers", 40],
  harvestSurplus: ["wholesale", 20],
  creditCrunch: ["bank", 35],
  energyBoom: ["industry", 28],
};
for (const kind of civicKinds)
  test.each(["a", "b"] as const)(kind + " · %s", (choice) => {
    const { game, d, c, inv, step, check } = ready(kind);
    d.build(274, "farm");
    d.build(275, "turbine");
    d.build(277, "mill");
    const a = choice === "a";
    const before = d.state(),
      residents = c.state().residents;
    const price = () => d.quoteTrade(Medicine, 1, "sale").price;
    const ask = () => d.quoteTrade(Medicine, 1, "purchase").price;
    const cash = inv.resources().Money,
      supply = c.available(Food),
      stock = inv.resources().Food;
    const powered = d.production(274)!.amount,
      idle = d.production(277)!.amount;
    const freight = d.freightRate(),
      sell = price(),
      buy = ask(),
      payday = c.state().payday;
    const [sector, fee] = a ? costs[kind] : (["households", kind === "harvestSurplus" ? 15 : 0] as const);
    const balance = c.balance(sector);
    const command = (value: string) => applyCommand(game, { group: "district", method: "answerEvent", args: [value] });
    check();
    expect(command("invalid")).toBe(false);
    expect(command(choice)).toBe(true);
    expect(command(choice)).toBe(false);
    const s = d.state();
    expect(s.civicEvent.active).toBeNull();
    expect(s.civicEvent.history).toEqual([{ cycle: 24, kind, choice }]);
    expect(s.chronicle.milestones[0]).toMatchObject({ kind: "event", event: kind, choice, cycle: 24 });
    expect(c.balance(sector)).toBe(balance + fee);
    expect(inv.resources().Money).toBe(cash - fee);
    const trust = (id: keyof typeof s.council.legitimacy) => s.council.legitimacy[id] - before.council.legitimacy[id];
    const delta = kind === "fluOutbreak" ? (a ? 6 : -4) : kind === "harvestSurplus" && !a ? 8 : 0;
    expect(c.state().residents.map((h) => h.prosperity)).toEqual(residents.map((h) => h.prosperity + delta));
    switch (kind) {
      case "fluOutbreak":
        expect(trust("labor")).toBe(a ? 4 : -2);
        expect(trust("mainStreet")).toBe(a ? 4 : 0);
        expect(price()).toBeCloseTo(sell * (a ? 1.2 : 1.3), 1);
        expect(ask()).toBeCloseTo(buy * (a ? 1.2 : 1), 1);
        break;
      case "railStrike":
        expect(c.state().payday).toBe(payday + (a ? 25 : 0));
        expect(trust(a ? "labor" : "industry")).toBe(a ? 3 : 2);
        expect(d.freightRate()).toBeCloseTo(freight * (a ? 1.15 : 0.9));
        break;
      case "expoBid":
        expect(s.sentiment - before.sentiment).toBeCloseTo(a ? 0.35 : 0);
        expect(s.academy.points - before.academy.points).toBe(a ? 15 : 0);
        expect([trust("industry"), trust("mainStreet")]).toEqual(a ? [4, 4] : [0, 0]);
        expect(price()).toBeCloseTo(sell * (a ? 1.12 : 1), 1);
        expect(ask()).toBe(buy);
        break;
      case "harvestSurplus":
        expect([trust("labor"), trust("mainStreet")]).toEqual(a ? [0, 0] : [3, 3]);
        expect(c.available(Food)).toBe(supply - (a ? 10 : 0));
        expect(inv.resources().Food).toBe(stock + (a ? 10 : 0));
        break;
      case "creditCrunch":
        expect(s.sentiment - before.sentiment).toBeCloseTo(a ? 0.25 : -0.18);
        expect([trust("industry"), trust("mainStreet")]).toEqual(a ? [4, 4] : [-1, 0]);
        for (const area of s.metro.open) {
          const firm = before.neighbors.firms[area];
          expect(s.neighbors.firms[area].trust).toBe(Math.min(4, firm.trust + Number(a && firm.active)));
        }
        break;
      case "energyBoom":
        expect(s.sentiment - before.sentiment).toBeCloseTo(a ? 0 : 0.15);
        expect(d.production(274)!.amount).toBe(powered + Number(a));
        expect(d.production(277)!.amount).toBe(idle);
    }
    check();
    const turns =
      kind === "railStrike" && !a
        ? 8
        : kind === "fluOutbreak" || kind === "railStrike" || (a && (kind === "expoBid" || kind === "energyBoom"))
          ? 12
          : 0;
    if (turns) {
      step(turns - 1);
      expect(d.state().civicEvent.effect).toEqual({ kind, choice, until: 24 + turns });
      step(1);
    }
    expect(d.state().civicEvent.effect).toBeNull();
    check();
    step(23 - turns);
    expect(d.state().civicEvent.active).toBeNull();
    step(1);
    expect(d.state().civicEvent.active).toBeTruthy();
    check();
  });
test.each([
  ["fluOutbreak", Medicine, 4],
  ["energyBoom", Tools, 2],
] as const)("goods take priority over cash for %s", (kind, good, amount) => {
  const { d, c, inv, check } = ready(kind);
  c.move(good, -amount, "wallet");
  inv.addResource(good, amount);
  const cash = inv.resources().Money;
  d.answerEvent("a");
  expect(inv.resources()[good]).toBe(0);
  expect(inv.resources().Money).toBe(cash);
  expect(c.state().history[0]).toMatchObject({ from: "wallet", item: good, amount });
  check();
});
test("harvest requires space, actual wholesale stock and payment before moving anything", () => {
  const { d, c, inv, check } = ready("harvestSurplus");
  c.move(Food, 9 - c.available(Food), "table");
  const cash = inv.resources().Money;
  d.answerEvent("a");
  expect(c.available(Food)).toBe(9);
  c.move(Food, 1, "land");
  inv.addResource(Food, d.capacity() - 9);
  d.answerEvent("a");
  expect(inv.resources().Money).toBe(cash);
  inv.removeResource(Food, 1);
  inv.removeResource(Money, cash - 14);
  d.answerEvent("a");
  d.answerEvent("b");
  expect(d.state().civicEvent.active).toBe("harvestSurplus");
  expect(c.available(Food)).toBe(10);
  check();
});
test("an unanswered event stays open, and corrupt event saves are refused", () => {
  const { d, step, save, shape, check } = ready("railStrike");
  step(42);
  expect(d.state().civicEvent.active).toBe("railStrike");
  const file = save();
  file.district.civicEvent.active = "energyBoom";
  expect(validSave(file, shape)).toBe(false);
  d.answerEvent("b");
  check();
  const changed = save();
  changed.district.civicEvent.effect!.until++;
  expect(validSave(changed, shape)).toBe(false);
  const bad = save();
  bad.district.civicEvent.history[0].cycle++;
  expect(validSave(bad, shape)).toBe(false);
});
test("samples use four-cycle intervals, bounded history, and persist across succession", () => {
  const { game, d, step, save, shape, check } = setup(17);
  step(28);
  expect(d.state().civicEvent.active).toBeNull();
  d.restore({ ...d.state(), deliveries: 2 });
  step(1);
  for (let n = 0; n < 26; n++) {
    d.answerEvent("b");
    if (n !== 25) step(24);
  }
  const { samples, milestones } = d.state().chronicle;
  expect(samples.map((s) => s.cycle)).toEqual(Array.from({ length: 48 }, (_, i) => 440 + 4 * i));
  expect(milestones).toHaveLength(24);
  expect(d.state().civicEvent.history).toHaveLength(12);
  check();
  const bad = save();
  bad.district.chronicle.samples[0].prosperity = 101;
  expect(validSave(bad, shape)).toBe(false);
  const extra = save();
  extra.district.chronicle.samples.push(samples[0]);
  expect(validSave(extra, shape)).toBe(false);
  const takeover = d.succession("Kai", null);
  game.resetProgress();
  takeover();
  step(4);
  expect(d.state().chronicle.samples.at(-2)).toEqual(samples.at(-1));
  expect(d.state().chronicle.samples.at(-1)).toMatchObject({ cycle: 4, generation: 2 });
  expect(d.state().chronicle.milestones[0]).toEqual({ kind: "generation", generation: 2, cycle: 0, name: "Kai" });
  check();
  const corrupt = save();
  Object.assign(corrupt.district.chronicle.milestones[0], { kind: "other" });
  expect(validSave(corrupt, shape)).toBe(false);
});
test("elections, landmark construction and gold medals create dated headlines", () => {
  const { d, inv, step, check } = setup(17);
  d.council.stand("labor");
  d.council.move("wages", 1);
  step(3);
  d.council.move("services", 1);
  step(3);
  d.council.move("forum", 0);
  step(3);
  d.council.election();
  d.restore({ ...d.state(), deliveries: 3 });
  inv.addResource(Resource.Commodities, 20);
  inv.addResource(Food, 12);
  d.invest();
  d.restore({ ...d.state(), league: { ...d.state().league, deadline: 30, ...d.fairTargets() } });
  step(1);
  expect(d.state().chronicle.milestones).toMatchObject([
    { kind: "gold", round: 1, cycle: 10 },
    { kind: "landmark", area: "riverside", stage: 1, cycle: 9 },
    { kind: "election", votes: d.state().council.votes, cycle: 9 },
  ]);
  check();
});
function room() {
  const world = openWorld(null, "June", 5)!;
  for (const s of seats.slice(1)) expect(joinWorld(world, s, s)).toBe(true);
  const view = (s: Seat) => viewWorld(world, s);
  const wallet = (s: Seat) => view(s).player.actor.inventory.resources.Money;
  for (const seat of seats) {
    const p = view(seat).player;
    trainSeat(p, ProgressionNode.Crisis, ProgressionNode.Venture);
    p.actor.inventory.resources.Money = 250.37;
    p.actor.inventory.circulation.balances = { ...p.actor.inventory.circulation.balances, bank: 1500000 - 4 * 250.37 };
  }
  const check = () => {
    for (const seat of seats) {
      const { player, otherMoney } = view(seat);
      const { inventory, account } = player.actor;
      expect(
        validCirculation(inventory.circulation, player.district, wallet(seat) + otherMoney, account.portfolio.Money),
      ).toBe(true);
    }
  };
  const act = (seat: Seat, action: DealAction) => {
    const ok = simulateWorld(world, 0, seat, { kind: "deal", action }, [...seats]);
    check();
    return ok;
  };
  check();
  return { world, view, wallet, act, check };
}
test("a founder with no deliveries can save an open and resolved shared event", () => {
  const world = openWorld(null, "June", 5)!;
  expect(joinWorld(world, "blue", "Kai")).toBe(true);
  const shape = fresh().snapshot();
  const peerSave = () => {
    const { player } = viewWorld(world, "blue");
    expect(player.district.deliveries).toBe(0);
    expect(validSave({ ...player, format: saveFormat }, shape)).toBe(true);
    return player.district.civicEvent;
  };
  trainSeat(viewWorld(world, "red").player, ProgressionNode.Crisis);
  viewWorld(world, "red").player.district.deliveries = 2;
  for (let n = 0; n < 24; n++) simulateWorld(world, cycleMs, "red", null, ["red", "blue"]);
  expect(peerSave().active).toBe("railStrike");
  const action: WorldAction = {
    kind: "commands",
    commands: [{ group: "district", method: "answerEvent", args: ["b"] }],
  };
  expect(simulateWorld(world, 0, "red", action, ["red", "blue"])).toBe(true);
  expect(peerSave().effect).toEqual({ kind: "railStrike", choice: "b", until: 32 });
});
test("a guest can resolve a shared event once and every founder sees the result", () => {
  const { world, view, wallet, check } = room();
  view("red").player.district.deliveries = 2;
  for (let n = 0; n < 24; n++) simulateWorld(world, cycleMs, "red", null, [...seats]);
  for (const s of seats) expect(view(s).player.district.civicEvent.active).toBe("railStrike");
  const action: WorldAction = {
    kind: "commands",
    commands: [{ group: "district", method: "answerEvent", args: ["a"] }],
  };
  const cash = wallet("blue");
  expect(simulateWorld(world, 0, "blue", action, [...seats])).toBe(true);
  expect(wallet("blue")).toBe(cash - 25);
  expect(simulateWorld(world, 0, "red", action, [...seats])).toBe(false);
  for (const s of seats) {
    expect(view(s).player.district.civicEvent.effect?.until).toBe(36);
    expect(view(s).player.district.chronicle.milestones[0].kind).toBe("event");
  }
  check();
});
test.each(ventureKinds)(
  "funding %s caps the final pledge, grants only contributors a temporary bonus and settles once",
  (project) => {
    const { world, act, wallet, view, check } = room();
    expect(act("red", { kind: "venture", project, pledge: 60 })).toBe(true);
    expect(act("blue", { kind: "venture", project, pledge: 40 })).toBe(false);
    while (!world.contracts.venture!.until) expect(act("blue", { kind: "pledge", amount: 60 })).toBe(true);
    expect(world.contracts.history[0]).toMatchObject({ side: "venture", project, paid: targets[project] * 100 });
    expect(wallet("blue")).toBeCloseTo(250.37 - (targets[project] - 60));
    expect(act("red", { kind: "cancelVenture" })).toBe(false);
    expect(act("gold", { kind: "pledge", amount: 20 })).toBe(false);
    for (const s of seats) {
      const { player, peers, contracts } = view(s);
      const joined = s === "red" || s === "blue";
      const g = fresh(),
        d = g.district;
      g.restore(structuredClone(player));
      d.found("builder", s);
      d.build(274, "farm");
      d.build(275, "turbine");
      const base = d.production(274)!.amount;
      const sale = () => d.quoteTrade(Medicine, 1, "sale").price;
      const price = sale();
      d.share(neighborhood(s, peers, player, contracts));
      expect(d.production(274)!.amount).toBe(base + Number(joined && project === "powerLine"));
      expect(d.freightRate()).toBeCloseTo(joined && project === "canal" ? 1.1 : 1);
      expect(sale()).toBeCloseTo(price * (joined && project === "exchangeHall" ? 1.08 : 1), 1);
      expect(d.academy().points).toBe(joined && project === "exchangeHall" ? 15 : 0);
    }
    for (let n = 0; n < 24; n++) {
      simulateWorld(world, cycleMs, "red", null, [...seats]);
      check();
    }
    expect(world.contracts.venture).toBeNull();
  },
);
test("a proposer refunds every contributor, including repeat pledges, before seat reuse", () => {
  const { world, act, wallet, view } = room();
  const before = seats.map(wallet);
  const balance = () => view("red").player.actor.inventory.circulation.balances.industry;
  const initial = balance();
  expect(act("red", { kind: "venture", project: "exchangeHall", pledge: 40 })).toBe(true);
  expect(act("blue", { kind: "pledge", amount: 20 })).toBe(true);
  expect(act("blue", { kind: "pledge", amount: 60 })).toBe(true);
  expect(act("green", { kind: "pledge", amount: 60 })).toBe(true);
  expect(balance()).toBe(initial + 180);
  expect(act("green", { kind: "cancelVenture" })).toBe(false);
  expect(act("red", { kind: "cancelVenture" })).toBe(true);
  expect(seats.map(wallet)).toEqual(before);
  expect(balance()).toBe(initial);
  expect(act("blue", { kind: "venture", project: "canal", pledge: 20 })).toBe(true);
  expect(act("red", { kind: "pledge", amount: 40 })).toBe(true);
  removeFounder(world, "blue");
  expect(world.contracts.venture).toBeNull();
  expect(wallet("red")).toBe(before[0]);
});
test("an empty industry account transfers the venture without giving a replacement founder a stake", () => {
  const { world, act, view } = room();
  expect(act("blue", { kind: "venture", project: "canal", pledge: 40 })).toBe(true);
  expect(act("red", { kind: "pledge", amount: 20 })).toBe(true);
  const { balances } = view("red").player.actor.inventory.circulation;
  balances.bank += balances.industry;
  balances.industry = 0;
  expect(act("blue", { kind: "cancelVenture" })).toBe(false);
  removeFounder(world, "blue");
  expect(world.contracts.venture).toMatchObject({ author: "red", funded: 60, until: null });
  expect(world.contracts.venture!.pledges).toEqual({ red: 20 });
  expect(joinWorld(world, "blue", "Kai")).toBe(true);
  expect(act("red", { kind: "cancelVenture" })).toBe(false);
  expect(act("red", { kind: "pledge", amount: 60 })).toBe(true);
  const { player, peers, contracts } = view("blue");
  expect(neighborhood("blue", peers, player, contracts).ventureBuff).toBeNull();
  expect(contracts.history[0]).toMatchObject({ author: "red", project: "canal", paid: 12000 });
});
test("dispatches reject controls, trim text and retain the twelve newest notes", () => {
  const { world, act } = room();
  for (const text of [" ", "bad\nline", "\tmessage", "\u007f", "a".repeat(121)])
    expect(act("red", { kind: "note", text })).toBe(false);
  for (let n = 0; n < 14; n++) expect(act("blue", { kind: "note", text: "   Dispatch " + n + "   " })).toBe(true);
  expect(world.contracts.notes).toHaveLength(12);
  expect(world.contracts.notes[0]).toEqual({ seat: "blue", cycle: 0, text: "Dispatch 13" });
  expect(world.contracts.notes.at(-1)?.text).toBe("Dispatch 2");
});
test("dragging across the schedule preserves intervening items and arrow movement", () => {
  const game = fresh();
  const { scheduler } = game.actor.progression;
  game.actor.progression.advanceFrontier(ProgressionNode.Handwork);
  const { Freight, Library, Duty } = ProgressionNode;
  [Freight, Library, Duty].forEach(scheduler.toggle);
  scheduler.reorder(0, 2);
  expect(scheduler.nodes()).toEqual([Library, Duty, Freight]);
  scheduler.reorder(2, 0);
  scheduler.move(Freight, 1);
  scheduler.reorder(-1, 2);
  scheduler.reorder(2, 3);
  expect(scheduler.nodes()).toEqual([Library, Freight, Duty]);
  expect(applyCommand(game, { group: "scheduler", method: "reorder", args: [1, 0] })).toBe(true);
  expect(scheduler.nodes()[0]).toBe(Freight);
});
