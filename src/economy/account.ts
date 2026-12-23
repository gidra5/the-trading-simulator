import { batch, createEffect, createMemo, createSignal, untrack, type Accessor } from "solid-js";
import { type MarketState, type OrderSide } from "../market";
import { oppositeSide } from "../market/order";
import { type SimulationTimeState } from "../simulation/time";
import type { ProgressionState } from "../progression/interface";
import { ProgressionMetric, ProgressionNode } from "../progression/data";

let nextAccountId = 0;

export const assets = ["Money", "Stock"] as const;
export type Asset = (typeof assets)[number];
export type AssetPair = { buy: Asset; sell: Asset };

type Portfolio = Record<Asset, number>;
type PendingOrder = {
  id: number;
  side: OrderSide;
  price: number;
  initialSize: number;
  size: number;
  createdAt: number;
};
type ExitCause = "stop" | "target";
type ExitReceipt = { kind: ExitCause | "liquidation"; size: number; price: number };
type ExitPlan = { low: number; high: number; triggered: ExitCause | null };
type OrderHistoryEntry = {
  id: number;
  orderId: number;
  kind: "submitted" | "partial-fill" | "filled" | "canceled" | "liquidation" | ExitCause;
  side: OrderSide;
  size: number;
  price: number | null;
  cost: number;
  timestamp: number;
};

type OrderHistorySnapshot = {
  entries: OrderHistoryEntry[];
  nextEntryId: number;
};

export type AccountSnapshot = {
  activeOrders: PendingOrder[];
  orderHistory: OrderHistorySnapshot;
  portfolio: Portfolio;
  exitPlan: ExitPlan | null;
  netDeposits: number;
  fees: number;
};

type AccountStateOptions = {
  progression: ProgressionState;
  market: MarketState;
  time: SimulationTimeState;
  feeRate: Accessor<number>;
  debtCapitalizationRate: Accessor<number>;
  maintenanceMargin: Accessor<number>;
};

type OrderIssue = "invalid" | "locked" | "empty" | "cash" | "shares" | "margin" | "pending" | "self" | "plan";
type OrderQuote = {
  issue: OrderIssue | null;
  size: number;
  total: number;
  fee: number;
  borrowing: boolean;
};

