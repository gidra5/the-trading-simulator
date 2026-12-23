import { afterAll, expect, test, vi } from "vitest";
import { batch, createRoot } from "solid-js";
import type { MarketState } from "../src/market/index";

const loadMarket = async (): Promise<MarketState> => {
  vi.restoreAllMocks();
  vi.resetModules();

  const [{ createMarketState }, { createSimulationTimeState }] = await Promise.all([
    import("../src/market/index"),
    import("../src/simulation/time"),
  ]);
  const clock = createSimulationTimeState();
  return createRoot(() =>
    createMarketState({
      time: clock.time,
      deltaSnapshotInterval: () => 100,
      histogramFanout: () => 5,
      histogramPriceReference: () => 1,
      orderBookFanout: () => 5,
      orderBookLevels: () => 5,
    }),
  );
};

afterAll(() => {
  vi.restoreAllMocks();
});

test("subscribeToOrder notifies for matching order changes until unsubscribed", async () => {
  const market = await loadMarket();
  const result = market.makeOrder("buy", { price: 0.5, size: 10 });
  const changes: ReturnType<typeof market.latestOrderBookChange>["changes"] = [];
  const unsubscribe = market.subscribeToOrder(result.order.id, (change) => changes.push(change));

  market.cancelOrder(result.order.id, "buy");
  expect(changes).toHaveLength(1);
  expect(changes[0]?.kind).toBe("remove");
  expect(changes[0]?.order.id).toBe(result.order.id);

  unsubscribe();
  market.makeOrder("buy", { price: 0.5, size: 10 });
  expect(changes).toHaveLength(1);
});

test("equal-price fills follow time priority and notify owners for every batched trade", async () => {
  const market = await loadMarket();
  const older = market.makeOrder("sell", { price: 1, size: 3 }).order;
  const newer = market.makeOrder("sell", { price: 1, size: 4 }).order;
  const fills: number[] = [];
  market.subscribeToOrder(older.id, (change) => fills.push(change.order.size));
  batch(() => {
    market.takeOrder("buy", 2);
    market.takeOrder("buy", 1);
  });
  expect(fills).toEqual([1, 1]);
  expect(market.orderBook().sell).toEqual([newer]);
  expect(market.querySideVolumeInPriceRange("sell", 0.5, 2)).toBe(4);
});
