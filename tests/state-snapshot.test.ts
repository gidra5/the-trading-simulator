import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { createMarketState } from "../src/market";
import { createSimulationTimeState } from "../src/simulation/time";

const createTestMarket = () =>
  createRoot(() => {
    const time = createSimulationTimeState();
    const market = createMarketState({
      time: time.time,
      deltaSnapshotInterval: () => 2,
      histogramFanout: () => 5,
      histogramPriceReference: () => 1,
      orderBookFanout: () => 2,
      orderBookLevels: () => 2,
    });

    return { market, time };
  });

test("market snapshot restores order history and next order id", () => {
  const { market, time } = createTestMarket();

  time.advance(100);
  market.makeOrder("buy", { price: 0.9, size: 10 });
  time.advance(100);
  market.makeOrder("sell", { price: 1.1, size: 5 });

  const snapshot = market.snapshot();
  const orderBook = structuredClone(market.orderBook());
  const stats = market.getOrderBookHistoryStats();

  market.takeOrder("sell", 4);
  market.makeOrder("buy", { price: 0.8, size: 1 });
  expect(market.orderBook()).not.toEqual(orderBook);

  market.restore(snapshot);

  expect(market.orderBook()).toEqual(orderBook);
  expect(market.getOrderBookHistoryStats().revision).toBe(stats.revision);
  expect(market.makeOrder("buy", { price: 0.7, size: 1 }).order.id).toBe(snapshot.nextOrderId);
});

test("market restore does not replay restored order changes to subscribers", () => {
  const source = createTestMarket();

  source.time.advance(100);
  const result = source.market.makeOrder("buy", { price: 0.9, size: 10 });
  const snapshot = source.market.snapshot();

  const target = createTestMarket();
  const changes: ReturnType<typeof target.market.latestOrderBookChange>["changes"] = [];
  target.market.subscribeToOrder(result.order.id, (change) => changes.push(change));

  target.market.restore(snapshot);

  expect(changes).toEqual([]);
  expect(target.market.orderBook()).toEqual(source.market.orderBook());
});

test("rolling history preserves old resting orders, fills, and a reconstructible quote window", () => {
  const { market, time } = createTestMarket();
  const bid = market.makeOrder("buy", { price: 0.9, size: 100 }).order;
  market.makeOrder("sell", { price: 1.1, size: 5 });
  for (let i = 0; i < 6_200; i++) {
    time.advance(5);
    const order = market.makeOrder("buy", { price: 0.7, size: 1 }).order;
    market.cancelOrder(order.id);
  }

  market.takeOrder("sell", 3);
  const snapshot = market.snapshot();
  const { checkpoint, history } = snapshot.orderBook;
  expect(history.length).toBeLessThan(8192);
  expect(checkpoint.revision).toBeGreaterThan(0);
  expect(market.reconstruct(checkpoint.revision - 1)).toBeNull();
  expect(market.reconstruct(checkpoint.revision)).toEqual(checkpoint.orderBook);
  expect(market.reconstruct(market.revision())).toEqual(market.orderBook());
  expect(market.priceHistory()[0].timestamp).toBe(checkpoint.timestamp);
  expect(market.priceHistoryCandle(checkpoint.timestamp, time.time(), "mid").close).toBe(1);

  const loaded = createTestMarket().market;
  loaded.restore(JSON.parse(JSON.stringify(snapshot)));
  expect(loaded.orderBook()).toEqual(market.orderBook());
  expect(loaded.querySideVolumeInPriceRange("buy", 0.5, 1)).toBe(97);
  expect(loaded.cancelOrder(bid.id)?.size).toBe(97);
  expect(loaded.querySideVolumeInPriceRange("buy", 0.5, 1)).toBe(0);
  loaded.restore(snapshot);
  expect(loaded.querySideVolumeInPriceRange("buy", 0.5, 1)).toBe(97);
  expect(loaded.revision()).toBe(market.revision());
});

test("heatmap samples resting volume, partial fills and cancellations at column boundaries", () => {
  const { market, time } = createTestMarket();
  const order = market.makeOrder("buy", { price: 0.9, size: 10 }).order;
  time.advance(15);
  market.takeOrder("sell", 4);
  time.advance(10);
  market.cancelOrder(order.id);
  time.advance(5);
  const cells = market.getOrderBookRegion({
    timestamp: [0, 30],
    price: [0, 2],
    priceScale: "linear",
    resolution: [3, 10],
  });
  expect(cells.filter((cell) => cell.size)).toEqual([
    { x: 0, y: 4, size: 10 },
    { x: 1, y: 4, size: 6 },
  ]);
});
