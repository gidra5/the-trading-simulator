import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { accounts, validCirculation } from "../src/economy/circulation";
import { cycleMs } from "../src/economy/district";
import { predictionMarkets, predictionSides, validInvestment } from "../src/economy/finance";
import { Resource } from "../src/economy/inventory";
import { boroughs } from "../src/economy/metropolis";
import { applyCommand, recordCommands, type Command } from "../src/partners/commands";
import { ProgressionNode } from "../src/progression/data";
import { createGame } from "../src/routes/game/createGame";
import { saveFormat, validSave } from "../src/routes/game/saveFormat";

const setup = (licensed = true) =>
  createRoot(() => {
    const game = createGame();
    game.settings.setSeed(17);
    const {
      district,
      actor: { inventory, progression },
    } = game;
    const { bank, state } = district;
    district.found(licensed ? "builder" : "classic", "Jo");
    if (!licensed) {
      progression.grant(ProgressionNode.Management);
      inventory.transferCash("bank", 100);
    }
    const advance = (n: number) => {
      game.time.advance(n * cycleMs);
      district.advance(game.time.time());
    };
    advance(1);
    const cash = () => inventory.resources()[Resource.Money];
    const balance = () => state().finance;
    const check = () => {
      expect(validInvestment(balance())).toBe(true);
      const args = [inventory.circulation.state(), state(), cash(), 0] as const;
      expect(validCirculation(...args)).toBe(true);
      const { issued, held } = accounts(...args);
      expect(Math.round(100 * held)).toBe(100 * issued);
    };
    return { game, bank, district, inventory, balance, advance, cash, check };
  });

test("four options and four futures, independent close, liquidation and simultaneous expiry", () => {
  const { bank, balance, advance, district, cash, check, game } = setup();
  const start = cash();
  for (const b of boroughs) {
    bank.buyOption(b, "call");
    bank.openFuture(b, "short");
  }
  const open = balance();
  expect(open.options.map((o) => o.borough)).toEqual(boroughs);
  expect(open.futures.map((o) => o.borough)).toEqual(boroughs);
  expect(new Set([...open.options, ...open.futures].map((o) => o.id)).size).toBe(8);
  expect(bank.exposure()).toEqual({ count: 8, margin: 40, net: -2 });
  expect(bank.netWorth()).toBe(start - 2);
  bank.buyOption("riverside", "put");
  bank.openFuture("foundry", "long");
  expect(balance()).toBe(open);
  check();
  const save = structuredClone(game.snapshot());
  expect(validSave({ ...save, format: saveFormat }, game.snapshot())).toBe(true);
  expect(validInvestment({ ...open, options: [open.options[0], open.options[0]] })).toBe(false);
  const id = open.futures[2].id;
  bank.closeFuture(id);
  bank.closeFuture(id);
  expect(bank.exposure().margin).toBe(30);
  expect(balance().lastFuture?.id).toBe(id);
  const shock = structuredClone(district.state());
  shock.neighbors.firms.riverside.cash += 400;
  shock.neighbors.firms.foundry.cash -= 200;
  shock.neighbors.firms.heights.cash -= 200;
  district.restore(shock);
  bank.tick();
  expect(balance().lastFuture?.borough).toBe("riverside");
  expect(balance().income).toBe(-10);
  expect(bank.exposure().margin).toBe(20);
  check();
  game.restore(save);
  advance(2);
  expect(balance().options).toHaveLength(0);
  expect(balance().lastOption?.id).toBe(open.options[3].id);
  advance(10);
  expect(balance().futures).toHaveLength(0);
  expect(cash()).toBeCloseTo(start + balance().income);
  check();
});

