import { createRoot } from "solid-js";
import { expect, onTestFinished, test } from "vitest";
import { cycleMs, goods, handRecipes, isRawGood } from "../src/economy/district";
import { futures } from "../src/economy/finance";
import { Resource } from "../src/economy/inventory";
import { applyCommand } from "../src/partners/commands";
import { ProgressionNode as N } from "../src/progression/data";
import { createGame } from "../src/routes/game/createGame";

function setup(skill: N) {
  const game = createRoot((dispose) => {
    onTestFinished(dispose);
    return createGame();
  });
  const {
    district,
    actor: { inventory, progression },
  } = game;
  game.settings.setSeed(17);
  district.found("classic", "Jo");
  progression.grant(skill);
  inventory.addResource(Resource.Money, 500);
  return { game, district, inventory, progression };
}

test("gathering only covers goods that need no ingredients", () => {
  for (const good of goods) expect(isRawGood(good), good).toBe(Object.keys(handRecipes[good]).length === 0);
});

test("stone paving requires both skills and spends one stone only on an empty lot", () => {
  const { game, inventory, district, progression } = setup(N.Roads);
  const pave = (i: number) => applyCommand(game, { group: "district", method: "paveStone", args: [i] });
  inventory.addResource(Resource.Stone, 2);
  expect(pave(274)).toBe(false);
  progression.grant(N.Quarrying);
  district.build(275, "farm");
  const cash = inventory.resources().Money;
  expect(pave(275)).toBe(false);
  expect(pave(274)).toBe(true);
  expect(pave(274)).toBe(false);
  expect(district.state().roads).toEqual([274]);
  expect(inventory.resources()).toMatchObject({ Stone: 1, Money: cash });
  district.pave(274);
  expect(inventory.resources().Stone).toBe(1);
  expect(pave(274)).toBe(true);
  expect(pave(276)).toBe(false);
  expect(progression.metrics().Builds).toBe(1);
});

test("an early quarry can have mineral demand before the other industries open", () => {
  const { district, game } = setup(N.Quarrying);
  game.settings.setSeed(2);
  expect(district.unlocked(Resource.Medicine)).toBe(false);
  expect(district.event()).toEqual({ name: "masonry", good: Resource.Stone });
  expect(district.unlocked(Resource.Iron)).toBe(false);
});

test("replacing the free starter shop keeps the waiver but earns no additional building credit", () => {
  const { game, district, progression, inventory } = setup(N.Entrepreneur);
  district.build(274, "farm");
  expect(progression.metrics().Builds).toBe(1);
  expect(progression.metrics().Construction).toBe(0);
  const earned = progression.snapshot();
  district.manage(274, "remove");
  expect(applyCommand(game, { group: "district", method: "build", args: [275, "mill"] })).toBe(true);
  expect(district.state().plots[275].paid).toBe(0);
  expect(inventory.resources().Money).toBe(500);
  expect(progression.snapshot()).toEqual(earned);
  district.build(274, "farm");
  expect(progression.metrics().Builds).toBe(2);
  expect(progression.metrics().Construction).toBe(district.state().plots[274].paid);
});

test("blueprint construction credits paid facilities and excludes roads and a reused waiver", () => {
  const { district, progression } = setup(N.Blueprints);
  district.build(278, "farm");
  district.manage(278, "remove");
  const before = progression.metrics().Builds;
  district.sketch(274, "farm");
  district.sketch(275, "road");
  district.sketch(276, "mill");
  district.sketch(277, "farm");
  district.construct();
  expect(district.state().roads).toContain(275);
  expect(district.state().plots[274].paid).toBe(0);
  expect(district.state().plots[276].paid).toBeGreaterThan(0);
  expect(progression.metrics().Builds).toBe(before + 2);
  expect(progression.metrics().Construction).toBe(district.state().plots[276].paid + district.state().plots[277].paid);
});

