import { createRoot, createSignal } from "solid-js";
import { expect, test } from "vitest";
import { createMarketState } from "../src/market";
import { createTradingSimulationState } from "../src/simulation";
import { createSimulationCapitalState } from "../src/simulation/capital";
import { createSimulationTimeState } from "../src/simulation/time";
import type { SimulationEventType } from "../src/simulation/types";

const eventIndex = (eventType: SimulationEventType): number =>
  ["market-buy", "market-sell", "order-buy", "order-sell", "cancel-buy", "cancel-sell"].indexOf(eventType);

test("city market makers reserve externally funded stock and cash without issuing either asset", () =>
  createRoot((dispose) => {
    const [balances, settle] = createSignal({ Stock: 4, Money: 7 });
    const capital = createSimulationCapitalState(balances);
    const order = { id: 5, side: "sell", price: 2, size: 3, createdAt: 0 } as const;
    capital.reserveLimitOrder(order);
    expect(capital.limitOrderSize("sell", 2, 30)).toBe(1);
    capital.addTotalCapital({ Stock: 50, Money: 50 });
    capital.applyOwnedOrderChange({ kind: "remove", side: "sell", order });
    capital.applySimulatedMarketFill("buy", 3, 6);
    expect(capital.snapshot()).toEqual({ total: balances(), reserved: { Stock: 0, Money: 0 } });
    const previous = capital.snapshot();
    settle({ Stock: 1, Money: 13 });
    capital.restore(previous);
    expect(capital.limitOrderSize("buy", 2, 30)).toBe(6.5);
    expect(capital.free.Stock()).toBe(1);
    expect(capital.snapshot().total).toEqual({ Stock: 1, Money: 13 });
    dispose();
  }));

const createTestMarket = (time: ReturnType<typeof createSimulationTimeState>) => {
  const market = createMarketState({
    time: time.time,
    deltaSnapshotInterval: () => 100,
    histogramFanout: () => 5,
    histogramPriceReference: () => 1,
    orderBookFanout: () => 5,
    orderBookLevels: () => 5,
  });

  market.makeOrder("buy", { price: 1, size: 100 });
  market.makeOrder("sell", { price: 2, size: 100 });
  return market;
};

const createTestSimulation = (eventType: SimulationEventType, sampleOrderSize = 10) =>
  createRoot((dispose) => {
    let currentEventType = eventType;
    let currentSampleOrderSize = sampleOrderSize;
    let currentBernoulliFloor = 0;
    const time = createSimulationTimeState();
    const market = createTestMarket(time);
    const simulation = createTradingSimulationState({
      cancellation: {
        candidatesCount: () => 0,
        sampleOrderIndex: () => 0,
      },
      eventStream: {
        applyMarketParameterEvents: () => undefined,
        baselineActivity: () => [],
        excitationMatrix: () => [],
        excitementDecay: () => [],
        distributions: {
          sampleMultivariateHawkesProcessEventTypes: (_baseline, _matrix, _decay, _dt, _interest, onEvent) => {
            onEvent(eventIndex(currentEventType), 0);
          },
        },
      },
      initialCapital: { Money: 5, Stock: 5 },
      market,
      orderPlacement: {
        distributions: {
          sampleBernoulli: (probability) => probability > currentBernoulliFloor,
          sampleTruncatedExponential: () => 0,
        },
        inSpread: {
          max: () => 0,
          halfRateSize: () => 1,
          mean: () => 1,
        },
        sampleOrderDistance: () => 0,
        sampleOrderSize: () => currentSampleOrderSize,
      },
      time,
    });

    return {
      dispose,
      market,
      setBernoulliFloor: (next: number) => (currentBernoulliFloor = next),
      setEventType: (next: SimulationEventType) => (currentEventType = next),
      setSampleOrderSize: (next: number) => (currentSampleOrderSize = next),
      simulation,
    };
  });

test("simulated limit orders reserve only available capital", () => {
  const state = createTestSimulation("order-buy");

  try {
    state.simulation.tick(1);
    state.simulation.tick(1);

    expect(state.simulation.ownedOrders().buy).toHaveLength(1);
    expect(state.simulation.ownedOrders().buy[0]?.size).toBe(5);
    expect(state.simulation.capital.reserved.Money()).toBe(5);
    expect(state.simulation.capital.free.Money()).toBe(0);
  } finally {
    state.dispose();
  }
});

test("simulated cancels recover reserved capital", () => {
  const state = createTestSimulation("order-buy");

  try {
    state.simulation.tick(1);
    state.setEventType("cancel-buy");
    state.simulation.tick(1);

    expect(state.simulation.ownedOrders().buy).toHaveLength(0);
    expect(state.simulation.capital.reserved.Money()).toBe(0);
    expect(state.simulation.capital.free.Money()).toBe(5);
  } finally {
    state.dispose();
  }
});

test("simulated cancellation probability follows reserved capital fraction", () => {
  const state = createTestSimulation("order-buy", 2);

  try {
    state.simulation.tick(1);
    expect(state.simulation.capital.reservedFraction("buy")).toBe(0.4);

    state.setEventType("cancel-buy");
    state.setBernoulliFloor(0.6);
    state.simulation.tick(1);

    expect(state.simulation.ownedOrders().buy).toHaveLength(1);
    expect(state.simulation.capital.reserved.Money()).toBe(2);

    state.setBernoulliFloor(0.3);
    state.simulation.tick(1);

    expect(state.simulation.ownedOrders().buy).toHaveLength(0);
    expect(state.simulation.capital.reserved.Money()).toBe(0);
  } finally {
    state.dispose();
  }
});

test("external trades change total simulated market capital", () => {
  const state = createTestSimulation("order-sell");

  try {
    state.simulation.tick(1);
    // Remove the older test quote at the same price so the simulated maker is first.
    state.market.cancelOrder(state.market.orderBook().sell.at(-1)!.id, "sell");
    state.market.takeOrder("buy", 2);

    expect(state.simulation.capital.total.Money()).toBe(9);
    expect(state.simulation.capital.total.Stock()).toBe(3);
    expect(state.simulation.capital.reserved.Stock()).toBe(3);
  } finally {
    state.dispose();
  }
});

test("simulated market trades conserve total simulated market capital", () => {
  const state = createTestSimulation("order-sell", 5);

  try {
    state.simulation.tick(1);
    state.market.cancelOrder(state.market.orderBook().sell.at(-1)!.id, "sell");

    state.setEventType("market-buy");
    state.setSampleOrderSize(2);
    state.simulation.tick(1);

    expect(state.simulation.capital.total.Money()).toBe(5);
    expect(state.simulation.capital.total.Stock()).toBe(5);
    expect(state.simulation.capital.reserved.Stock()).toBe(3);
  } finally {
    state.dispose();
  }
});
