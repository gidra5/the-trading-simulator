import { createRoot } from "solid-js";
import { expect, onTestFinished, test } from "vitest";
import { accounts, validCirculation } from "../src/economy/circulation";
import { cycleMs } from "../src/economy/district";
import { Resource } from "../src/economy/inventory";
import { boroughs } from "../src/economy/metropolis";
import { partnerSides, reservedCash, validNeighbors } from "../src/economy/neighbors";
import { applyCommand, recordCommands, type Command } from "../src/partners/commands";
import { joinWorld, openWorld, simulateWorld } from "../src/partners/world";
import { ProgressionNode as N } from "../src/progression/data";
import { createGame } from "../src/routes/game/createGame";
import { saveFormat, validSave, type SaveFile } from "../src/routes/game/saveFormat";
import { trainSeat } from "./trainSeat";

function setup() {
  const game = createRoot((dispose) => {
    onTestFinished(dispose);
    return createGame();
  });
  const shape = game.snapshot();
  const { district: d, actor } = game;
  const inv = actor.inventory;
  game.settings.setSeed(4);
  d.found("classic", "Rosa");
  actor.progression.grant(N.Neighbors);
  inv.addResource(Resource.Money, 500);
  inv.addResource(Resource.Food, 11);
  const save = (): SaveFile => ({ ...structuredClone(game.snapshot()), format: saveFormat });
  const valid = (file: SaveFile) => validSave(file, shape);
  const firm = () => d.state().neighbors.firms.riverside;
  const stock = (units: number) => {
    const neighbors = structuredClone(d.state().neighbors);
    Object.assign(neighbors.firms.riverside, { active: true, stock: units, made: units });
    d.restore({ ...d.state(), neighbors });
  };
  const check = () => {
    const balances = [
      inv.circulation.state(),
      d.state(),
      inv.resources().Money,
      actor.account.portfolio().Money,
    ] as const;
    const { held, issued } = accounts(...balances);
    expect(held).toBe(issued);
    expect(validCirculation(...balances)).toBe(true);
    expect(validNeighbors(d.state().neighbors)).toBe(true);
    expect(valid(save())).toBe(true);
  };
  const advance = (cycle: number) => {
    game.time.restore({ time: cycle * cycleMs });
    d.advance(cycle * cycleMs);
    check();
  };
  return { game, d, inv, firm, stock, check, advance, save, valid };
}

test("Riverside shares more of the spread as trust rises, in whole-dollar steps", () => {
  const { game, d, stock } = setup();
  game.settings.setSeed(17);
  stock(5);
  const rates = [];
  for (let trust = 0; trust <= 4; trust++) {
    const neighbors = structuredClone(d.state().neighbors);
    Object.assign(neighbors.firms.riverside, { trust, gifts: trust });
    d.restore({ ...d.state(), neighbors });
    const buy = d.partnerQuote("riverside", "buy");
    const sell = d.partnerQuote("riverside", "sell");
    rates.push([buy.unitPrice, sell.unitPrice]);
    expect(buy.wholesale).toBe(17.4);
  }
  expect(rates).toEqual([
    [17, 3],
    [16, 3],
    [15, 3],
    [15, 4],
    [14, 4],
  ]);
});

test("whole-dollar partner prices prevent immediate wholesale flips even when sale bonuses cross the spread", () => {
  const { game, d } = setup();
  game.actor.progression.grant(N.Trading);
  const base = d.state();
  const surges = new Set<Resource>();
  let inverted = false;
  const checkMarket = () => {
    for (let seed = 0; seed < 5; seed++) {
      game.settings.setSeed(seed);
      for (const area of boroughs) {
        for (const side of partnerSides) {
          const { good, unitPrice, wholesale } = d.partnerQuote(area, side);
          const sale = d.quoteTrade(good, 1, "sale").price;
          const purchase = d.quoteTrade(good, 1, "purchase").price;
          if (good === d.event().good) surges.add(good);
          if (sale > purchase) inverted = true;
          expect(Number.isSafeInteger(unitPrice) && unitPrice >= 1).toBe(true);
          expect(wholesale).toBe(side === "buy" ? purchase : sale);
          if (side === "buy") expect(unitPrice).toBeGreaterThan(sale);
          else expect(unitPrice).toBeLessThan(purchase);
        }
      }
    }
  };
  for (const charter of [null, "merchant"] as const) {
    for (const agent of [false, true]) {
      for (const reserve of [0, 2]) {
        for (let trust = 0; trust <= 4; trust++) {
          const neighbors = structuredClone(base.neighbors);
          for (const firm of Object.values(neighbors.firms)) Object.assign(firm, { active: true, trust, gifts: trust });
          d.restore({
            ...base,
            charter,
            neighbors,
            metro: { ...base.metro, open: [...boroughs], wonders: { ...base.metro.wonders, reserve } },
            company: { ...base.company, staff: agent ? ["agent"] : [] },
          });
          checkMarket();
        }
      }
    }
  }
  expect(surges.size).toBe(5);
  expect(inverted).toBe(true);
});

