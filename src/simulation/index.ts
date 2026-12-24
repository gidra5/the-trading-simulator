import { type Accessor } from "solid-js";
import type { Distributions } from "../distributions";
import { type MarketState, type OrderSide } from "../market/index";
import { assert, binarySearchIndex } from "../utils";
import {
  createSimulationCapitalState,
  type SimulationCapitalPair,
  type SimulationCapitalSnapshot,
  type SimulationCapitalState,
} from "./capital";
import { createCancellationState } from "./cancellation";
import { createOrderPlacementState, type SimulationOrderPlacementOptions } from "./orderPlacement";
import { type SimulationTimeState } from "./time";
import {
  freightActivity,
  eventVector,
  simulationEventTypes as events,
  type RestingOrder,
  type SimulationEventType,
} from "./types";
import type { OrderBookChange } from "../market/orderBook";

export {
  defaultMarketModelSettings,
  simulationTickTime,
  type MarketModelSettings,
  type MarketEventSetting,
  type OrderPriceDistribution,
  type OrderSelectionDistribution,
  type OrderSizeDistribution,
  type SimulationEventType,
  type SimulationExcitationMatrix,
  type SimulationEventSettingGroup,
  type SimulationEventVector,
} from "./types";

type TradingSimulationOptions = {
  market: MarketState;
  time: SimulationTimeState;
  initialCapital: SimulationCapitalPair | Accessor<SimulationCapitalPair>;
  cancellation: {
    candidatesCount: Accessor<number>;
    sampleOrderIndex: (orderCount: number) => number;
  };
  orderPlacement: Omit<SimulationOrderPlacementOptions, "capital" | "market" | "time">;
  eventStream: {
    applyMarketParameterEvents: (dt: number, capital: SimulationCapitalState) => void;
    baselineActivity: Accessor<number[]>;
    excitementDecay: Accessor<number[]>;
    excitationMatrix: Accessor<number[][]>;
    distributions: Pick<Distributions, "sampleMultivariateHawkesProcessEventTypes">;
  };
};

export type TradingSimulationSnapshot = {
  capital: SimulationCapitalSnapshot;
  ownedOrders: OwnedOrdersSnapshot;
  trendPrice: number;
  institution: -1 | 0 | 1;
  excitedInterest: number[];
};

type OwnedOrders = { buy: RestingOrder[]; sell: RestingOrder[] };
type SubscribeToOrder = MarketState["subscribeToOrder"];
type OwnedOrderChangeHandler = (change: OrderBookChange) => void;

type OwnedOrdersSnapshot = {
  orders: OwnedOrders;
};

const cloneRestingOrder = (order: RestingOrder): RestingOrder => ({ ...order });
const cloneRestingOrders = (orders: OwnedOrders): OwnedOrders => ({
  buy: orders.buy.map(cloneRestingOrder),
  sell: orders.sell.map(cloneRestingOrder),
});

