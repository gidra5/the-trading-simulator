import { createRoot, createSignal } from "solid-js";
import { expect, test } from "vitest";
import { createActor } from "../src/economy/actor";
import { createAccount } from "../src/economy/account";
import { createInventory, Resource } from "../src/economy/inventory";
import { createMarketState, type MarketState } from "../src/market";
import { progressionGraph, ProgressionMetric, ProgressionNode, type ProgressionMetrics } from "../src/progression/data";
import type { ProgressionState } from "../src/progression/interface";
import { createSimulationTimeState } from "../src/simulation/time";

const createTestMarket = (time: ReturnType<typeof createSimulationTimeState>) =>
  createMarketState({
    time: time.time,
    deltaSnapshotInterval: () => 100,
    histogramFanout: () => 5,
    histogramPriceReference: () => 1,
    orderBookFanout: () => 5,
    orderBookLevels: () => 5,
  });

const addBuyLiquidity = (market: MarketState, size = 1): void => {
  market.makeOrder("buy", { price: 0.5, size });
};

const addSellLiquidity = (market: MarketState, size = 1): void => {
  market.makeOrder("sell", { price: 1, size });
};

const createTestAccount = (options?: { completedNodes?: ProgressionNode[]; feeRate?: number; interest?: number }) => {
  return createRoot(() => {
    const time = createSimulationTimeState();
    const market = createTestMarket(time);
    const { progression, setNodeComplete } = createTestProgression(options?.completedNodes);
    const inventory = createInventory();
    inventory.addResource(Resource.Money, 100);
    const account = createAccount({
      inventory,
      progression,
      market,
      time,
      debtCapitalizationRate: () => options?.interest ?? 0,
      feeRate: () => options?.feeRate ?? 0,
      maintenanceMargin: () => 0.05,
    });

    return { account, inventory, market, progression, setNodeComplete, time };
  });
};

function expectFunded({ account, inventory }: ReturnType<typeof createTestAccount>) {
  const { Money, Stock } = account.portfolio();
  const exchange = account.exchangeBalances();
  expect(exchange.Money).toBe(inventory.circulation.balance("exchange"));
  expect(inventory.resources().Money + Math.max(0, Money) + exchange.Money).toBeCloseTo(100_100, 8);
  expect(exchange.Stock + Math.max(0, Stock)).toBeCloseTo(100_000, 8);
}

test("deposits, maker fills, sale profits, permits and withdrawals settle against actual balances", () => {
  const game = createTestAccount({ completedNodes: [ProgressionNode.TradingAdvanced], feeRate: 0.01 });
  const { account, inventory, market } = game;
  expect(account.addMoney(101)).toBe(false);
  expect(account.addMoney(Number.NaN)).toBe(false);
  expect(account.addMoney(50)).toBe(true);
  expect(inventory.resources().Money).toBe(50);
  account.placeLimitOrder("buy", 2, 3, "gtc");
  expectFunded(game);
  market.takeOrder("sell", 1);
  expect(account.exchangeBalances()).toEqual({ Stock: 99_999, Money: 100_002.02 });
  expectFunded(game);
  market.takeOrder("sell", 2);
  expectFunded(game);
  market.makeOrder("buy", { price: 8, size: 3 });
  account.placeMarketOrder("sell", 3);
  expect(account.profit()).toBeCloseTo(17.7);
  expect(account.fees()).toBeCloseTo(0.3);
  expect(account.exchangeBalances().Money).toBeCloseTo(99_982.3);
  expectFunded(game);
  expect(account.buySlots(false)).toBe(true);
  expect(account.exchangeBalances().Money).toBeCloseTo(99_992.3);
  expect(account.addMoney(-account.withdrawable())).toBe(true);
  expect(inventory.resources().Money).toBeCloseTo(107.7);
  expect(account.portfolio().Money).toBe(0);
  expectFunded(game);
});