for (const market of predictionMarkets)
  for (const side of predictionSides)
    test.each([true, false])(`${market} / ${side} pays once at the locked 12-cycle outcome %s`, (outcome) => {
      const { bank, balance, district, inventory, game, cash, check, advance } = setup();
      const initial = cash();
      bank.predict(market, side, 5);
      const ticket = balance().predictions[0];
      expect(ticket.due).toBe(13);
      expect(ticket.target).toBeCloseTo(bank.predictionTarget(market));
      expect(cash()).toBe(initial - 5);
      expect(district.state().ledger[0]).toMatchObject({ kind: "equity", amount: -5 });
      const save = structuredClone(game.snapshot());
      expect(validSave({ ...save, format: saveFormat }, game.snapshot())).toBe(true);
      game.restore(save);
      expect(validInvestment({ ...balance(), predictions: [{ ...ticket, stake: 1 as never }] })).toBe(false);
      expect(validInvestment({ ...balance(), predictions: [{ ...ticket, target: NaN }] })).toBe(false);
      advance(11);
      expect(balance().predictions).toHaveLength(1);
      check();
      // Control the published settlement figures separately from resident dynamics.
      if (market === "indexAbove") {
        const mid = outcome ? 1.04 : 1.03;
        game.market.makeOrder("buy", { price: mid - 0.01, size: 1 });
        game.market.makeOrder("sell", { price: mid + 0.01, size: 1 });
      }
      const c = inventory.circulation;
      c.update({
        residents: c.state().residents.map((r) => ({ ...r, prosperity: outcome ? 55 : 0 })),
        shortage: { ...c.state().shortage, Food: 0, Medicine: outcome ? 1 : 0 },
      });
      district.restore({ ...district.state(), cycle: ticket.due });
      bank.tick();
      const payout = outcome === (side === "yes") ? Math.round(bank.odds(market, side) * 500) / 100 : 0;
      expect(balance().lastPrediction).toMatchObject({ outcome, market, side });
      expect(balance().predictions).toEqual([]);
      expect(district.state().ledger[0]).toMatchObject({ kind: "maturity", amount: payout });
      expect(cash()).toBeCloseTo(initial - 5 + payout);
      expect(balance().income).toBeCloseTo(payout - 5);
      check();
    });

test("the host requires Forecasting even for company owners and locks a whole prosperity target", () => {
  const { game, inventory, district, balance, check } = setup(false);
  const command = { group: "bank", method: "predict", args: ["prosperity", "yes", 5] };
  expect(district.investor()).toBe(false);
  expect(applyCommand(game, command)).toBe(false);
  district.restore({ ...district.state(), company: { ...district.state().company, name: "River Partners" } });
  expect(applyCommand(game, command)).toBe(false);
  game.actor.progression.grant(ProgressionNode.Prediction);
  const circulation = inventory.circulation;
  circulation.update({
    residents: circulation.state().residents.map((r, i) => ({ ...r, prosperity: i === 0 ? 50 : 51 })),
  });
  expect(applyCommand(game, command)).toBe(true);
  const [ticket] = balance().predictions;
  expect(ticket.target).toBe(55);
  expect(validInvestment({ ...balance(), predictions: [{ ...ticket, target: 54.5 }] })).toBe(false);
  check();
});

test("company registration alone does not unlock predictions, then two stakes may run concurrently", () => {
  const { game, bank, balance, district, cash, advance, check } = setup(false);
  bank.predict("indexAbove", "yes", 25);
  expect(balance().predictions).toEqual([]);
  district.restore({ ...district.state(), company: { ...district.state().company, name: "River Partners" } });
  const start = cash();
  bank.predict("indexAbove", "no", 25);
  expect(cash()).toBe(start);
  game.actor.progression.grant(ProgressionNode.Prediction);
  bank.predict("indexAbove", "no", 25);
  bank.predict("prosperity", "yes", 5);
  bank.predict("shortage", "no", 5);
  expect(balance().predictions).toHaveLength(2);
  expect(cash()).toBe(start - 30);
  advance(12);
  expect(balance().predictions).toEqual([]);
  expect(cash()).toBeCloseTo(start + balance().income);
  check();
});

test("wire replay prices every instrument on the host and rejects made-up payouts or stale ids", () => {
  const { game, bank } = setup();
  const host = setup().game;
  host.restore(structuredClone(game.snapshot()));
  const sent: Command[] = [];
  const undo = recordCommands(game, (cmd) => sent.push(JSON.parse(JSON.stringify(cmd))));
  bank.openFuture("riverside", "long");
  bank.openFuture("heights", "short");
  bank.buyOption("foundry", "call");
  bank.closeFuture(2);
  bank.predict("indexAbove", "yes", 5);
  bank.predict("shortage", "no", 25);
  undo();
  expect(sent).toHaveLength(6);
  for (const cmd of sent) expect(applyCommand(host, cmd)).toBe(true);
  expect(applyCommand(host, sent[3])).toBe(false);
  expect(applyCommand(host, { group: "bank", method: "predict", args: ["shortage", "no", 25, 1000] })).toBe(false);
  expect(host.district.state().finance).toEqual(game.district.state().finance);
  expect(host.actor.inventory.snapshot()).toEqual(game.actor.inventory.snapshot());
});
