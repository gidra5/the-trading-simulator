import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { validBrokerage, validRecurring } from "../src/economy/account";
import { validCirculation } from "../src/economy/circulation";
import { Resource } from "../src/economy/inventory";
import { ProgressionMetric, ProgressionNode } from "../src/progression/data";
import { createGame } from "../src/routes/game/createGame";

const trader = () =>
  createRoot(() => {
    const game = createGame();
    game.settings.setSeed(42);
    const { inventory, progression, account } = game.actor;
    inventory.addResource(Resource.Money, 500);
    progression.addMetric(ProgressionMetric.Handwork, 10);
    progression.advanceFrontier(ProgressionNode.Trading);
    progression.addMetric(ProgressionMetric.Trades, 10);
    progression.advanceFrontier(ProgressionNode.Journaling);
    progression.advanceFrontier(ProgressionNode.TradingAdvanced);
    progression.advanceFrontier(ProgressionNode.TradingLeverage);
    account.addMoney(100);
    return { game, account, inventory, market: game.market, time: game.time };
  });

test("post-only rejects touches and IOC sweeps only qualifying depth with no free slots", () => {
  const { account, market } = trader();
  market.makeOrder("sell", { price: 2, size: 3 });
  market.makeOrder("sell", { price: 3, size: 5 });
  expect(account.quote("buy", 1, 2, "postOnly").issue).toBe("cross");
  expect(account.placeLimitOrder("buy", 3, 1, "postOnly")).toBeNull();
  account.placeLimitOrder("buy", 1, 1, "postOnly");
  account.placeLimitOrder("buy", 1.5, 1, "gtc");
  expect(account.quote("sell", 1, 1.5, "postOnly").issue).toBe("cross");
  expect(account.quote("buy", 10, 2, "ioc")).toMatchObject({ size: 3, issue: null });
  const result = account.placeLimitOrder("buy", 2, 10, "ioc")!;
  expect(result).toMatchObject({ fulfilled: 3, cost: 6, order: { size: 0 } });
  expect(market.hasOrder(result.order.id)).toBe(false);
  expect(account.activeOrders()).toHaveLength(2);
  expect(account.orderHistory()[0]).toMatchObject({ kind: "canceled", size: 7 });
  expect(market.orderBook().sell.at(-1)?.price).toBe(3);
  expect(account.portfolio().Money).toBeCloseTo(93.9994);
  expect(account.placeLimitOrder("buy", 2, 4, "ioc")?.fulfilled).toBe(0);
  expect(account.orderHistory()[0]).toMatchObject({ kind: "canceled", size: 4 });
  expect(account.activeOrders()).toHaveLength(2);
});

test("ladders check combined capacity, reserves and self-trades before any mutation", () => {
  const { account, market } = trader();
  for (const steps of [1, 2.1, 3, 6]) expect(account.placeLadderOrder("buy", 1, 2, 6, steps)).toBeNull();
  expect(account.quoteLadder("buy", 1, 2, 70, 2).issue).toBe("cash");
  expect(account.quoteLadder("sell", 1, 2, 1, 2).issue).toBe("shares");
  expect(account.activeOrders()).toEqual([]);
  account.buySlots(false);
  account.placeLadderOrder("buy", 1, 2, 6, 3);
  expect(account.activeOrders().map((o) => [o.price, o.size])).toEqual([
    [1, 2],
    [1.5, 2],
    [2, 2],
  ]);
  expect(account.withdrawable()).toBeCloseTo(90 - 9.0009);
  for (const order of account.activeOrders()) account.cancelActiveOrder(order);
  market.makeOrder("sell", { price: 3, size: 5 });
  account.placeMarketOrder("buy", 5);
  account.placeLimitOrder("sell", 4, 2, "postOnly");
  market.makeOrder("sell", { price: 2, size: 1 });
  const before = market.snapshot();
  expect(account.placeLadderOrder("buy", 2, 4, 2, 2)).toBeNull();
  expect(market.snapshot()).toEqual(before);
  expect(account.portfolio().Stock).toBe(5);
  account.cancelActiveOrder(account.activeOrders()[0]);
  expect(account.quoteLadder("buy", 2, 4, 2, 2).total).toBeCloseTo(6.0006);
  account.placeLadderOrder("buy", 2, 4, 2, 2);
  expect(account.portfolio().Stock).toBe(6);
  expect(account.activeOrders()).toMatchObject([{ price: 4, size: 1 }]);
});