test("refundable futures margin earns banking credit only after taking market exposure", () => {
  const { game, district, inventory, progression } = setup(N.Futures);
  const { bank, state } = district;
  district.advance(cycleMs);
  const before = progression.snapshot();
  for (let i = 0; i < 3; i++) {
    bank.openFuture("riverside", "long");
    const { id } = state().finance.futures[0];
    expect(applyCommand(game, { group: "bank", method: "closeFuture", args: [id] })).toBe(true);
  }
  expect(inventory.resources().Money).toBe(500);
  expect(progression.snapshot()).toEqual(before);
  bank.openFuture("riverside", "long");
  const { id } = state().finance.futures[0];
  const shock = structuredClone(state());
  shock.neighbors.firms.riverside.cash += 100;
  district.restore(shock);
  bank.closeFuture(id);
  bank.closeFuture(id);
  expect(progression.metrics().Banking).toBe(before.metrics.Banking + 1);
  bank.openFuture("riverside", "long");
  bank.openFuture("riverside", "short");
  district.advance((futures.cycles + 1) * cycleMs);
  expect(state().finance.futures).toHaveLength(0);
  expect(progression.metrics().Banking).toBe(before.metrics.Banking + 3);
});

test("project supplies never count as commercial deals or shipments", () => {
  const { game, district, inventory, progression } = setup(N.Projects);
  district.register("Works");
  district.bidFor("metro");
  const before = progression.snapshot();
  applyCommand(game, { group: "district", method: "supply", args: [] });
  expect(progression.snapshot()).toEqual(before);
  inventory.addResource(Resource.Tools, 1);
  district.supply();
  expect(progression.snapshot()).toEqual(before);
  district.supply();
  expect(progression.snapshot()).toEqual(before);
});

test("passing on a neighbor request costs nothing and earns nothing", () => {
  const { district, inventory, progression } = setup(N.Neighbors);
  const offer = { borough: "riverside" as const, closes: 4, bid: 5, units: 2, requested: 1 };
  const open = () => district.restore({ ...district.state(), neighbors: { ...district.state().neighbors, offer } });
  open();
  const before = progression.snapshot();
  district.respond(offer, "pass");
  expect(district.state().neighbors.offer).toBeNull();
  expect(progression.snapshot()).toEqual(before);
  open();
  inventory.addResource(Resource.Food, 1);
  district.respond(offer, "give");
  expect(progression.snapshot()).toEqual(before);
});

test("the last street sale opens Wholesale without also inflating wholesale turnover", () => {
  const { district, progression, inventory } = setup(N.Handwork);
  progression.scheduler.scheduleLast(N.Entrepreneur);
  inventory.addResource(Resource.Food, 30);
  district.trade(Resource.Food, 2, "sale");
  district.trade(Resource.Food, 1, "purchase");
  expect(progression.metrics().FoodSales).toBe(0);
  for (let i = 0; i < 30; i++) district.trade(Resource.Food, 1, "sale");
  expect(progression.isComplete(N.Wholesale)).toBe(true);
  district.trade(Resource.Food, 1, "sale");
  expect(progression.metrics()).toMatchObject({ FoodSales: 30, Sales: 0, Turnover: 0 });
  const start = inventory.resources().Money;
  district.trade(Resource.Food, 5, "purchase");
  const bought = inventory.resources().Money;
  district.trade(Resource.Food, 5, "sale");
  expect(progression.metrics().Turnover).toBeCloseTo(start - bought + inventory.resources().Money - bought);
  expect(progression.metrics()).toMatchObject({ FoodSales: 30, Sales: 2, Trades: 0, Banking: 0 });
});

test("the mining queue needs successful harvests of each preceding material", () => {
  const { game, inventory, progression } = setup(N.Crafting);
  const { economy } = game;
  progression.scheduler.scheduleLast(N.CopperMining);
  for (const [skill, input, total, output] of [
    [N.Quarrying, Resource.Food, 24, Resource.Stone],
    [N.Prospecting, Resource.Stone, 20, Resource.Iron],
    [N.CopperMining, Resource.Iron, 16, Resource.Copper],
  ] as const) {
    for (let i = 1; i < total; i++) {
      if (game.actor.needs.needs().Stress < economy.craftCost()) economy.rest(0, economy.breakMs, false);
      economy.makeResource(input);
    }
    expect(progression.isComplete(skill)).toBe(false);
    expect(applyCommand(game, { group: "economy", method: "makeResource", args: [output] })).toBe(false);
    economy.rest(0, economy.breakMs, false);
    economy.makeResource(input);
    expect(progression.isComplete(skill)).toBe(true);
  }
  const copper = inventory.circulation.state().plots.Copper;
  expect(applyCommand(game, { group: "economy", method: "makeResource", args: [Resource.Copper] })).toBe(true);
  expect(copper - inventory.circulation.state().plots.Copper).toBeCloseTo(inventory.resources().Copper);
  inventory.circulation.update({ plots: { ...inventory.circulation.state().plots, Copper: 0 } });
  economy.makeResource(Resource.Copper);
  expect(progression.metrics()).toMatchObject({ Crafts: 61, Stone: 20, Iron: 16, Copper: 1 });
});

