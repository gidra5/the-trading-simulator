import { createRoot } from "solid-js";
import { afterEach, expect, test } from "vitest";
import { crests, dynastyCrests } from "../src/economy/campaign";
import { validChronicle } from "../src/economy/chronicle";
import { accounts } from "../src/economy/circulation";
import { cycleMs, goods, type DistrictSnapshot } from "../src/economy/district";
import { Resource } from "../src/economy/inventory";
import { validNetwork } from "../src/economy/logistics";
import { offsetOf, ordinances, wonders, wonderStages, type Wonder } from "../src/economy/metropolis";
import { forecast } from "../src/economy/weather";
import { worldId } from "../src/economy/world";
import { applyCommand } from "../src/partners/commands";
import { joinWorld, openWorld, simulateWorld, viewWorld } from "../src/partners/world";
import { ProgressionNode } from "../src/progression/data";
import { createGame } from "../src/routes/game/createGame";
import { saveFormat, validSave, type SaveFile } from "../src/routes/game/saveFormat";

const { Money, Food, Medicine, Tools, Engines, Commodities } = Resource;
const { Entrepreneur, Science, Ordinances, Wonders, Renovations, Blueprints } = ProgressionNode;
const roots: VoidFunction[] = [];
afterEach(() => roots.splice(0).forEach((dispose) => dispose()));
const remote = offsetOf("foundry") + 274;
function city(mode: "builder" | "classic") {
  const game = createRoot((dispose) => {
    roots.push(dispose);
    return createGame();
  });
  const shape = game.snapshot();
  const {
    district: d,
    actor: { inventory: inv },
  } = game;
  game.settings.setSeed(17);
  d.found(mode, "Rae");
  if (mode === "classic") [Ordinances, Wonders, Renovations, Blueprints].forEach(game.economy.train);
  const stock = inv.resources;
  const change = (modify: (s: DistrictSnapshot) => void) => {
    const s = structuredClone(d.state());
    modify(s);
    d.restore(s);
  };
  const save = (): SaveFile => ({ ...structuredClone(game.snapshot()), format: saveFormat });
  const check = () => {
    const { held, issued } = accounts(
      inv.circulation.state(),
      d.state(),
      stock().Money,
      game.actor.account.portfolio().Money,
    );
    expect(held).toBe(issued);
    expect(validSave(save(), shape)).toBe(true);
  };
  const step = (cycles: number) => {
    game.time.advance(cycles * cycleMs);
    d.advance(game.time.time());
  };
  const command = (method: string, ...args: unknown[]) => applyCommand(game, { group: "district", method, args });
  const supply = (id: Wonder) => {
    const plan = wonderStages[id][d.state().metro.wonders[id]];
    for (const g of goods) if (plan.cargo[g]) inv.addResource(g, plan.cargo[g]!);
  };
  const fund = (id: Wonder) => {
    const current = d.state().metro.wonders[id];
    const plan = wonderStages[id][current];
    const before = stock();
    supply(id);
    expect(command("fundWonder", id)).toBe(true);
    expect(stock()).toEqual({ ...before, Money: before.Money - plan.cash });
    expect(d.state().metro.wonders[id]).toBe(current + 1);
    expect(d.state().ledger[0]).toMatchObject({ kind: "project", amount: -plan.cash });
    expect(d.state().chronicle.milestones[0]).toMatchObject({ kind: "wonder", wonder: id, stage: current + 1 });
    expect(validChronicle(d.state())).toBe(true);
    check();
  };
  return { game, d, inv, stock, save, shape, change, check, step, command, supply, fund };
}

test("only open boroughs can legislate after four deliveries, and switching costs exactly $120", () => {
  const { d, inv, stock, command, change, check } = city("classic");
  const enact = (...args: unknown[]) => command("setOrdinance", ...args);
  inv.addResource(Money, 480);
  change((s) => (s.deliveries = 3));
  expect(enact("riverside", "industry")).toBe(false);
  change((s) => s.deliveries++);
  expect(enact("foundry", "garden")).toBe(false);
  expect(enact("riverside", "unknown")).toBe(false);
  expect(enact("riverside")).toBe(false);
  for (const [i, policy] of ordinances.entries()) {
    expect(enact("riverside", policy)).toBe(true);
    expect(enact("riverside", policy)).toBe(false);
    expect(d.state().metro.ordinances.riverside).toBe(policy);
    expect(stock().Money).toBe(480 - 120 * (i + 1));
    expect(d.state().ledger[0]).toMatchObject({ kind: "project", amount: -120 });
    check();
  }
  expect(enact("riverside", "commerce")).toBe(false);
  expect(enact("riverside", null)).toBe(true);
  expect(stock().Money).toBe(0);
  check();
});