const createOwnedOrders = (subscribeToOrder: SubscribeToOrder, onOwnedOrderChange: OwnedOrderChangeHandler) => {
  const _orders: OwnedOrders = { buy: [], sell: [] };
  const subscriptions = new Map<number, VoidFunction>();

  const remove = (side: OrderSide, order: { id: number; price: number }): boolean => {
    const orders = _orders[side];
    let idx = binarySearchIndex(orders, (candidate) => candidate.price - order.price);
    if (idx >= orders.length) return false;

    while (idx < orders.length && orders[idx]!.price === order.price && orders[idx]!.id !== order.id) idx += 1;
    if (idx >= orders.length || orders[idx]!.price !== order.price) return false;

    _orders[side].splice(idx, 1);
    subscriptions.get(order.id)?.();
    subscriptions.delete(order.id);
    return true;
  };

  const update = (side: OrderSide, order: { id: number; price: number; size: number }): boolean => {
    const orders = _orders[side];
    let idx = binarySearchIndex(orders, (candidate) => candidate.price - order.price);
    if (idx >= orders.length) return false;

    while (idx < orders.length && orders[idx]!.price === order.price && orders[idx]!.id !== order.id) idx += 1;
    if (idx >= orders.length || orders[idx]!.price !== order.price) return false;

    orders[idx] = { ...orders[idx]!, size: order.size };
    return true;
  };

  const add = (order: RestingOrder): void => {
    const orders = _orders[order.side];
    const idx = binarySearchIndex(orders, (candidate) => candidate.price - order.price || order.id - candidate.id);
    orders.splice(idx, 0, cloneRestingOrder(order));

    const unsubscribe = subscribeToOrder(order.id, (change) => {
      if (change.kind === "partial-fill") {
        if (update(change.side, change.order)) onOwnedOrderChange(change);
        return;
      }

      if (remove(change.side, change.order)) onOwnedOrderChange(change);
    });
    subscriptions.set(order.id, unsubscribe);
  };

  const orders = () => _orders;

  const snapshot = (): OwnedOrdersSnapshot => ({
    orders: cloneRestingOrders(_orders),
  });

  const restore = (snapshot: OwnedOrdersSnapshot): void => {
    for (const unsubscribe of subscriptions.values()) unsubscribe();
    subscriptions.clear();
    _orders.buy = [];
    _orders.sell = [];

    for (const order of snapshot.orders.buy) add(order);
    for (const order of snapshot.orders.sell) add(order);
  };

  return {
    orders,
    add,
    remove,
    restore,
    snapshot,
  };
};

// Separate capacity on each side prevents one-sided volume from blocking new offers.
const maxMakerOrdersPerSide = 1024;