test("buying minerals supplies engine assembly without earning extraction credit", () => {
  const { game, inventory, district, progression } = setup(N.Engineering);
  progression.grant(N.CopperMining);
  progression.grant(N.Wholesale);
  for (const g of [Resource.Stone, Resource.Iron, Resource.Copper]) {
    district.trade(g, 2, "purchase");
    expect(inventory.resources()[g]).toBe(2);
  }
  inventory.addResource(Resource.Tools, 2);
  game.economy.makeResource(Resource.Engines);
  expect(inventory.resources().Engines).toBe(0);
  progression.grant(N.Machining);
  game.economy.makeResource(Resource.Engines);
  expect(inventory.resources().Engines).toBeGreaterThan(0);
  expect(inventory.resources()).toMatchObject({ Iron: 0, Copper: 1, Tools: 0 });
  expect(progression.metrics()).toMatchObject({ Sales: 3, Stone: 0, Iron: 0, Copper: 0, Crafts: 1 });
});

test("handmade materials, finished tools and workshop batches are separate achievements", () => {
  const { game, inventory, district, progression } = setup(N.Smithing);
  const { makeResource } = game.economy;
  makeResource(Resource.Tools);
  expect(progression.metrics().Crafts).toBe(0);
  for (let i = 0; i < 5; i++) makeResource(Resource.Commodities);
  makeResource(Resource.Tools);
  expect(progression.metrics().Tools).toBe(0);
  for (let i = 0; i < 3; i++) makeResource(Resource.Stone);
  const { Commodities, Stone } = inventory.resources();
  makeResource(Resource.Tools);
  expect(inventory.resources().Stone).toBeCloseTo(Stone - 1);
  expect(inventory.resources().Commodities).toBeCloseTo(Commodities - 1);
  expect(progression.metrics()).toMatchObject({
    Crafts: 9,
    Timber: 5,
    Stone: 3,
    Tools: 1,
    Medicine: 0,
    Batches: 0,
    Handwork: 0,
  });
  expect(district.academy().points).toBe(0);
  expect(inventory.resources().Tools).toBeGreaterThan(0);
});

test("study points fund knowledge and only finished subjects and handbooks advance their milestones", () => {
  const { district, progression } = setup(N.Science);
  progression.scheduler.scheduleLast(N.Publishing);
  const prior = progression.metrics();
  district.study(1000);
  expect(progression.metrics()).toEqual(prior);
  district.learn("apprentices");
  district.learn("apprentices");
  expect(progression.metrics().Studies).toBe(1);
  expect(progression.isComplete(N.Publishing)).toBe(false);
  district.learn("library");
  expect(progression.isComplete(N.Publishing)).toBe(true);
  district.publish("apprentices");
  district.publish("apprentices");
  expect(progression.metrics()).toMatchObject({ Studies: 2, Books: 1, Sales: 0, Crafts: 0, Handwork: 0 });
});

test("running a job never answers a career offer", () => {
  const { game, progression } = setup(N.Negotiation);
  const { office } = game.economy;
  progression.scheduler.scheduleLast(N.Management);
  for (let i = 0; i < 80; i++) office.shift("freight");
  expect(progression.metrics().Letters).toBe(0);
  expect(progression.getStatus(N.Management)).toBe("accessible");
  office.reply(N.Handwork, "partner");
  office.reply(N.Handwork, "cash");
  expect(progression.metrics().Letters).toBe(1);
  expect(progression.isComplete(N.Management)).toBe(true);
});