test.each(["buy", "sell"] as const)(
  "a trailing %s position locks a favorable move beyond the original bracket",
  (side) => {
    const { account, market, time } = trader();
    const long = side === "buy";
    market.makeOrder(long ? "sell" : "buy", { price: 10, size: 2 });
    account.placeMarketOrder(side, 2);
    market.makeOrder(side, { price: 10, size: 2 });
    account.watchPosition(5, true);
    const level = market.makeOrder(side, { price: long ? 12 : 8, size: 2 });
    time.advance(1);
    expect(long ? account.exitPlan()?.low : account.exitPlan()?.high).toBeCloseTo(long ? 11.4 : 8.4);
    market.cancelOrder(level.order.id);
    const pullback = market.makeOrder(side, { price: long ? 11.8 : 8.2, size: 2 });
    time.advance(1);
    expect(long ? account.exitPlan()?.low : account.exitPlan()?.high).toBeCloseTo(long ? 11.4 : 8.4);
    market.cancelOrder(pullback.order.id);
    time.advance(1);
    expect(account.lastExit()?.kind).toBe("stop");
    expect(account.portfolio().Stock).toBe(0);
    expect(account.exitPlan()).toBeNull();
  },
);

test("TWAP skips low bids, sells the final fractional lot, and realizes only the sold basis", () => {
  const { account, market, time } = trader();
  market.makeOrder("sell", { price: 1, size: 5 });
  account.placeMarketOrder("buy", 5);
  const rule = { side: "sell" as const, budget: 3.5, lot: 2, limit: 2 };
  expect(account.startRecurring({ ...rule, budget: 6 })).toBe(false);
  expect(account.startRecurring(rule)).toBe(true);
  market.makeOrder("buy", { price: 1, size: 10 });
  time.advance(15000);
  expect(account.recurring()?.status).toBe("price");
  market.makeOrder("buy", { price: 2, size: 10 });
  time.advance(15000);
  expect(account.recurring()?.shares).toBe(2);
  expect(account.realized()).toBeCloseTo(1.9994);
  expect(account.unrealized()).toBeCloseTo(2.9997);
  time.advance(15000);
  expect(account.recurring()).toMatchObject({ shares: 3.5, status: "complete", checks: 3 });
  expect(account.recurring()?.spent).toBeCloseTo(6.9993);
  expect(validRecurring(account.recurring())).toBe(true);
  expect(account.portfolio().Stock).toBe(1.5);
  expect(account.realized() + account.unrealized()).toBeCloseTo(account.profit());
  expect(account.orderHistory()[0].pnl).toBeCloseTo(account.profit());
});

test("depth scrubs in both directions through partial fills, identical timestamps and compact saves", () => {
  const { market, time } = trader();
  const region = { price: [0, 4] as [number, number], priceScale: "linear" as const, resolution: 4 };
  const volumes = (at: number | null) =>
    market
      .getOrderBookHistogram(region, at)
      .filter((e) => e.size)
      .map((e) => e.size);
  market.makeOrder("buy", { price: 1, size: 5 });
  market.restore(market.compactSnapshot());
  time.advance(10);
  market.makeOrder("sell", { price: 2, size: 3 });
  market.takeOrder("sell", 2);
  time.advance(10);
  market.takeOrder("buy", 3);
  time.advance(10);
  market.takeOrder("sell", 3);
  expect(volumes(10)).toEqual([3, 3]);
  expect(volumes(25)).toEqual([3]);
  expect(volumes(-100)).toEqual([5]);
  expect(volumes(12)).toEqual([3, 3]);
  expect(volumes(31)).toEqual([]);
  expect(volumes(null)).toEqual([]);
  market.restore(market.compactSnapshot());
  expect(volumes(0)).toEqual([]);
});

test("city shocks alter flow while seeded replay, custody and currency remain consistent", () => {
  const { game, account, inventory } = trader();
  const start = structuredClone(game.snapshot());
  const run = (sentiment: number) => {
    game.restore(structuredClone(start));
    game.district.restore({ ...game.district.state(), sentiment });
    for (let i = 0; i < 20; i++) game.simulation.tick(500);
    expect(
      validBrokerage(account.snapshot(), inventory.circulation.balance("exchange"), game.simulation.snapshot()),
    ).toBe(true);
    expect(
      validCirculation(
        inventory.circulation.state(),
        game.district.state(),
        inventory.resources().Money,
        account.portfolio().Money,
      ),
    ).toBe(true);
    return game.market.orderBook().buy.map((o) => o.price);
  };
  const high = run(0.6);
  expect(run(-0.6)).not.toEqual(high);
  expect(run(0.25)).toEqual(high);
});
