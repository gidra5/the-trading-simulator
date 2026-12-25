import { createRoot } from "solid-js";
import { afterEach, expect, test } from "vitest";
import { challenges, validCampaign, type Mode } from "../src/economy/campaign";
import { accounts, validCirculation } from "../src/economy/circulation";
import { cycleMs, stages } from "../src/economy/district";
import { Resource } from "../src/economy/inventory";
import { expressCost } from "../src/economy/logistics";
import { forecast } from "../src/economy/weather";
import { applyCommand } from "../src/partners/commands";
import { ProgressionNode } from "../src/progression/data";
import { createGame } from "../src/routes/game/createGame";
import { saveFormat, validSave, type SaveFile } from "../src/routes/game/saveFormat";

const roots: VoidFunction[] = [];
afterEach(() => roots.splice(0).forEach((dispose) => dispose()));

function setup(mode: Mode) {
  const game = createRoot((dispose) => {
    roots.push(dispose);
    return createGame();
  });
  const { district: d, actor, time } = game;
  const { inventory: inv, account } = actor;
  const { state, logistics: ops } = d;
  const shape = game.snapshot();
  game.settings.setSeed(17);
  d.found(mode, "June");
  const save = (): SaveFile => ({ ...structuredClone(game.snapshot()), format: saveFormat });
  const valid = (file: SaveFile) => validSave(file, shape);
  const checkCash = () => {
    const args = [inv.circulation.state(), state(), inv.resources().Money, account.portfolio().Money] as const;
    expect(validCirculation(...args)).toBe(true);
    const { held, issued } = accounts(...args);
    expect(Math.abs(held - issued)).toBeLessThan(1e-9);
  };
  const check = () => {
    checkCash();
    expect(valid(save())).toBe(true);
  };
  const step = (cycles: number) => {
    for (let i = 0; i < cycles; i++) {
      time.advance(cycleMs);
      d.advance(time.time());
      checkCash();
    }
  };
  const victory = (cycle: number, amount: number) => {
    expect(state().campaign.finish).toBe(cycle);
    check();
    game.restore(save());
    step(1);
    expect(state().ledger.filter((e) => e.kind === "award")).toEqual([{ kind: "award", cycle, amount }]);
    check();
  };
  check();
  return { game, d, state, inv, ops, step, save, valid, check, victory, trained: actor.progression.isComplete };
}

test("Hard Winter keeps carts and production under snow for 36 cycles and pays for stage two on cycle 72", () => {
  const { d, state, inv, ops, step, trained, victory } = setup("winter");
  expect(trained(ProgressionNode.Entrepreneur)).toBe(true);
  expect(inv.resources().Money).toBe(45);
  d.restore({ ...state(), deliveries: 7 });
  inv.transferCash("bank", 80);
  d.build(274, "clinic");
  const weather = () => forecast(17, state().cycle, state().campaign.mode);
  for (let cycle = 0; cycle < 36; cycle++) {
    expect(weather()).toMatchObject({ season: "winter", sky: "snow" });
    expect(d.production(274)?.weather).toBe(1);
    expect(ops.transit(274, 281).cycles).toBe(3);
    step(1);
  }
  expect(weather()).toEqual(forecast(17, 36, "classic"));
  expect(ops.transit(274, 281).cycles).toBe(2);
  step(36);
  for (const stage of stages.slice(0, 2)) {
    inv.transferCash("bank", stage.cash);
    for (const [g, units] of Object.entries(stage.cargo)) inv.addResource(g as Resource, units);
    d.invest();
  }
  expect(state().stage).toBe(2);
  victory(72, 2000);
});

test("Merchant Freeport counts brokerage and cash together through the last cycle", () => {
  const { game, d, inv, step, trained, victory } = setup("freeport");
  expect(trained(ProgressionNode.Trading)).toBe(true);
  expect(trained(ProgressionNode.Entrepreneur)).toBe(true);
  expect(inv.resources().Money).toBe(120);
  expect(game.actor.account.addMoney(100)).toBe(true);
  inv.transferCash("bank", 1379);
  step(60);
  expect(d.netWorth()).toBe(1499);
  expect(d.state().campaign.finish).toBe(0);
  inv.transferCash("bank", 1);
  victory(60, 1500);
});