test("direct trades exchange goods and cash once, keep production balanced and survive save validation", () => {
  const { d, inv, firm, stock, check } = setup();
  stock(8);
  const buy = d.partnerQuote("riverside", "buy");
  expect(buy).toMatchObject({ active: true, good: "Medicine", maxUnits: 8 });
  const cost = 5 * buy.unitPrice;
  d.partnerTrade("riverside", "buy", 5);
  expect(inv.resources()).toMatchObject({ Money: 500 - cost, Medicine: 5 });
  expect(firm()).toMatchObject({ stock: 3, made: 8, sold: 5, deals: 1, cash: 300 + cost });
  expect(d.state().ledger[0]).toMatchObject({ kind: "neighbor", amount: -cost });
  check();
  const sell = d.partnerQuote("riverside", "sell");
  expect(sell).toMatchObject({ active: true, good: "Food", maxUnits: 10 });
  const earned = 7 * sell.unitPrice;
  d.partnerTrade("riverside", "sell", 7);
  expect(inv.resources()).toMatchObject({ Money: 500 - cost + earned, Food: 4 });
  expect(firm()).toMatchObject({ raw: 7, deals: 2, cash: 300 + cost - earned });
  expect(d.state().ledger[0]).toMatchObject({ kind: "neighbor", amount: earned });
  expect(inv.circulation.state().history.slice(0, 4)).toMatchObject([
    { from: "wallet", to: "neighbors", item: "Food", amount: 7 },
    { from: "neighbors", to: "wallet", item: "Money", amount: earned },
    { from: "neighbors", to: "wallet", item: "Medicine", amount: 5 },
    { from: "wallet", to: "neighbors", item: "Money", amount: cost },
  ]);
  check();
});

test("quotes limit orders to space, stock, wallet cash and uncommitted funds after the offer and tender", () => {
  const { d, stock, inv, check } = setup();
  expect(d.partnerQuote("riverside", "sell")).toMatchObject({ active: false, maxUnits: 0 });
  d.setPartnerOrder("foundry", "sell");
  expect(d.state().partnerOrders).toEqual({});
  stock(12);
  const buy = () => d.partnerQuote("riverside", "buy");
  const sell = () => d.partnerQuote("riverside", "sell");
  expect(buy().maxUnits).toBe(10);
  inv.removeResource(Resource.Money, 500 - 3 * buy().unitPrice);
  expect(buy().maxUnits).toBe(3);
  inv.addResource(Resource.Medicine, d.capacity() - 1.5);
  expect(buy().maxUnits).toBe(1);
  const before = d.state();
  for (const units of [0, -1, 0.5, 2, NaN, Infinity]) d.partnerTrade("riverside", "buy", units);
  expect(d.state()).toBe(before);
  const neighbors = structuredClone(before.neighbors);
  neighbors.firms.riverside.raw = 9;
  neighbors.firms.foundry.active = true;
  d.restore({ ...before, neighbors });
  expect(d.partnerQuote("foundry", "sell")).toMatchObject({ active: false, maxUnits: 0 });
  expect(sell().maxUnits).toBe(3);
  const bid = 200 - sell().unitPrice;
  d.restore({
    ...d.state(),
    neighbors: {
      ...neighbors,
      offer: { borough: "riverside", units: 2, requested: 2, closes: 18, bid },
      tender: { borough: "riverside", good: Resource.Food, target: 8, delivered: 0, reward: 80, bonus: 20, closes: 16 },
    },
  });
  expect(sell().maxUnits).toBe(1);
  d.partnerTrade("riverside", "sell", 1);
  expect(sell().maxUnits).toBe(0);
  expect(d.state().neighbors.firms.riverside.cash).toBe(reservedCash(d.state().neighbors, "riverside"));
  check();
});

test("standing supply delivers 2, 2, 1, then stops at six Food and resumes from a saved order", () => {
  const { game, d, inv, advance, save, firm } = setup();
  d.setPartnerOrder("riverside", "sell");
  advance(1);
  expect(firm().raw).toBe(2);
  expect(inv.resources().Food).toBe(9);
  const saved = save();
  d.setPartnerOrder("riverside", null);
  advance(2);
  expect(inv.resources().Food).toBe(9);
  game.restore(saved);
  advance(2);
  expect(inv.resources().Food).toBe(7);
  advance(3);
  expect(inv.resources().Food).toBe(6);
  advance(4);
  expect(inv.resources().Food).toBe(6);
  expect(firm().deals).toBe(3);
  const inherit = d.succession("Ari", null);
  game.resetProgress();
  inherit();
  expect(d.state().partnerOrders).toEqual({});
});