export const createTradingSimulationState = (options: TradingSimulationOptions) => {
  const capital = createSimulationCapitalState(options.initialCapital);
  const ownedOrders = createOwnedOrders(options.market.subscribeToOrder, capital.applyOwnedOrderChange);
  let excitedInterest = eventVector({
    "market-buy": 0,
    "market-sell": 0,
    "order-buy": 0,
    "order-sell": 0,
    "cancel-buy": 0,
    "cancel-sell": 0,
  });

  const cancellation = createCancellationState({
    ownedOrders: ownedOrders.orders,
    removeOrder: (order) => ownedOrders.remove(order.side, order),
    shouldCancel: (side) => options.orderPlacement.distributions.sampleBernoulli(capital.reservedFraction(side)),
    onCancel: (order) => {
      const canceled = options.market.cancelOrder(order.id, order.side);
      if (!canceled) return false;

      capital.recoverLimitOrder({ ...order, size: canceled.size });
      return true;
    },
    ...options.cancellation,
  });

  const orderPlacement = createOrderPlacementState({
    market: options.market,
    time: options.time,
    capital,
    ...options.orderPlacement,
  });

  // A short exponential average survives compact saves and room tape trimming.
  let trendPrice = options.market.midPrice();
  const simulateLimitOrderEvent = (side: OrderSide): void => {
    if (ownedOrders.orders()[side].length >= maxMakerOrdersPerSide) return;
    const mid = options.market.midPrice();
    const recentReturn = mid / trendPrice - 1;
    trendPrice += (mid - trendPrice) / 32;
    // Market buys and sells are the first two intensities in simulationEventTypes.
    const pressure = (excitedInterest[0] - excitedInterest[1]) / (2 + excitedInterest[0] + excitedInterest[1]);
    const restingOrder = orderPlacement.simulateLimitOrderEvent(side, recentReturn, pressure);
    if (!restingOrder) return;

    capital.reserveLimitOrder(restingOrder);
    ownedOrders.add(restingOrder);
  };

  const simulateMarketOrderEvent = (side: OrderSide): void => {
    const size = affordableMarketOrderSize(side, options.orderPlacement.sampleOrderSize());
    if (size <= 0) return;

    // Cap simulated sweeps at 30 bp beyond the best funded maker. A
    // remote player order must not become the reference when depth runs out.
    const { buy, sell } = ownedOrders.orders();
    const limit = side === "buy" ? (sell[0]?.price ?? trendPrice) * 1.003 : (buy.at(-1)?.price ?? trendPrice) / 1.003;
    const result = options.market.takeOrder(side, size, limit);
    capital.applySimulatedMarketFill(side, result.fulfilled, result.cost);
  };

  const affordableMarketOrderSize = (side: OrderSide, size: number): number => {
    if (side === "sell") return Math.min(size, capital.free.Stock());

    let affordableSize = 0;
    let cost = 0;
    const orders = options.market.orderBook().sell;
    let orderIndex = orders.length - 1;

    while (affordableSize < size) {
      const order = orders[orderIndex];
      if (!order) return affordableSize;

      const nextSize = Math.min(order.size, size - affordableSize);
      if (cost + nextSize * order.price > capital.free.Money()) {
        return affordableSize + (capital.free.Money() - cost) / order.price;
      }

      affordableSize += nextSize;
      cost += nextSize * order.price;
      orderIndex -= 1;
    }

    return affordableSize;
  };

  const simulateEvent = (eventType: SimulationEventType, dt: number): void => {
    options.time.advance(dt);
    const [event, side] = eventType.split("-") as ["market" | "order" | "cancel", OrderSide];
    switch (event) {
      case "market":
        simulateMarketOrderEvent(side);
        break;
      case "order":
        simulateLimitOrderEvent(side);
        break;
      case "cancel":
        cancellation.simulate(side);
        break;
    }
  };

  let institution: TradingSimulationSnapshot["institution"] = 0;

  const tick = (dt: number, activity = 1): void => {
    const tradingMs = dt * activity;
    if (!tradingMs) return options.time.advance(dt);
    options.eventStream.applyMarketParameterEvents(tradingMs, capital);

    // Settle at the requested clock time. Summing fractional event gaps a
    // second time can otherwise leave a skip just short of the next payday.
    const end = options.time.time() + dt;

    const decay = options.eventStream.excitementDecay();
    for (let i = 0; i < decay.length; i++) {
      if (decay[i] === 0) excitedInterest[i] = 0;
    }

    // Parent orders arrive every 2.5 seconds on average in trading time.
    // Shared rooms slow that clock for both the parent and its fills.
    const { sampleBernoulli } = options.orderPlacement.distributions;
    if (!institution || sampleBernoulli(1 - Math.exp(-tradingMs / 2500))) institution = sampleBernoulli(0.5) ? 1 : -1;
    options.eventStream.distributions.sampleMultivariateHawkesProcessEventTypes(
      freightActivity(options.eventStream.baselineActivity(), institution * 0.75),
      options.eventStream.excitationMatrix(),
      decay,
      tradingMs,
      excitedInterest,
      (index, dt) => {
        const event = events[index];
        assert(event !== undefined);

        // A shared city can sample a thinner order stream without slowing
        // meals, margin interest, exits or the player's other clock effects.
        simulateEvent(event, dt / activity);
      },
    );

    const remaining = end - options.time.time();
    if (remaining > 0) options.time.advance(remaining);
  };

  const snapshot = (): TradingSimulationSnapshot => ({
    capital: capital.snapshot(),
    ownedOrders: ownedOrders.snapshot(),
    trendPrice,
    institution,
    excitedInterest: [...excitedInterest],
  });

  const restore = (snapshot: TradingSimulationSnapshot): void => {
    institution = snapshot.institution;
    trendPrice = snapshot.trendPrice;
    excitedInterest = [...snapshot.excitedInterest];
    capital.restore(snapshot.capital);
    ownedOrders.restore(snapshot.ownedOrders);
  };

  return { capital, ownedOrders: () => cloneRestingOrders(ownedOrders.orders()), restore, snapshot, tick };
};

export type TradingSimulation = ReturnType<typeof createTradingSimulationState>;