test("pending orders cannot pledge the same exchange cash or issued shares twice", () => {
  const game = createTestAccount({ completedNodes: [ProgressionNode.TradingAdvanced] });
  const { account, market } = game;
  account.addMoney(50);
  account.placeLimitOrder("buy", 0.0001, 99_999, "gtc");
  expect(account.quote("buy", 2, 0.0001, "gtc").issue).toBe("float");
  expectFunded(game);
  account.cancelActiveOrder(account.activeOrders()[0]);
  market.makeOrder("sell", { price: 1, size: 3 });
  account.placeMarketOrder("buy", 3);
  account.placeLimitOrder("sell", 60_000, 1, "gtc");
  expect(account.quote("sell", 1, 60_000, "gtc").issue).toBe("liquidity");
  expectFunded(game);
  account.cancelActiveOrder(account.activeOrders()[0]);
  const bid = market.makeOrder("buy", { price: 110_000, size: 1 });
  expect(account.placeMarketOrder("sell", 1)).toBeNull();
  expect(market.hasOrder(bid.order.id)).toBe(true);
  expectFunded(game);
});

test("margin losses remain debt until an actual deposit repays the exchange", () => {
  const game = createTestAccount({ completedNodes: [ProgressionNode.TradingLeverage], interest: 0.1 });
  const { account, market, time } = game;
  market.makeOrder("buy", { price: 0.6, size: 1 });
  const bid = market.makeOrder("buy", { price: 1.99, size: 1 });
  market.makeOrder("sell", { price: 2, size: 1 });
  account.addMoney(1);
  account.placeMarketOrder("buy", 1);
  expect(account.portfolio().Money).toBe(-1);
  expect(account.exchangeBalances().Money).toBe(100_001);
  time.advance(60_000);
  expect(account.portfolio().Money).toBeCloseTo(-1.1);
  expectFunded(game);
  market.cancelOrder(bid.order.id);
  expect(account.portfolio().Stock).toBe(0);
  expect(account.portfolio().Money).toBeCloseTo(-0.5);
  expect(account.addMoney(-0.01)).toBe(false);
  expectFunded(game);
  account.addMoney(1);
  expect(account.withdrawable()).toBeCloseTo(0.5);
  expect(account.exchangeBalances().Money).toBeCloseTo(100_001.5);
  expectFunded(game);
});

test("a short pays borrowing charges in cash and returns the original number of shares", () => {
  const game = createTestAccount({ completedNodes: [ProgressionNode.TradingLeverage], interest: 0.1 });
  const { account, market, time } = game;
  account.addMoney(3);
  market.makeOrder("buy", { price: 1, size: 5 });
  market.makeOrder("sell", { price: 1.01, size: 5 });
  account.placeMarketOrder("sell", 2);
  time.advance(60_000);
  expect(account.portfolio().Stock).toBe(-2);
  expect(account.fees()).toBeCloseTo(0.202);
  expect(account.withdrawable()).toBe(0);
  expectFunded(game);
  account.placeMarketOrder("buy", 2);
  expect(account.portfolio().Stock).toBe(0);
  expect(account.profit()).toBeCloseTo(-0.222);
  expectFunded(game);
});

const createTestProgression = (completedNodes: ProgressionNode[] = []) => {
  const [completed, setCompleted] = createSignal(new Set(completedNodes));
  const [metrics, setMetrics] = createSignal<ProgressionMetrics>({
    [ProgressionMetric.Handwork]: 0,
    [ProgressionMetric.LeveragedTime]: 0,
    [ProgressionMetric.Trades]: 0,
  });
  const setNodeComplete = (node: ProgressionNode, isComplete: boolean): void => {
    setCompleted((current) => {
      const next = new Set(current);
      if (isComplete) next.add(node);
      else next.delete(node);
      return next;
    });
  };
  const progression = {
    graph: progressionGraph,
    price: (node) => progressionGraph[node].prices,
    frontier: () => [],
    metrics,
    scheduler: {
      nodes: () => [],
      getNodeOrder: () => undefined,
      move: () => {},
      scheduleFirst: () => {},
      scheduleLast: () => {},
      toggle: () => {},
    },
    addMetric: (metric, value) => setMetrics((current) => ({ ...current, [metric]: current[metric] + value })),
    advanceFrontier: (node) => setNodeComplete(node, true),
    getStatus: (node) => (completed().has(node) ? "complete" : "inaccessible"),
    isComplete: (node) => completed().has(node),
  } satisfies ProgressionState;

  return { progression, setNodeComplete };
};