test("industry boosts all five workshops locally and garden reduces only heavy output, with a one-unit floor", () => {
  const { d, stock, check } = city("builder");
  const sites = [274, 275, 276, 277, 278];
  for (const [n, kind] of (["farm", "mill", "clinic", "forge", "works"] as const).entries()) d.build(sites[n], kind);
  d.build(remote, "farm");
  d.manage(277, "upgrade");
  const output = () => [...sites, remote].map((i) => d.production(i)!.amount);
  const base = output();
  d.setOrdinance("riverside", "industry");
  expect(output()).toEqual(base.map((n, i) => n + Number(i < 5)));
  d.setOrdinance("riverside", "garden");
  expect(output()).toEqual(base.map((n, i) => (i === 3 || i === 4 ? Math.max(1, n - 1) : n)));
  expect(stock().Money).toBe(100000);
  check();
});

test.each(["forge", "works"] as const)("an isolated level 1 %s in a garden borough still produces one unit", (kind) => {
  const { d, inv, stock, step, check } = city("builder");
  d.build(274, kind);
  d.setOrdinance("riverside", "garden");
  const run = d.production(274)!;
  expect(run.amount).toBe(1);
  for (const g of goods) if (run.cargo[g]) inv.addResource(g, run.cargo[g]!);
  step(6);
  expect(d.logistics.shop(274).batches).toBe(1);
  expect(stock()[run.output]).toBe(1);
  check();
});

test.each(["farm", "mill"] as const)("industry and garden reduce %s wear only on completed batches", (kind) => {
  const { d, step, check } = city("builder");
  d.build(274, kind);
  d.manage(274, "upgrade");
  d.setOrdinance("riverside", "industry");
  step(1);
  expect(d.state().plots[274].wear).toBe(1);
  d.setOrdinance("riverside", "garden");
  step(1);
  expect(d.state().plots[274].wear).toBe(2);
  d.manage(274, "pause");
  step(1);
  expect(d.state().plots[274].wear).toBe(2);
  check();
});

test.each([
  ["industry", 12, 16],
  ["commerce", 20, 16],
  ["garden", 28, 28],
] as const)("%s changes local rent or housing capacity", (policy, rent, capacity) => {
  const { d, inv, change, step, check } = city("builder");
  inv.addResource(Food, 40);
  d.build(274, "homes");
  change((s) => (s.metro.population.riverside = 24));
  d.setOrdinance("riverside", policy);
  const bonus = policy === "garden" ? 2 : 0;
  expect(d.zone(274).livability).toBe(bonus);
  expect(d.zone(275).livability).toBe(bonus);
  expect(d.zone(remote).livability).toBe(0);
  expect(d.zone(275).status).toBe(bonus ? "ideal" : "neutral");
  expect(d.housing("riverside")).toBe(capacity);
  step(4);
  expect(d.state().ledger.find((e) => e.kind === "rent")?.amount).toBe(rent);
  check();
});

test("commerce prices each blueprint lot and upgrade in its own borough and stacks citywide freight", () => {
  const { d, inv, stock, change, check } = city("classic");
  inv.addResource(Money, 3000);
  change((s) => (s.deliveries = 4));
  d.annex("foundry");
  d.setOrdinance("riverside", "commerce");
  expect(d.freightRate()).toBeCloseTo(1.08);
  d.sketch(274, "farm");
  d.sketch(remote, "farm");
  expect(d.pricePlan()).toBe(37 + 32);
  const before = stock().Money;
  d.construct();
  expect(stock().Money).toBe(before - 69);
  expect(d.upgradeCost(d.state().plots[274], 274)).toBe(74);
  d.manage(274, "upgrade");
  d.manage(remote, "upgrade");
  expect(stock().Money).toBe(before - 69 - 74 - 64);
  d.setOrdinance("foundry", "commerce");
  expect(d.freightRate()).toBeCloseTo(1.16);
  check();
});

test("campus pays for each active local institute, pharmacy and brokerage", () => {
  const { d, step, check } = city("builder");
  d.build(274, "college");
  d.build(275, "clinic");
  d.build(276, "office");
  d.build(remote, "college");
  d.setOrdinance("riverside", "campus");
  step(1);
  expect(d.academy().points).toBe(9);
  d.manage(274, "pause");
  d.manage(275, "pause");
  step(1);
  expect(d.academy().points).toBe(12);
  check();
});

