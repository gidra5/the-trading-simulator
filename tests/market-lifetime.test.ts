import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { createMarketState } from "../src/market";
import { createSimulationTimeState } from "../src/simulation/time";
import { createRng } from "../src/rng";
import { createDistributions } from "../src/distributions";
import { createOrchestrator } from "../src/simulation/orchestrator";
import { createTradingSimulationState } from "../src/simulation";

const createSession = () =>
  createRoot((dispose) => {
    const time = createSimulationTimeState();
    const market = createMarketState({
      time: time.time,
      deltaSnapshotInterval: () => 100,
      histogramFanout: () => 5,
      histogramPriceReference: () => 1,
      orderBookFanout: () => 5,
      orderBookLevels: () => 5,
    });
    const distributions = createDistributions(createRng(42).sample);
    const { orchestrator, controller } = createOrchestrator({ distributions });
    const simulation = createTradingSimulationState({
      market,
      time,
      initialCapital: { Money: 100_000, Stock: 100_000 },
      eventStream: orchestrator.eventStream,
      orderPlacement: orchestrator.orderPlacement,
      cancellation: { ...orchestrator.cancellation, candidatesCount: () => 64 },
    });
    return { simulation, market, time, orchestrator, controller, dispose };
  });

test("overlapping news cannot cause self-sustaining event storms", () => {
  const { controller, orchestrator, dispose } = createSession();
  try {
    controller.setMarketModelExcitation("market-buy", "market-buy", 8);
    controller.setMarketModelExcitation("market-buy", "order-buy", 8);
    controller.setMarketModelExcitation("market-buy", "order-sell", 8);
    const { excitementDecay, excitationMatrix } = orchestrator.eventStream;
    const rates = excitationMatrix()[0];
    const decay = excitementDecay();
    expect(rates[0]).toBeGreaterThan(0);
    expect(rates.reduce((sum, rate, target) => sum + rate / decay[target], 0)).toBeCloseTo(0.76);
    controller.setMarketModelEventSetting("excitementHalfLife", "market-buy", 0);
    expect(excitationMatrix()[0][0]).toBe(0);
  } finally {
    dispose();
  }
});

test("the depth histogram still shows quotes far from the opening price", () => {
  const { market, dispose } = createSession();
  try {
    market.makeOrder("buy", { price: 0.015, size: 12 });
    market.makeOrder("sell", { price: 80, size: 6 });
    expect(market.querySideVolumeInPriceRange("buy", 0.01, 0.02)).toBe(12);
    expect(market.querySideVolumeInPriceRange("sell", 70, 90)).toBe(6);
  } finally {
    dispose();
  }
});

test("restoring same-price orders preserves their cancellation order", () => {
  const { market, simulation, dispose } = createSession();
  try {
    const orders = [1, 2, 3]
      .map((size) => ({
        ...market.makeOrder("buy", { price: 1, size }).order,
        side: "buy" as const,
        createdAt: 0,
      }))
      .reverse();
    const snapshot = simulation.snapshot();
    snapshot.ownedOrders.orders.buy = orders;
    snapshot.capital.reserved.Money = 6;
    simulation.restore(snapshot);
    expect(simulation.snapshot()).toEqual(snapshot);
  } finally {
    dispose();
  }
});

const profileMinutes = Number(process.env.MARKET_PROFILE_MINUTES);
test(
  "simulated liquidity survives a save and reload with finite quotes and consistent reserves",
  { timeout: profileMinutes ? 240_000 : 15_000 },
  () => {
    const { simulation, market, time, dispose } = createSession();
    try {
      let elapsed = 0;
      for (let i = 1; i <= (profileMinutes || 1) * 4; i++) {
        const start = performance.now();
        simulation.tick(15_000);
        elapsed += performance.now() - start;
        if (profileMinutes && ([4, 20, 60, 120, 240, 480, 960, 1920].includes(i) || i === profileMinutes * 4)) {
          const t = performance.now();
          const snapshot = { market: market.snapshot(), simulation: simulation.snapshot() };
          const save = JSON.stringify(snapshot, null, 2);
          const saveMs = performance.now() - t;
          const h = performance.now();
          const cells = market.getOrderBookRegion({
            price: [0, 1.3],
            timestamp: [time.time() - 60_000, time.time()],
            priceScale: "linear",
            resolution: [720, 450],
          });
          console.log({
            minute: i / 4,
            simulationMs: elapsed,
            saveMs,
            saveBytes: save.length,
            revision: market.revision(),
            entries: snapshot.market.orderBook.history.length,
            cells: cells.length,
            heatmapMs: performance.now() - h,
            price: market.midPrice(),
          });
        }
      }
      const saved = JSON.parse(JSON.stringify({ market: market.snapshot(), simulation: simulation.snapshot() }));
      expect(saved.market.orderBook.history.length).toBeLessThan(8192);
      const spread = market.marketPriceSpread();
      expect(spread.sell).toBeGreaterThan(0);
      expect(spread.buy).toBeGreaterThan(spread.sell);
      expect(spread.buy).toBeLessThan(Infinity);
      market.restore(saved.market);
      simulation.restore(saved.simulation);
      expect(market.marketPriceSpread()).toEqual(spread);
      simulation.tick(1_000);
      const { buy, sell } = market.orderBook();
      expect(buy.length).toBeLessThanOrEqual(1024);
      expect(sell.length).toBeLessThanOrEqual(1024);
      expect(simulation.capital.reserved.Money()).toBeCloseTo(buy.reduce((n, o) => n + o.price * o.size, 0));
      expect(simulation.capital.reserved.Stock()).toBeCloseTo(sell.reduce((n, o) => n + o.size, 0));
    } finally {
      dispose();
    }
  },
);

test("the order index follows partial fills, cancellations and restored checkpoints", () => {
  const { market, dispose } = createSession();
  try {
    const { id } = market.makeOrder("sell", { price: 2, size: 5 }).order;
    const checkpoint = market.compactSnapshot();
    expect(market.hasOrder(id, "buy")).toBe(false);
    expect(market.cancelOrder(id, "buy")).toBeNull();
    market.takeOrder("buy", 2);
    const partial = market.snapshot();
    expect(market.cancelOrder(id)).toEqual({ id, price: 2, size: 3 });
    expect(market.hasOrder(id)).toBe(false);
    const other = market.makeOrder("buy", { price: 1, size: 1 }).order;
    market.restore(checkpoint);
    expect(market.hasOrder(other.id)).toBe(false);
    expect(market.hasOrder(id, "sell")).toBe(true);
    market.takeOrder("buy", 5);
    expect(market.hasOrder(id)).toBe(false);
    market.restore(partial);
    expect(market.cancelOrder(id, "sell")?.size).toBe(3);
  } finally {
    dispose();
  }
});