test("actor progression spends inventory money", () => {
  const actor = createRoot(() => {
    const time = createSimulationTimeState();
    const market = createTestMarket(time);
    addSellLiquidity(market);

    return createActor({
      name: "Test",
      market,
      time,
      progressionGraph,
      debtCapitalizationRate: () => 0,
      feeRate: () => 0,
      maintenanceMargin: () => 0.05,
      needs: {
        base: () => ({ Food: 100, Sleep: 100, Health: 100, Stress: 100 }),
        decayRates: () => ({ Food: 0, Sleep: 0, Health: 0, Stress: 0 }),
        thresholds: () => ({
          Food: [1, 0.95, 0.7, 0.35],
          Sleep: [1, 0.95, 0.7, 0.35],
          Health: [1, 0.95, 0.7, 0.35],
          Stress: [1, 0.95, 0.7, 0.35],
        }),
      },
    });
  });

  const handworkPrice = progressionGraph[ProgressionNode.Handwork].prices[Resource.Money]!;
  actor.inventory.addResource(Resource.Money, handworkPrice);
  actor.progression.addMetric(ProgressionMetric.Handwork, 3);

  expect(actor.progression.metrics().Handwork).toBe(3);
  expect(actor.inventory.resources().Money).toBe(handworkPrice);

  actor.progression.advanceFrontier(ProgressionNode.Handwork);

  expect(actor.account.netWorth()).toBe(0);
  expect(actor.inventory.resources().Money).toBe(0);
});

test("account cannot borrow before debt is enabled", () => {
  const { account, market } = createTestAccount();
  addSellLiquidity(market);

  account.placeMarketOrder("buy", 1);

  expect(account.portfolio().Money).toBe(0);
  expect(account.portfolio().Stock).toBe(0);
});

test("account can borrow after debt is enabled", () => {
  const { account, market } = createTestAccount({ completedNodes: [ProgressionNode.TradingLeverage] });
  addSellLiquidity(market);
  account.addMoney(0.5);

  account.placeMarketOrder("buy", 1);

  expect(account.portfolio().Money).toBeLessThan(0);
  expect(account.portfolio().Stock).toBe(1);
});

test("account only tracks order history after journaling is enabled", () => {
  const { account, market, progression, setNodeComplete } = createTestAccount();
  addSellLiquidity(market, 2);
  account.addMoney(3);

  account.placeMarketOrder("buy", 1);
  setNodeComplete(ProgressionNode.Journaling, true);
  account.placeMarketOrder("buy", 1);

  expect(progression.metrics().Trades).toBe(2);
  expect(account.orderHistory()).toHaveLength(1);
  expect(account.orderHistory()[0]?.kind).toBe("filled");
});

test("account only places limit orders after advanced trading is enabled", () => {
  const { account, setNodeComplete } = createTestAccount();
  account.addMoney(2);

  account.placeLimitOrder("buy", 0.5, 1, "gtc");
  setNodeComplete(ProgressionNode.TradingAdvanced, true);
  account.placeLimitOrder("buy", 0.5, 1, "gtc");

  expect(account.activeOrders()).toHaveLength(1);
});