test.each(wonders)("%s requires a completed landmark and full payment for each of two stages", (id) => {
  const { d, inv, command, change, check, stock, supply, fund } = city("classic");
  const { cash } = wonderStages[id][0];
  const attempt = () => command("fundWonder", id);
  inv.addResource(Money, cash);
  supply(id);
  expect(attempt()).toBe(false);
  change((s) => {
    s.metro.open.push("foundry");
    s.metro.levels.foundry = 3;
  });
  inv.removeResource(Money, 1);
  expect(attempt()).toBe(false);
  inv.addResource(Money, 10000);
  inv.removeResource(Tools, 1);
  expect(attempt()).toBe(false);
  expect(stock().Money).toBe(cash + 9999);
  expect(d.state().chronicle.milestones).toEqual([]);
  for (const g of goods) inv.removeResource(g, stock()[g]);
  fund(id);
  fund(id);
  expect(attempt()).toBe(false);
  expect(command("fundWonder", "other")).toBe(false);
  check();
});

test("the terminal shortens the actual rail leg and its estimate, increases rewards and doubles depot exports", () => {
  const { d, inv, fund, step, check } = city("builder");
  const mill = worldId(15, 11),
    forge = worldId(15 - 5208 * 96, 11 + 5208 * 96);
  d.build(mill, "mill");
  d.build(forge, "forge");
  expect(d.logistics.connect(mill, forge)).toBe(true);
  const transit = () => d.logistics.transit(mill, forge).cycles;
  const regular = transit();
  fund("transcontinental");
  expect(transit()).toBe(regular - 1);
  expect(d.freightRate()).toBeCloseTo(1.15);
  expect(d.exportRate()).toBe(4);
  step(2);
  const trip = d.state().network.trips.find((t) => t.kind === "rail")!;
  expect(trip.due - trip.start).toBe(regular - 3);
  expect(validNetwork(d.state())).toBe(true);
  fund("transcontinental");
  expect(d.freightRate()).toBeCloseTo(1.3);
  expect(transit()).toBe(regular - 1);
  d.build(274, "depot");
  inv.addResource(Food, 20);
  d.setRoute(Food, { reserve: 0, floor: 0 });
  step(1);
  expect(d.state().metro.exported).toBe(8);
  check();
});

test("reserve boosts storage, credit and wholesale sales without marking up purchases", () => {
  const { d, inv, stock, fund, check } = city("builder");
  d.build(274, "depot");
  const base = d.capacity();
  const quote = (side: "sale" | "purchase") => d.quoteTrade(Engines, 1, side).price;
  const sale = quote("sale"),
    purchase = quote("purchase");
  expect(d.council.creditRating()).toBe("AA");
  fund("reserve");
  expect(d.capacity()).toBe(base * 1.25);
  expect(d.council.creditRating()).toBe("AAA");
  expect(quote("sale")).toBe(sale);
  fund("reserve");
  expect(d.capacity()).toBe(base * 1.5);
  expect(d.council.creditRating()).toBe("AAA");
  expect(quote("sale")).toBeCloseTo(sale * 1.15, 2);
  expect(quote("purchase")).toBe(purchase);
  inv.addResource(Engines, 1);
  const before = stock().Money;
  d.trade(Engines, 1, "sale");
  expect(stock().Money - before).toBeCloseTo(sale * 1.15, 2);
  check();
});

test("the observatory prevents food spoilage in heat and upgrades only pharmacy and motor works output", () => {
  const { d, inv, game, stock, step, fund, check } = city("builder");
  d.build(274, "college");
  inv.addResource(Food, 112);
  inv.addResource(Medicine, 112);
  const heat = [50, 70, 80, 90].find((c) => forecast(game.settings.seed(), c, "builder").sky === "heat")!;
  step(heat - 1);
  expect(d.spoilage(Food)?.units).toBeGreaterThan(0);
  fund("observatory");
  const before = stock().Food,
    points = d.academy().points;
  expect(d.spoilage(Food)).toBeNull();
  expect(d.spoilage(Medicine)?.units).toBeGreaterThan(0);
  step(1);
  expect(stock().Food).toBe(before);
  expect(d.academy().points - points).toBe(3);
  d.build(275, "clinic");
  d.build(276, "works");
  d.build(277, "forge");
  const output = () => [275, 276, 277].map((i) => d.production(i)!.amount);
  const base = output();
  fund("observatory");
  step(1);
  expect(d.academy().points - points).toBe(7);
  expect(output()).toEqual([base[0] + 1, base[1] + 1, base[2]]);
  check();
});