test("standing purchases switch direction, take up to two units after production and leave empty stock alone", () => {
  const { game, d, inv, stock, advance, firm } = setup();
  game.settings.setSeed(3);
  advance(1); // The firm opens its first worksite before the production shift.
  stock(2);
  d.partnerTrade("riverside", "sell", 2);
  d.setPartnerOrder("riverside", "sell");
  d.setPartnerOrder("riverside", "buy");
  advance(2);
  expect(inv.resources()).toMatchObject({ Medicine: 2, Food: 9 });
  expect(firm()).toMatchObject({ stock: 1, sold: 2, made: 3 });
  advance(3);
  expect(firm().deals).toBe(2);
  expect(inv.resources().Medicine).toBe(2);
});

test("saves reject forged agreements, missing orders and invalid sides", () => {
  const { d, save, valid } = setup();
  d.setPartnerOrder("riverside", "buy");
  const file = save();
  expect(valid(file)).toBe(true);
  for (const forged of [{ dock: "buy" }, { foundry: "buy" }, { riverside: "give" }, { foundry: null }, [], undefined]) {
    Object.assign(file.district, { partnerOrders: forged });
    expect(valid(file)).toBe(false);
  }
});

test("partner commands replay only licensed, valid trades and standing orders", () => {
  const { game, d, stock } = setup();
  stock(4);
  const server = setup().game;
  server.restore(structuredClone(game.snapshot()));
  const sent: Command[] = [];
  const stop = recordCommands(game, (cmd) => sent.push(cmd));
  d.partnerTrade("riverside", "buy", 3);
  d.partnerTrade("riverside", "sell", 4);
  d.setPartnerOrder("riverside", "buy");
  d.setPartnerOrder("riverside", null);
  stop();
  expect(sent).toHaveLength(4);
  for (const cmd of sent) expect(applyCommand(server, cmd)).toBe(true);
  expect(server.district.state()).toEqual(d.state());
  expect(server.actor.inventory.snapshot()).toEqual(game.actor.inventory.snapshot());
  for (const args of [
    ["riverside", "buy", 2],
    ["riverside", "sell", 11],
    ["riverside", "buy", 0.5],
    ["dock", "buy", 1],
  ]) {
    expect(applyCommand(server, { group: "district", method: "partnerTrade", args })).toBe(false);
  }
  expect(applyCommand(server, { group: "district", method: "setPartnerOrder", args: ["riverside", "give"] })).toBe(
    false,
  );
  // Stale or repeated standing-order commands that change nothing must be declined.
  expect(applyCommand(server, { group: "district", method: "setPartnerOrder", args: ["riverside", null] })).toBe(false);
  expect(applyCommand(server, { group: "district", method: "setPartnerOrder", args: ["foundry", null] })).toBe(false);
  expect(applyCommand(server, { group: "district", method: "setPartnerOrder", args: ["riverside", "buy"] })).toBe(true);
  expect(applyCommand(server, { group: "district", method: "setPartnerOrder", args: ["riverside", "buy"] })).toBe(
    false,
  );
  expect(applyCommand(server, { group: "district", method: "setPartnerOrder", args: ["riverside", null] })).toBe(true);
  server.resetProgress();
  for (const cmd of sent) expect(applyCommand(server, cmd)).toBe(false);
});

test("two founders supply the same public firm from independent standing orders", () => {
  const world = openWorld(null, "Rosa", 4)!;
  expect(joinWorld(world, "blue", "Ari")).toBe(true);
  const seats = ["red", "blue"] as const;
  for (const seat of seats) {
    const player = world.players[seat]!;
    trainSeat(player, N.Neighbors);
    player.actor.inventory.resources.Food = 10;
    const command = { group: "district", method: "setPartnerOrder", args: ["riverside", "sell"] };
    expect(simulateWorld(world, 0, seat, { kind: "commands", commands: [command] }, [...seats])).toBe(true);
  }
  simulateWorld(world, cycleMs, "red", null, [...seats]);
  const { red, blue } = world.players;
  for (const seat of seats) expect(world.players[seat]!.actor.inventory.resources.Food).toBe(8);
  expect(red!.district.neighbors.firms.riverside).toMatchObject({ deals: 2, raw: 4 });
  expect(blue!.district.neighbors).toEqual(red!.district.neighbors);
  const cancel = { group: "district", method: "setPartnerOrder", args: ["riverside", null] };
  expect(simulateWorld(world, 0, "red", { kind: "commands", commands: [cancel] }, [...seats])).toBe(true);
  simulateWorld(world, cycleMs, "red", null, [...seats]);
  expect(world.players.red!.actor.inventory.resources.Food).toBe(8);
  expect(world.players.blue!.actor.inventory.resources.Food).toBe(6);
});