test("account only tracks liquidation history after liquidation journaling is enabled", () => {
  const { account, market, setNodeComplete, time } = createTestAccount({
    completedNodes: [ProgressionNode.TradingLeverage],
  });
  market.makeOrder("buy", { price: 0.8, size: 2 });
  addSellLiquidity(market, 2);
  account.addMoney(0.5);
  account.placeMarketOrder("buy", 1);
  setNodeComplete(ProgressionNode.TradingLeverage, false);
  time.advance(1);

  expect(account.orderHistory().filter((entry) => entry.kind === "liquidation")).toHaveLength(0);

  account.addMoney(0.2);
  setNodeComplete(ProgressionNode.TradingLeverage, true);
  account.placeMarketOrder("buy", 1);
  setNodeComplete(ProgressionNode.LiquidationJournaling, true);
  setNodeComplete(ProgressionNode.TradingLeverage, false);
  time.advance(1);

  expect(account.orderHistory().filter((entry) => entry.kind === "liquidation")).toHaveLength(1);
});

test("cash and shares reserved by resting orders cannot be spent twice or withdrawn", () => {
  const { account, market } = createTestAccount({ completedNodes: [ProgressionNode.TradingAdvanced], feeRate: 0.01 });
  account.addMoney(10.1);
  account.placeLimitOrder("buy", 1, 10, "gtc");
  expect(account.withdrawable()).toBeCloseTo(0);
  expect(account.addMoney(-1)).toBe(false);
  expect(account.quote("buy", 1, 1, "gtc").issue).toBe("cash");
  market.takeOrder("sell", 4);
  expect(account.portfolio().Stock).toBe(4);
  expect(account.activeOrders()[0].size).toBe(6);
  expect(account.withdrawable()).toBeCloseTo(0);
  expect(account.placeMarketOrder("sell", 2)).toBeNull();
  account.cancelActiveOrder(account.activeOrders()[0]);
  expect(account.withdrawable()).toBeCloseTo(6.06);
  account.placeLimitOrder("sell", 1, 4, "gtc");
  expect(account.quote("sell", 1, 1, "gtc").issue).toBe("shares");
  market.takeOrder("buy", 4);
  expect(account.fees()).toBeCloseTo(0.08);
  expect(account.portfolio().Stock).toBe(0);
  expect(account.profit()).toBeCloseTo(-0.08);
  expect(account.addMoney(-account.withdrawable())).toBe(true);
  expect(account.profit()).toBeCloseTo(-0.08);
});

test("fee-inclusive previews reject unaffordable purchases and quote partial liquidity", () => {
  const { account, market } = createTestAccount({ feeRate: 0.01 });
  addSellLiquidity(market, 2);
  market.makeOrder("sell", { price: 2, size: 1 });
  account.addMoney(4);
  expect(account.quote("buy", 4, null, "gtc")).toMatchObject({ size: 3, total: 4.04, fee: 0.04, issue: "cash" });
  expect(account.placeMarketOrder("buy", 3)).toBeNull();
  account.addMoney(1);
  expect(account.placeMarketOrder("buy", 4)?.fulfilled).toBe(3);
  expect(account.portfolio().Money).toBeCloseTo(0.96);
  expect(account.quote("buy", 4, null, "gtc").issue).toBe("empty");
});