export type Account = ReturnType<typeof createAccount>;
export const createAccount = (options: AccountStateOptions) => {
  const { market, time, progression } = options;
  const id = nextAccountId++;
  const [portfolio, setPortfolio] = createSignal<Portfolio>({ Money: 0, Stock: 0 });
  const [netDeposits, setNetDeposits] = createSignal(0);
  const [lastExit, setLastExit] = createSignal<ExitReceipt | null>(null);
  const [exitPlan, setExitPlan] = createSignal<ExitPlan | null>(null);
  const [fees, setFees] = createSignal(0);
  const [activeOrders, setActiveOrders] = createSignal<PendingOrder[]>([]);
  const subscriptions = new Map<number, VoidFunction>();
  const [orderHistory, setHistory] = createSignal<OrderHistoryEntry[]>([]);
  let nextEntryId = 0;
  const marginEnabled = () => progression.isComplete(ProgressionNode.TradingLeverage);
  const record = (entry: Omit<OrderHistoryEntry, "id" | "timestamp">) => {
    const required = entry.kind === "liquidation" ? ProgressionNode.LiquidationJournaling : ProgressionNode.Journaling;
    if (!progression.isComplete(required)) return;
    const event = { ...entry, id: nextEntryId++, timestamp: time.time() };
    setHistory((current) => [event, ...current.slice(0, 119)]);
  };

  const availablePortfolio = createMemo(() => {
    const available = { ...portfolio() };
    for (const order of activeOrders()) {
      if (order.side === "buy") available.Money -= order.price * order.size * (1 + options.feeRate());
      else available.Stock -= order.size;
    }
    return available;
  });
  const withdrawable = () => (portfolio().Stock < 0 ? 0 : Math.max(0, availablePortfolio().Money));
  const stockValue = () => {
    const stock = portfolio().Stock;
    if (!stock) return 0;
    return stock * (stock < 0 ? market.marketPriceSpread().buy : market.marketPriceSpread().sell);
  };
  const capital = () => Math.max(0, portfolio().Money) + Math.max(0, stockValue());
  const netWorth = () => portfolio().Money + stockValue();
  const profit = () => netWorth() - netDeposits();
  const leverage = () => (netWorth() > 0 ? Math.abs(stockValue()) / netWorth() : 0);
  const liquidationPrice = () => {
    const { Money, Stock } = portfolio();
    if (Stock === 0 || (Stock > 0 && Money >= 0)) return null;
    return -Money / (Stock * (1 - options.maintenanceMargin() * Math.sign(Stock)));
  };

  const addMoney = (amount: number): boolean => {
    if (-amount > withdrawable()) return false;
    batch(() => {
      setNetDeposits((current) => current + amount);
      setPortfolio((p) => ({ ...p, Money: p.Money + amount }));
    });
    return true;
  };

  const watchPosition = (percent: number | null) => {
    if (percent === null) {
      setExitPlan(null);
      return;
    }
    const { Stock } = portfolio();
    if (!progression.isComplete(ProgressionNode.TradingAdvanced) || !Stock || activeOrders().length) return;
    const mark = market.marketPriceSpread()[Stock > 0 ? "sell" : "buy"];
    const gap = (mark * percent) / 100;
    setExitPlan({ low: mark - gap, high: mark + gap, triggered: null });
  };

  // Market orders sweep the book. A limit reserves the unfilled part at its own price.
  const quote = (side: OrderSide, size: number, price: number | null): OrderQuote => {
    const reject = (issue: OrderIssue): OrderQuote => ({ issue, total: 0, size: 0, fee: 0, borrowing: false });
    if (!(size > 0 && size <= 1e9) || (price !== null && !(price > 0 && price <= 1e9))) return reject("invalid");
    if (price !== null && !progression.isComplete(ProgressionNode.TradingAdvanced)) return reject("locked");

    if (price !== null && exitPlan()) return reject("plan");
    let cost = 0;
    let filled = 0;
    const orders = market.orderBook()[oppositeSide(side)];
    for (let index = orders.length - 1; index >= 0 && filled < size; index--) {
      const order = orders[index];
      if (price !== null && (side === "buy" ? order.price > price : order.price < price)) break;
      if (subscriptions.has(order.id)) return reject("self");
      const amount = Math.min(order.size, size - filled);
      filled += amount;
      cost += order.price * amount;
    }
    if (price !== null) cost += (size - filled) * price;
    const quantity = price === null ? filled : size;
    if (quantity === 0) return reject("empty");
    const fee = cost * options.feeRate();
    const total = side === "buy" ? cost + fee : cost - fee;
    const available = availablePortfolio();
    const borrowing = side === "buy" ? total > available.Money : quantity > available.Stock;
    const result = { size: quantity, total, fee, borrowing };
    if (!borrowing) return { ...result, issue: null };
    if (!marginEnabled() || price !== null) return { ...result, issue: side === "buy" ? "cash" : "shares" };
    if (activeOrders().length) return { ...result, issue: "pending" };

    // Closing a losing position must always be possible. Additional exposure needs 50% initial margin.
    const nextStock = portfolio().Stock + (side === "buy" ? quantity : -quantity);
    const nextCash = portfolio().Money + (side === "buy" ? -total : total);
    const value = nextStock * (cost / quantity);
    const reducing =
      nextStock === 0 ||
      (Math.sign(nextStock) === Math.sign(portfolio().Stock) && Math.abs(nextStock) < Math.abs(portfolio().Stock));
    const covered = reducing || nextCash + value >= Math.abs(value) / 2;
    return { ...result, issue: covered ? null : "margin" };
  };

  const fill = (
    side: OrderSide,
    orderId: number,
    size: number,
    cost: number,
    kind: "partial-fill" | "filled" | "liquidation" | ExitCause,
  ) => {
    if (!size) return;
    const fee = cost * options.feeRate();
    const nextStock = portfolio().Stock + (side === "buy" ? size : -size);
    if (Math.sign(nextStock) !== Math.sign(portfolio().Stock)) setExitPlan(null);
    setFees((current) => current + fee);
    setPortfolio((p) => ({
      Stock: nextStock,
      Money: p.Money + (side === "buy" ? -(cost + fee) : cost - fee),
    }));
    setLastExit(
      kind === "stop" || kind === "target" || kind === "liquidation" ? { kind, size, price: cost / size } : null,
    );
    if (kind !== "liquidation") progression.addMetric(ProgressionMetric.Trades, 1);
    record({ orderId, side, size, price: cost / size, cost, kind });
  };
  const removeOrder = (id: number) => {
    subscriptions.get(id)?.();
    subscriptions.delete(id);
    setActiveOrders((orders) => orders.filter((order) => order.id !== id));
  };
  const subscribe = ({ id, price, side }: PendingOrder) => {
    const unsubscribe = market.subscribeToOrder(id, (change) => {
      if (change.kind === "add") return;
      if (change.kind === "remove") {
        removeOrder(id);
        fill(side, id, change.order.size, price * change.order.size, "filled");
      } else {
        const size = change.prevSize - change.order.size;
        setActiveOrders((orders) => orders.map((o) => (o.id === id ? { ...o, size: change.order.size } : o)));
        fill(side, id, size, price * size, "partial-fill");
      }
    });
    subscriptions.set(id, unsubscribe);
  };
  const cancelActiveOrder = ({ id, side, size, price }: PendingOrder) => {
    if (!subscriptions.has(id)) return;
    removeOrder(id);
    market.cancelOrder(id, side);
    record({ kind: "canceled", orderId: id, side, price, size, cost: 0 });
  };

  const placeMarketOrder = (side: OrderSide, size: number) =>
    batch(() => {
      if (quote(side, size, null).issue) return null;
      const result = market.takeOrder(side, size);
      fill(side, result.id, result.fulfilled, result.cost, result.fulfilled < size ? "partial-fill" : "filled");
      return result;
    });

  const placeLimitOrder = (side: OrderSide, price: number, size: number) => {
    if (quote(side, size, price).issue) return null;
    const result = market.makeOrder(side, { price, size });
    const orderId = result.order.id;
    batch(() => {
      record({ kind: "submitted", orderId, side, size, price, cost: 0 });
      fill(side, orderId, result.fulfilled, result.cost, result.order.size > 0 ? "partial-fill" : "filled");
      if (result.order.size === 0) return;
      const order = { id: orderId, side, price, initialSize: size, size: result.order.size, createdAt: time.time() };
      subscribe(order);
      setActiveOrders((orders) => [...orders, order]);
    });
    return result;
  };

  const snapshot = (): AccountSnapshot => ({
    activeOrders: activeOrders(),
    orderHistory: { entries: orderHistory(), nextEntryId },
    portfolio: portfolio(),
    fees: fees(),
    exitPlan: exitPlan(),
    netDeposits: netDeposits(),
  });
  const restore = (snapshot: AccountSnapshot) => {
    for (const unsubscribe of subscriptions.values()) unsubscribe();
    subscriptions.clear();
    batch(() => {
      setPortfolio(snapshot.portfolio);
      setNetDeposits(snapshot.netDeposits);
      setFees(snapshot.fees);
      setExitPlan(snapshot.exitPlan);
      setLastExit(null);
      setActiveOrders(snapshot.activeOrders);
      setHistory(snapshot.orderHistory.entries);
      nextEntryId = snapshot.orderHistory.nextEntryId;
      for (const order of snapshot.activeOrders) subscribe(order);
    });
  };

  // Run between simulation events so the counterparty has already reserved its order.
  // Once triggered, keep closing any remainder as new liquidity arrives.
  const checkExit = () => {
    const plan = exitPlan();
    if (!plan) return;
    const stock = portfolio().Stock;
    const side = stock > 0 ? "sell" : "buy";
    const mark = market.orderBook()[oppositeSide(side)].at(-1)?.price;
    if (!mark) return;
    if (!plan.triggered && mark > plan.low && mark < plan.high) return;
    const gain = stock > 0 ? mark >= plan.high : mark <= plan.low;
    const triggered = plan.triggered ?? (gain ? "target" : "stop");
    setExitPlan({ ...plan, triggered });
    const result = market.takeOrder(side, Math.abs(stock));
    fill(side, result.id, result.fulfilled, result.cost, triggered);
  };

  createEffect(() => {
    const elapsed = time.dt();
    untrack(() => {
      checkExit();
      const { Money, Stock } = portfolio();
      if (elapsed <= 0 || (Money >= 0 && Stock >= 0)) return;
      progression.addMetric(ProgressionMetric.LeveragedTime, elapsed);
      const growth = (1 + options.debtCapitalizationRate()) ** (elapsed / 60_000);
      setPortfolio({
        Money: Money < 0 ? Money * growth : Money,
        Stock: Stock < 0 ? Stock * growth : Stock,
      });
    });
  });

  createEffect(() => {
    const liquidation = liquidationPrice();
    if (liquidation === null) return;
    const { Stock } = portfolio();
    const side = Stock > 0 ? "sell" : "buy";
    const exit = market.marketPriceSpread()[side];
    if (marginEnabled() && (Stock > 0 ? exit > liquidation : exit < liquidation)) return;
    for (const order of activeOrders()) cancelActiveOrder(order);
    const result = market.takeOrder(side, Math.abs(Stock));
    fill(side, result.id, result.fulfilled, result.cost, "liquidation");
  });

  return {
    id,
    portfolio,
    withdrawable,
    exitPlan,
    lastExit,
    watchPosition,
    profit,
    netDeposits,
    fees,
    quote,
    activeOrders,
    orderHistory,
    capital,
    netWorth,
    leverage,
    liquidationPrice,
    addMoney,
    restore,
    snapshot,
    placeMarketOrder,
    placeLimitOrder,
    cancelActiveOrder,
  };
};