test("People's Charter starts in debt and requires two wins plus average prosperity of 70", () => {
  const { d, state, inv, step, trained, victory } = setup("commons");
  expect(trained(ProgressionNode.Government)).toBe(true);
  expect(state().council).toMatchObject({
    bond: 33,
    treasury: 10,
    legitimacy: { labor: 38, industry: 38, mainStreet: 38 },
  });
  const { council } = d;
  for (const level of [1, 2] as const) {
    council.stand("labor");
    council.move("wages", level);
    step(3);
    council.move("tax", level);
    step(3);
    council.move("forum", 0);
    step(3);
    council.election();
    expect(state().council.wins).toBe(level);
  }
  const residents = inv.circulation.state().residents.map((h, i) => ({ ...h, prosperity: i ? 71 : 64 }));
  inv.circulation.update({ residents });
  expect(state().campaign.finish).toBe(0);
  inv.circulation.update({ residents: residents.map((h, i) => (i ? h : { ...h, prosperity: 65 })) });
  expect(d.prosperity()).toBe(70);
  victory(18, 1800);
});

test.each(["winter", "freeport", "commons"] as const)("%s rejects late victories", (mode) => {
  const { state, d, inv, step, check } = setup(mode);
  const finish = challenges[mode].cycles + 1;
  expect(validCampaign({ ...state().campaign, finish })).toBe(false);
  step(finish);
  inv.transferCash("bank", 1500);
  d.restore({ ...state(), stage: 2, council: { ...state().council, wins: 2 } });
  inv.circulation.update({ residents: inv.circulation.state().residents.map((h) => ({ ...h, prosperity: 100 })) });
  step(1);
  expect(state().campaign.finish).toBe(0);
  check();
});

test("caps pause local harvests without wear or reserve use and resume on a stock draw", () => {
  const { game, d, state, inv, ops, step, save, valid, check } = setup("freeport");
  d.build(274, "mill");
  d.manage(274, "upgrade");
  inv.addResource(Resource.Commodities, 20);
  const command = (cap: unknown) => applyCommand(game, { group: "district", method: "setCap", args: [274, cap] });
  expect(command(25)).toBe(false);
  expect(command(20)).toBe(true);
  const before = ops.source(274)!.stock;
  expect(d.production(274)).toMatchObject({ reason: "capped", status: "full" });
  step(3);
  expect(state().plots[274].wear).toBe(0);
  expect(ops.source(274)!.stock).toBe(before);
  expect(ops.shop(274).batches).toBe(0);
  check();
  const bad = save();
  Object.assign(bad.district.plots[274], { cap: 25 });
  expect(valid(bad)).toBe(false);
  game.restore(save());
  inv.removeResource(Resource.Commodities, 1);
  expect(d.production(274)?.reason).toBe("running");
  step(1);
  expect(ops.shop(274).batches).toBe(1);
  expect(state().plots[274].wear).toBeGreaterThan(0);
  expect(ops.source(274)!.stock).toBeLessThan(before);
  expect(d.production(274)?.reason).toBe("capped");
  expect(command(null)).toBe(true);
  expect(d.production(274)?.reason).toBe("running");
  check();
});

test.each(["belt", "cash"])("express line paid in %s doubles the cart load and saves a cycle", (payment) => {
  const { game, d, state, inv, ops, step, save, valid, check } = setup("freeport");
  game.economy.train(ProgressionNode.Rail);
  game.economy.train(ProgressionNode.Automation);
  if (payment === "cash") inv.transferCash("bank", expressCost);
  d.build(274, "farm");
  d.restore({ ...state(), deliveries: 1 });
  d.build(282, "clinic");
  expect(ops.connect(274, 282)).toBe(true);
  inv.addResource(Resource.Food, 20);
  d.setCap(274, 20);
  expect(d.production(274)?.reason).toBe("running");
  const prepared = save();
  prepared.district.network.shops[274].output = 16;
  if (payment === "belt") prepared.district.fabrication.lots.belt = { units: 1, made: 1, grade: 100 };
  game.restore(prepared);
  const trip = () => state().network.trips.find((t) => t.destination === 282 && t.good === Resource.Food)!;
  step(1);
  expect(trip().units).toBe(8);
  const duration = trip().due - trip().start;
  game.restore(structuredClone(prepared));
  const cash = inv.resources().Money;
  expect(applyCommand(game, { group: "logistics", method: "upgradeLine", args: [274] })).toBe(true);
  ops.upgradeLine(274);
  expect(inv.resources().Money).toBe(cash - (payment === "cash" ? expressCost : 0));
  expect(d.fabrication.lot("belt").units).toBe(0);
  expect(ops.transit(274, 282).cycles).toBe(duration - 1);
  const bad = save();
  Reflect.deleteProperty(bad.district.network.lines[0], "express");
  expect(valid(bad)).toBe(false);
  check();
  game.restore(save());
  expect(ops.line(274)?.express).toBe(true);
  step(1);
  expect(trip().units).toBe(16);
  expect(trip().due - trip().start).toBe(duration - 1);
  check();
});