test("restoring an open order restores its single subscription, P&L and reservations", () => {
  const { account, market } = createTestAccount({ completedNodes: [ProgressionNode.TradingAdvanced] });
  account.addMoney(4);
  account.placeLimitOrder("buy", 1, 3, "gtc");
  const a = account.snapshot();
  const m = market.snapshot();
  market.takeOrder("sell", 2);
  market.restore(m);
  account.restore(a);
  expect(account.withdrawable()).toBe(1);
  market.takeOrder("sell", 3);
  expect(account.portfolio()).toEqual({ Stock: 3, Money: 1 });
  expect(account.activeOrders()).toEqual([]);
  expect(account.netDeposits()).toBe(4);
});
test("margin needs collateral and short-sale proceeds stay locked until covered", () => {
  const { account, market, time, progression } = createTestAccount({
    completedNodes: [ProgressionNode.TradingLeverage],
  });
  addBuyLiquidity(market, 20);
  market.makeOrder("sell", { price: 0.51, size: 20 });
  expect(account.placeMarketOrder("sell", 1)).toBeNull();
  account.addMoney(1);
  expect(account.placeMarketOrder("sell", 5)).toBeNull();
  expect(account.placeMarketOrder("sell", 3)?.fulfilled).toBe(3);
  expect(account.withdrawable()).toBe(0);
  expect(account.addMoney(-1)).toBe(false);
  time.advance(5);
  account.addMoney(1);
  time.advance(10);
  expect(progression.metrics().LeveragedTime).toBe(15);
  account.placeMarketOrder("buy", 3);
  expect(account.withdrawable()).toBeCloseTo(1.97);
});

test("a falling bid liquidates a leveraged long before the ask moves", () => {
  const { account, market } = createTestAccount({
    completedNodes: [ProgressionNode.TradingLeverage, ProgressionNode.LiquidationJournaling],
  });
  addSellLiquidity(market, 2);
  addBuyLiquidity(market, 2);
  const best = market.makeOrder("buy", { price: 0.99, size: 2 });
  account.addMoney(0.5);
  account.placeMarketOrder("buy", 1);
  expect(account.portfolio().Stock).toBe(1);
  market.cancelOrder(best.order.id);
  expect(account.portfolio()).toEqual({ Stock: 0, Money: 0 });
  expect(account.orderHistory()[0].kind).toBe("liquidation");
  expect(account.lastExit()).toEqual({ kind: "liquidation", size: 1, price: 0.5 });
});

test("advanced exit plans persist and complete partial sales when liquidity returns", () => {
  const { account, market, time } = createTestAccount({
    completedNodes: [ProgressionNode.TradingAdvanced, ProgressionNode.Journaling],
  });
  account.addMoney(5);
  addSellLiquidity(market, 3);
  const bid = market.makeOrder("buy", { price: 0.99, size: 3 });
  account.placeMarketOrder("buy", 3);
  account.watchPosition(5, false);
  expect(account.quote("sell", 1, 2, "gtc").issue).toBe("plan");
  const saved = account.snapshot();
  account.watchPosition(null, false);
  account.restore(saved);
  time.advance(10);
  expect(account.portfolio().Stock).toBe(3);
  market.cancelOrder(bid.order.id);
  market.makeOrder("buy", { price: 1.1, size: 1 });
  time.advance(10);
  expect(account.portfolio().Stock).toBe(2);
  expect(account.exitPlan()?.triggered).toBe("target");
  market.makeOrder("buy", { price: 1, size: 2 });
  time.advance(10);
  expect(account.portfolio().Stock).toBe(0);
  expect(account.profit()).toBeCloseTo(0.1);
  expect(account.exitPlan()).toBeNull();
  expect(account.orderHistory()[0].kind).toBe("target");
});

test("exit plans close a short on an adverse move and cancel on a manual close", () => {
  const { account, market, time } = createTestAccount({
    completedNodes: [ProgressionNode.TradingAdvanced, ProgressionNode.TradingLeverage, ProgressionNode.Journaling],
  });
  account.addMoney(5);
  market.makeOrder("buy", { price: 1, size: 6 });
  const ask = market.makeOrder("sell", { price: 1.01, size: 4 });
  account.placeMarketOrder("sell", 2);
  account.watchPosition(5, false);
  account.placeMarketOrder("buy", 2);
  expect(account.exitPlan()).toBeNull();
  account.placeMarketOrder("sell", 2);
  account.watchPosition(5, false);
  market.cancelOrder(ask.order.id);
  market.makeOrder("sell", { price: 1.1, size: 4 });
  time.advance(10);
  expect(account.portfolio().Stock).toBe(0);
  expect(account.orderHistory()[0].kind).toBe("stop");
});