test("strict saves reject omitted, unknown, closed or out-of-range policies, projects and Chronicle entries", () => {
  const { save, shape, d, change, inv, fund } = city("classic");
  inv.addResource(Money, 2000);
  change((s) => {
    s.deliveries = 12;
    s.stage = 3;
  });
  d.setOrdinance("riverside", "industry");
  fund("reserve");
  for (const patch of [{ riverside: "bogus" }, { foundry: "garden" }, { heights: undefined }, { extra: null }]) {
    const file = save();
    Object.assign(file.district.metro.ordinances, patch);
    expect(validSave(file, shape)).toBe(false);
  }
  for (const patch of [
    { reserve: 3 },
    { reserve: -1 },
    { observatory: 1.5 },
    { extra: 1 },
    { transcontinental: undefined },
  ]) {
    const file = save();
    Object.assign(file.district.metro.wonders, patch);
    expect(validSave(file, shape)).toBe(false);
  }
  for (const patch of [{ wonder: "vault" }, { stage: 0 }, { stage: 3 }, { area: "foundry" }]) {
    const file = save();
    Object.assign(file.district.chronicle.milestones[0], patch);
    expect(validChronicle(file.district)).toBe(false);
    expect(validSave(file, shape)).toBe(false);
  }
});

test("the room publishes ordinances, projects and headlines while only the acting founder pays", () => {
  const { save, change, inv, supply } = city("classic");
  change((s) => {
    s.deliveries = 12;
    s.stage = 3;
  });
  inv.addResource(Money, 2000);
  supply("transcontinental");
  const world = openWorld(save(), "Rae", 17)!;
  expect(joinWorld(world, "blue", "Lee")).toBe(true);
  const commands = [
    { group: "district", method: "setOrdinance", args: ["riverside", "campus"] },
    { group: "district", method: "fundWonder", args: ["transcontinental"] },
  ];
  expect(simulateWorld(world, 0, "red", { kind: "commands", commands }, ["red", "blue"])).toBe(true);
  for (const seat of ["red", "blue"] as const) {
    const { player, otherMoney } = viewWorld(world, seat);
    const {
      district,
      actor: { inventory },
    } = player;
    expect(district.metro.ordinances.riverside).toBe("campus");
    expect(district.metro.wonders.transcontinental).toBe(1);
    expect(district.chronicle.milestones[0]).toMatchObject({ kind: "wonder", wonder: "transcontinental", stage: 1 });
    expect(inventory.resources.Money).toBe(seat === "red" ? 680 : 0);
    expect(inventory.resources[Commodities]).toBe(0);
    const { held, issued } = accounts(inventory.circulation, district, inventory.resources.Money + otherMoney, 0);
    expect(held).toBe(issued);
  }
});

test("crests derive only from past founders, stack across generations and survive a save without new fields", () => {
  const { game, d, inv, change, check, stock, shape, fund } = city("classic");
  const succeed = (name: string) => {
    const handoff = d.succession(name, null);
    game.resetProgress();
    handoff();
    expect(Object.keys(d.state().campaign)).toEqual(Object.keys(shape.district.campaign));
    check();
  };
  change((s) => {
    s.deliveries = 20;
    s.stage = 3;
    s.league.round = 1;
    s.work.honors = [Entrepreneur];
  });
  expect(d.crests()).toEqual([]);
  succeed("Jo");
  expect(d.state().campaign.generation).toBe(2);
  expect(d.crests()).toEqual(["champion"]);
  expect(d.freightRate()).toBeCloseTo(1.1);
  change((s) => {
    s.deliveries = 20;
    s.stage = 3;
    s.work.honors = [Science];
  });
  expect(d.crests()).toEqual(["champion"]);
  succeed("Lee");
  expect(d.state().campaign.generation).toBe(3);
  expect(dynastyCrests(d.state().campaign.ancestors)).toEqual(crests);
  expect(d.crests()).toEqual(crests);
  expect(d.capacity()).toBe(68);
  game.economy.train(Entrepreneur);
  d.build(274, "farm");
  const before = stock().Money;
  d.build(275, "mill");
  expect(before - stock().Money).toBe(31);
  inv.addResource(Food, 6);
  d.dispatch(d.state().contracts[0]);
  expect(d.state().ledger[0]).toMatchObject({ kind: "order", amount: 61 });
  d.study(1);
  expect(d.academy().points).toBe(1.25);
  inv.addResource(Money, 2000);
  change((s) => (s.stage = 3));
  game.economy.train(Wonders);
  fund("observatory");
  d.study(1);
  expect(d.academy().points).toBe(3.125);
  check();
  const snapshot = structuredClone(game.snapshot());
  game.resetProgress();
  expect(d.crests()).toEqual([]);
  game.restore(snapshot);
  expect(d.crests()).toEqual(crests);
  check();
});
