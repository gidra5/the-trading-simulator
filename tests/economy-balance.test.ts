import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { accounts } from "../src/economy/circulation";
import { cycleMs, plans } from "../src/economy/district";
import { items, rawBatchCost, recipes } from "../src/economy/fabrication";
import { expressCost } from "../src/economy/logistics";
import { progressionGraph } from "../src/progression/data";
import { createGame } from "../src/routes/game/createGame";
import { saveFormat, validSave } from "../src/routes/game/saveFormat";

test("raw costs allocate intermediate batches per unit", () => {
  expect(items).toHaveLength(41);
  expect(rawBatchCost("flour")).toBe(9);
  expect(rawBatchCost("bread")).toBe(7.5);
  expect(rawBatchCost("ore")).toBe(21);
  expect(rawBatchCost("belt")).toBeCloseTo(17.375);
  expect(rawBatchCost("plate")).toBe(33);
  expect(rawBatchCost("coil")).toBe(58);
  expect(rawBatchCost("tram")).toBeCloseTo(675);
});

test.each(items)("%s adds value even against Merchant wholesale", (item) => {
  const raw = rawBatchCost(item);
  const batch = recipes[item].price * recipes[item].yield;
  const margin = batch / raw - 1;
  expect(margin).toBeGreaterThanOrEqual(0.25);
  expect(margin).toBeLessThanOrEqual(2.6);
  expect(batch).toBeGreaterThan(raw * 1.15);
});

test("relays and crafted express upgrades save cash", () => {
  expect(plans.substation.cost).toBeLessThan(plans.turbine.cost);
  expect(recipes.belt.price).toBeLessThan(expressCost);
});

test("production, civic buildings and trading experience requirements rise within each tier sequence", () => {
  const { farm, mill, clinic, forge, works, park, hall, homes, yard, turbine, college, office } = plans;
  const { Trading, Journaling, TradingAdvanced, TradingLeverage, LiquidationJournaling } = progressionGraph;
  const increasing = (prices: number[]) => {
    for (let i = 1; i < prices.length; i++) expect(prices[i]).toBeGreaterThan(prices[i - 1]);
  };
  increasing([farm, mill, clinic, forge, works, office].map((p) => p.cost));
  increasing([park, hall, homes, yard, turbine, college, office].map((p) => p.cost));
  increasing(
    [Trading, Journaling, TradingAdvanced, TradingLeverage, LiquidationJournaling].map((p) => p.milestones.Trades ?? 0),
  );
});

test.each(["rush", "winter", "freeport", "commons"] as const)("%s starts valid and conserves cash", (mode) => {
  createRoot((dispose) => {
    try {
      const game = createGame();
      const shape = game.snapshot();
      const {
        district,
        time,
        actor: { inventory, account },
      } = game;
      game.settings.setSeed(17);
      district.found(mode, "June");
      expect(district.state().campaign.mode).toBe(mode);
      expect(validSave({ ...game.snapshot(), format: saveFormat }, shape)).toBe(true);
      for (let cycle = 0; cycle <= 6; cycle++) {
        if (cycle) {
          time.advance(cycleMs);
          district.advance(time.time());
        }
        const { held, issued } = accounts(
          inventory.circulation.state(),
          district.state(),
          inventory.resources().Money,
          account.portfolio().Money,
        );
        expect(held).toBeCloseTo(issued, 9);
      }
    } finally {
      dispose();
    }
  });
});
