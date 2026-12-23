import { createMemo, createSignal, type Accessor } from "solid-js";
import type { OrderSide } from "../market";
import type { OrderBookChange } from "../market/orderBook";
import type { RestingOrder } from "./types";

export type SimulationCapitalPair = {
  Money: number;
  Stock: number;
};

export type SimulationCapitalSnapshot = {
  total: SimulationCapitalPair;
  reserved: SimulationCapitalPair;
};

const createCapitalSignals = (initial: SimulationCapitalPair) => {
  const [money, setMoney] = createSignal(initial.Money);
  const [stock, setStock] = createSignal(initial.Stock);

  const addMoney = (amount: number): void => {
    setMoney((current) => current + amount);
  };
  const addStock = (amount: number): void => {
    setStock((current) => current + amount);
  };

  return {
    value: {
      Money: money,
      Stock: stock,
    },
    addMoney,
    addStock,
    restore: (capital: SimulationCapitalPair): void => {
      setMoney(capital.Money);
      setStock(capital.Stock);
    },
    snapshot: (): SimulationCapitalPair => ({
      Money: money(),
      Stock: stock(),
    }),
  };
};

type CapitalSignals = ReturnType<typeof createCapitalSignals>;

const reserveAmount = (order: Pick<RestingOrder, "side" | "price" | "size">): SimulationCapitalPair => ({
  Money: order.side === "buy" ? order.price * order.size : 0,
  Stock: order.side === "sell" ? order.size : 0,
});

export const createSimulationCapitalState = (initial: SimulationCapitalPair | Accessor<SimulationCapitalPair>) => {
  // The standalone market owns its capital. In the city the exchange and the
  // broker settle once, in the same ledger as wages and the player's wallet.
  // Trades between the exchange's own orders only release reservations.
  const internal = typeof initial === "function" ? null : createCapitalSignals(initial);
  const balances = typeof initial === "function" ? initial : internal!.snapshot;
  const total = internal?.value ?? { Money: () => balances().Money, Stock: () => balances().Stock };
  const reserved = createCapitalSignals({ Money: 0, Stock: 0 });
  const free = {
    Money: createMemo(() => Math.max(0, total.Money() - reserved.value.Money())),
    Stock: createMemo(() => Math.max(0, total.Stock() - reserved.value.Stock())),
  };

  const addCapital = (signals: CapitalSignals, amount: SimulationCapitalPair): void => {
    signals.addMoney(amount.Money);
    signals.addStock(amount.Stock);
  };

  const addTotalCapital = (amount: SimulationCapitalPair): void => {
    if (internal) addCapital(internal, amount);
  };

  const reserveLimitOrder = (order: RestingOrder): void => {
    addCapital(reserved, reserveAmount(order));
  };

  const recoverLimitOrder = (order: RestingOrder): void => {
    const amount = reserveAmount(order);
    addCapital(reserved, { Money: -amount.Money, Stock: -amount.Stock });
  };

  const applyMakerFill = (side: OrderSide, size: number, cost: number): void => {
    applySimulatedMarketFill(side, size, cost);
    if (side === "buy") reserved.addMoney(-cost);
    else reserved.addStock(-size);
  };

  const applySimulatedMarketFill = (side: OrderSide, size: number, cost: number): void => {
    if (!internal) return;
    internal.addMoney(side === "buy" ? -cost : cost);
    internal.addStock(side === "buy" ? size : -size);
  };

  const applyOwnedOrderChange = (change: OrderBookChange): void => {
    if (change.kind === "partial-fill") {
      const filled = change.prevSize - change.order.size;
      applyMakerFill(change.side, filled, change.order.price * filled);
      return;
    }

    applyMakerFill(change.side, change.order.size, change.order.price * change.order.size);
  };

  const freeFraction = (side: OrderSide): number => {
    if (side === "buy") return total.Money() <= 0 ? 0 : free.Money() / total.Money();
    return total.Stock() <= 0 ? 0 : free.Stock() / total.Stock();
  };

  const reservedFraction = (side: OrderSide): number => {
    if (side === "buy") return total.Money() <= 0 ? 0 : reserved.value.Money() / total.Money();
    return total.Stock() <= 0 ? 0 : reserved.value.Stock() / total.Stock();
  };

  const limitOrderSize = (side: OrderSide, price: number, size: number): number => {
    if (side === "buy") return Math.min(size, free.Money() / price);
    return Math.min(size, free.Stock());
  };

  const snapshot = (): SimulationCapitalSnapshot => ({
    total: balances(),
    reserved: reserved.snapshot(),
  });

  const restore = (snapshot: SimulationCapitalSnapshot): void => {
    internal?.restore(snapshot.total);
    reserved.restore(snapshot.reserved);
  };

  return {
    total,
    reserved: reserved.value,
    addTotalCapital,
    free,
    applyOwnedOrderChange,
    applySimulatedMarketFill,
    freeFraction,
    limitOrderSize,
    recoverLimitOrder,
    reserveLimitOrder,
    reservedFraction,
    restore,
    snapshot,
  };
};

export type SimulationCapitalState = ReturnType<typeof createSimulationCapitalState>;
