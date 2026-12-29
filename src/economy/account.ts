import { batch, createEffect, createMemo, createSignal, onCleanup, untrack, type Accessor } from "solid-js";
import { type MarketState, type OrderSide } from "../market";
import { oppositeSide } from "../market/order";
import { type SimulationTimeState } from "../simulation/time";
import type { ProgressionState } from "../progression/interface";
import { ProgressionMetric, ProgressionNode } from "../progression/data";
import type { InventoryState } from "./inventory";
import { assert } from "../utils";
import type { TradingSimulationSnapshot } from "../simulation";

let nextAccountId = 0;

export const assets = ["Money", "Stock"] as const;
export const tradingTarget = 8;
type Asset = (typeof assets)[number];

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
export const limitModes = ["gtc", "postOnly", "ioc"] as const;
type LimitMode = (typeof limitModes)[number];
type ExitPlan = { trail: number | null; low: number; high: number; triggered: ExitCause | null };
type OrderHistoryEntry = {
  id: number;
  orderId: number;
  kind: "submitted" | "partial-fill" | "filled" | "canceled" | "liquidation" | ExitCause;
  side: OrderSide;
  size: number;
  price: number | null;
  cost: number;
  timestamp: number;
  pnl: number;
};

type OrderHistorySnapshot = {
  entries: OrderHistoryEntry[];
  nextEntryId: number;
};

// Ten purchases at each size, then one block of 100 and a lifetime permit.
const unlimited = 72;
export const orderCapacity = (upgrades: number) => {
  if (upgrades === unlimited) return Infinity;
  const tier = 2 ** Math.floor(upgrades / 10);
  return 2 + 10 * (tier - 1) + (upgrades % 10) * Math.min(100, tier);
};
const slotOffer = (upgrades: number, bundle: boolean) => {
  if (upgrades === unlimited) return null;
  const count = bundle && upgrades < 70 ? 10 - (upgrades % 10) : 1;
  const slots = orderCapacity(upgrades + count) - orderCapacity(upgrades);
  const cost = slots === Infinity ? 25_000 : slots * (10 + upgrades + (count - 1) / 2);
  return { count, slots, cost };
};

const recurringInterval = 15_000;
const recurringStatuses = ["scheduled", "price", "cash", "shares", "empty", "complete", "canceled"] as const;
type RecurringOptions = { side: OrderSide; limit: number; budget: number; lot: number };
type Recurring = RecurringOptions & {
  spent: number;
  shares: number;
  checks: number;
  nextAt: number;
  status: (typeof recurringStatuses)[number];
};
const validOptions = ({ side, limit, budget, lot }: RecurringOptions) =>
  (side === "buy" || side === "sell") && [limit, budget, lot].every((n) => Number.isFinite(n) && n > 0 && n <= 1e9);
export const validRecurring = (plan: Recurring | null) =>
  plan === null ||
  (!!plan &&
    validOptions(plan) &&
    recurringStatuses.includes(plan.status) &&
    Number.isSafeInteger(plan.checks) &&
    plan.checks >= 0 &&
    [plan.nextAt, plan.spent, plan.shares].every((n) => Number.isFinite(n) && n >= 0) &&
    (plan.side === "buy" ? plan.spent : plan.shares) <= plan.budget);

export type AccountSnapshot = {
  activeOrders: PendingOrder[];
  orderUpgrades: number;
  recurring: Recurring | null;
  orderHistory: OrderHistorySnapshot;
  portfolio: Portfolio;
  exitPlan: ExitPlan | null;
  netDeposits: number;
  fees: number;
  positionBasis: number;
  costBasis: number;
  realized: number;
  profitablePositions: number;
};

const issuedShares = 100_000;

// Cash and shares on loan are claims, not spendable assets. A borrowed
// share sold back to the exchange is still a single share in its custody.
export const exchangeStock = (stock: number) => issuedShares - Math.max(0, stock);
const commitments = (orders: Pick<PendingOrder, "side" | "price" | "size">[]) => {
  const reserved = { cash: 0, stock: 0, bids: 0, asks: 0 };
  for (const order of orders) {
    if (order.side === "buy") {
      reserved.cash += order.price * order.size;
      reserved.bids += order.size;
    } else {
      reserved.stock += order.size;
      reserved.asks += order.price * order.size;
    }
  }
  return reserved;
};

export const validBrokerage = (account: AccountSnapshot, funds: Portfolio, simulation: TradingSimulationSnapshot) => {
  const { Stock, Money } = account.portfolio;
  const { buy, sell } = simulation.ownedOrders.orders;
  if (![account.activeOrders, buy, sell].every((orders) => orders.every(Boolean))) return false;
  const reserved = commitments(account.activeOrders);
  const makers = commitments([...buy, ...sell]);
  const { capital } = simulation;
  return (
    [Money, Stock, account.fees, account.netDeposits, funds.Money].every(Number.isFinite) &&
    capital.total.Money === funds.Money &&
    capital.total.Stock === funds.Stock &&
    account.fees >= 0 &&
    Math.abs(Stock) <= issuedShares &&
    reserved.cash <= Math.max(0, Money) + 1e-8 &&
    reserved.stock <= Math.max(0, Stock) + 1e-8 &&
    reserved.asks <= funds.Money + 1e-8 &&
    reserved.bids <= funds.Stock + 1e-8 &&
    Math.abs(makers.cash - capital.reserved.Money) < 1e-6 &&
    Math.abs(makers.stock - capital.reserved.Stock) < 1e-6 &&
    makers.cash <= funds.Money + 1e-6 &&
    makers.stock <= funds.Stock + 1e-6
  );
};

type AccountStateOptions = {
  progression: ProgressionState;
  inventory: InventoryState;
  market: MarketState;
  time: SimulationTimeState;
  feeRate: Accessor<number>;
  debtCapitalizationRate: Accessor<number>;
  maintenanceMargin: Accessor<number>;
};

type OrderIssue =
  | "invalid"
  | "locked"
  | "empty"
  | "cash"
  | "shares"
  | "float"
  | "liquidity"
  | "margin"
  | "pending"
  | "cross"
  | "self"
  | "plan"
  | "capacity";
type OrderQuote = {
  issue: OrderIssue | null;
  size: number;
  total: number;
  fee: number;
  borrowing: boolean;
};

export type Account = ReturnType<typeof createAccount>;
export const createAccount = (options: AccountStateOptions, onMakerFill?: VoidFunction) => {
  const { market, time, progression, inventory } = options;
  const id = nextAccountId++;
  const [portfolio, setPortfolio] = createSignal<Portfolio>({ Money: 0, Stock: 0 });
  const [netDeposits, setNetDeposits] = createSignal(0);
  const [lastExit, setLastExit] = createSignal<ExitReceipt | null>(null);
  const [exitPlan, setExitPlan] = createSignal<ExitPlan | null>(null);
  const [fees, setFees] = createSignal(0);
  // Net cash paid since this position opened. Deposits, withdrawals and
  // permit purchases neither earn a win nor change the break-even price.
  const [positionBasis, setPositionBasis] = createSignal(0);
  const [costBasis, setCostBasis] = createSignal(0);
  const [realized, setRealized] = createSignal(0);
  const [profitablePositions, setProfitablePositions] = createSignal(0);
  const [activeOrders, setActiveOrders] = createSignal<PendingOrder[]>([]);
  const [orderUpgrades, setOrderUpgrades] = createSignal(0);
  const [recurring, setRecurring] = createSignal<Recurring | null>(null);
  const subscriptions = new Map<number, VoidFunction>();
  onCleanup(() => {
    for (const unsubscribe of subscriptions.values()) unsubscribe();
  });
  const [orderHistory, setHistory] = createSignal<OrderHistoryEntry[]>([]);
  let nextEntryId = 0;
  const trading = () => progression.isComplete(ProgressionNode.Trading);
  const marginEnabled = () => progression.isComplete(ProgressionNode.TradingLeverage);
  const schedules = () => progression.isComplete(ProgressionNode.RecurringOrders);
  const record = (entry: Omit<OrderHistoryEntry, "id" | "timestamp" | "pnl">) => {
    const required = entry.kind === "liquidation" ? ProgressionNode.LiquidationJournaling : ProgressionNode.Journaling;
    if (!progression.isComplete(required)) return;
    const event = { ...entry, pnl: realized() + stockValue() - costBasis(), id: nextEntryId++, timestamp: time.time() };
    setHistory((current) => [event, ...current.slice(0, 119)]);
  };

  const reserved = createMemo(() => commitments(activeOrders()));
  const solo = { cash: 0, stock: 0, loans: 0, shorts: 0, orderLimit: Infinity, orders: new Set<number>() };
  const [claims, setClaims] = createSignal(solo);
  // Other founders keep their holdings and collateral. Their resting quotes
  // can still trade directly, without a second claim on the exchange float.
  const reserveForPeers = (peers: AccountSnapshot[], orderLimit: number) => {
    const held = { ...solo, orderLimit, orders: new Set<number>() };
    for (const peer of peers) {
      for (const order of peer.activeOrders) held.orders.add(order.id);
      const { Money, Stock } = peer.portfolio;
      const orders = commitments(peer.activeOrders);
      held.cash += orders.asks;
      held.stock += Math.max(0, Stock) + orders.bids;
      held.loans += Math.max(0, -Money);
      held.shorts += Math.max(0, -Stock);
    }
    setClaims(held);
  };
  const exchangeBalances = createMemo(() => ({
    Money: Math.max(0, inventory.circulation.balance("exchange") - claims().cash),
    Stock: Math.max(0, exchangeStock(portfolio().Stock) - claims().stock),
  }));
  const availablePortfolio = createMemo(() => ({
    Money: portfolio().Money - (reserved().cash ? reserved().cash * (1 + options.feeRate()) : 0),
    Stock: portfolio().Stock - reserved().stock,
  }));
  // A fill exchanges only actual cash. Borrowing the rest from the same
  // counterparty leaves a receivable that is paid on sale or on deposit.
  const settle = (next: Portfolio) => {
    const paid = Math.max(0, portfolio().Money) - Math.max(0, next.Money);
    assert(inventory.circulation.external("exchange", "broker", paid), "Unfunded exchange settlement");
    setPortfolio(next);
  };
  const withdrawable = () => (portfolio().Stock < 0 ? 0 : Math.max(0, availablePortfolio().Money));
  const advanced = () => progression.isComplete(ProgressionNode.TradingAdvanced);
  const capacity = () => Math.min(claims().orderLimit, orderCapacity(orderUpgrades()));
  const offer = (bundle: boolean) =>
    !advanced() || capacity() >= claims().orderLimit ? null : slotOffer(orderUpgrades(), bundle);
  const buySlots = (bundle: boolean) => {
    const upgrade = offer(bundle);
    if (!upgrade || withdrawable() < upgrade.cost) return false;
    batch(() => {
      settle({ ...portfolio(), Money: portfolio().Money - upgrade.cost });
      setOrderUpgrades((current) => current + upgrade.count);
    });
    return true;
  };
  const recurringActive = () => {
    const plan = recurring();
    return !!plan && plan.status !== "canceled" && plan.status !== "complete";
  };
  const cancelRecurring = () => {
    if (recurringActive()) setRecurring({ ...recurring()!, status: "canceled" });
  };
  const recurringIssue = (
    options: RecurringOptions,
  ): "locked" | "exit" | "short" | "invalid" | "cash" | "shares" | null => {
    if (!schedules() || recurringActive()) return "locked";
    if (exitPlan()) return "exit";
    if (portfolio().Stock < 0) return "short";
    if (!validOptions(options)) return "invalid";
    if (options.side === "sell") return options.budget > availablePortfolio().Stock ? "shares" : null;
    if (options.budget > withdrawable()) return "cash";
    return null;
  };
  const startRecurring = (options: RecurringOptions) => {
    if (recurringIssue(options)) return false;
    setRecurring({
      ...options,
      spent: 0,
      shares: 0,
      checks: 0,
      nextAt: time.time() + recurringInterval,
      status: "scheduled",
    });
    return true;
  };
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

  const addMoney = (amount: number): boolean =>
    batch(() => {
      if (!trading()) return false;
      if (!Number.isFinite(amount) || !amount || -amount > withdrawable() || amount > inventory.resources().Money)
        return false;
      if (!inventory.transferCash("broker", -amount)) return false;
      if (portfolio().Money < 0) {
        const repayment = Math.min(amount, -portfolio().Money);
        assert(inventory.circulation.external("exchange", "broker", repayment));
      }
      setNetDeposits((current) => current + amount);
      setPortfolio((p) => ({ ...p, Money: p.Money + amount }));
      return true;
    });

  const watchPosition = (percent: number | null, trailing: boolean) => {
    if (percent === null) {
      setExitPlan(null);
      return;
    }
    const { Stock } = portfolio();
    if (!advanced() || !Stock || activeOrders().length || !(percent > 0 && percent < 100)) return;
    cancelRecurring();
    const mark = market.marketPriceSpread()[Stock > 0 ? "sell" : "buy"];
    const gap = (mark * percent) / 100;
    setExitPlan({ trail: trailing ? percent : null, low: mark - gap, high: mark + gap, triggered: null });
  };

  // Market orders sweep the book. A limit reserves the unfilled part at its own price.
  const reject = (issue: OrderIssue): OrderQuote => ({ issue, total: 0, size: 0, fee: 0, borrowing: false });
  // Walk the opposite queue once, sharing liquidity across all rungs.
  const preview = (side: OrderSide, size: number, prices: (number | null)[], mode: LimitMode): OrderQuote => {
    const limit = prices[0] !== null;
    if (!(size > 0 && size <= 1e9) || prices.some((p) => p !== null && !(p > 0 && p <= 1e9))) return reject("invalid");
    if (!limit && mode !== "gtc") return reject("invalid");
    if (!trading() || (limit && !progression.isComplete(ProgressionNode.LimitOrders))) return reject("locked");
    if ((mode !== "gtc" || prices.length > 1) && !advanced()) return reject("locked");
    if (limit && exitPlan()) return reject("plan");
    if (prices.length > 1 && activeOrders().length + prices.length > capacity()) return reject("capacity");
    let cost = 0;
    let filled = 0;
    let matchedCash = 0;
    let matchedShares = 0;
    const orders = market.orderBook()[oppositeSide(side)];
    let index = orders.length - 1;
    let used = 0;
    const lot = size / prices.length;
    for (const price of prices) {
      let left = lot;
      while (index >= 0 && left > 0) {
        const order = orders[index];
        if (price !== null && (side === "buy" ? order.price > price : order.price < price)) break;
        if (mode === "postOnly") return reject("cross");
        if (subscriptions.has(order.id)) return reject("self");
        const amount = Math.min(order.size - used, left);
        if (claims().orders.has(order.id)) {
          matchedShares += amount;
          matchedCash += order.price * amount;
        }
        filled += amount;
        cost += order.price * amount;
        left -= amount;
        used += amount;
        if (used >= order.size) {
          index--;
          used = 0;
        }
      }
      if (price !== null && left > 0 && mode !== "ioc") {
        if (activeOrders().length >= capacity()) return reject("capacity");
        cost += left * price;
      }
    }
    const quantity = !limit || mode === "ioc" ? filled : size;
    if (!quantity)
      return mode === "ioc" ? { issue: null, size: 0, total: 0, fee: 0, borrowing: false } : reject("empty");
    const fee = cost * options.feeRate();
    const total = side === "buy" ? cost + fee : cost - fee;
    const available = availablePortfolio();
    const borrowing = side === "buy" ? total > available.Money : quantity > available.Stock;
    const result = { size: quantity, total, fee, borrowing };
    const backing = exchangeBalances();
    if (side === "buy") {
      if (quantity - matchedShares + reserved().bids > backing.Stock + 1e-9) return { ...result, issue: "float" };
    } else {
      if (quantity - available.Stock > issuedShares - claims().shorts) return { ...result, issue: "float" };
      if (cost - matchedCash + reserved().asks > backing.Money + 1e-9) return { ...result, issue: "liquidity" };
    }
    if (!borrowing) return { ...result, issue: null };
    if (!marginEnabled() || limit) return { ...result, issue: side === "buy" ? "cash" : "shares" };
    if (activeOrders().length) return { ...result, issue: "pending" };

    // Closing a losing position must always be possible. Additional exposure needs 50% initial margin.
    const nextStock = portfolio().Stock + (side === "buy" ? quantity : -quantity);
    const nextCash = portfolio().Money + (side === "buy" ? -total : total);
    const value = nextStock * (cost / quantity);
    const reducing =
      nextStock === 0 ||
      (Math.sign(nextStock) === Math.sign(portfolio().Stock) && Math.abs(nextStock) < Math.abs(portfolio().Stock));
    if (!reducing && nextCash < 0 && -nextCash + claims().loans > backing.Money)
      return { ...result, issue: "liquidity" };
    const covered = reducing || nextCash + value >= Math.abs(value) / 2;
    return { ...result, issue: covered ? null : "margin" };
  };

  const quote = (side: OrderSide, size: number, price: number | null, mode: LimitMode) =>
    preview(side, size, [price], mode);
  const ladderPrices = (low: number, high: number, steps: number) =>
    Array.from({ length: steps }, (_, i) => (i === steps - 1 ? high : low + ((high - low) * i) / (steps - 1)));
  const quoteLadder = (side: OrderSide, low: number, high: number, size: number, steps: number) =>
    Number.isInteger(steps) && steps >= 2 && steps <= 5 && low < high
      ? preview(side, size, ladderPrices(low, high, steps), "gtc")
      : reject("invalid");

  const exitEstimate = createMemo(() => {
    const stock = portfolio().Stock;
    if (!stock) return null;
    const side = stock > 0 ? "sell" : "buy";
    const exit = quote(side, Math.abs(stock), null, "gtc");
    const breakEven = positionBasis() / (stock * (1 - Math.sign(stock) * options.feeRate()));
    return {
      side: side as OrderSide,
      breakEven: Math.max(0, breakEven),
      profit: exit.issue || exit.size < Math.abs(stock) ? null : Math.sign(stock) * exit.total - positionBasis(),
    };
  });

  const fill = (
    side: OrderSide,
    orderId: number,
    size: number,
    cost: number,
    kind: "partial-fill" | "filled" | "liquidation" | "scheduled" | ExitCause,
  ) => {
    if (!size) return;
    if (kind === "liquidation" || (side === "sell" && kind !== "scheduled")) cancelRecurring();
    const fee = cost * options.feeRate();
    const stock = portfolio().Stock;
    const quantity = side === "buy" ? size : -size;
    const debit = (side === "buy" ? cost : -cost) + fee;
    const nextStock = stock + quantity;
    // Average cost allocates entry fees to partial closes. The position
    // counter below still measures wins over complete round trips.
    if (stock * quantity < 0) {
      const closed = Math.min(Math.abs(stock), size);
      const basis = costBasis() * (closed / Math.abs(stock));
      const closingDebit = debit * (closed / size);
      setRealized(realized() - basis - closingDebit);
      setCostBasis(costBasis() - basis + (debit - closingDebit));
    } else setCostBasis(costBasis() + debit);
    if (stock && Math.sign(nextStock) !== Math.sign(stock)) {
      // An order can close one side and open the other. Split its execution
      // value and fees in proportion to the shares on each side.
      const remainder = debit * (nextStock / quantity);
      if (kind !== "liquidation" && remainder - debit - positionBasis() > 1e-10)
        setProfitablePositions((wins) => wins + 1);
      setPositionBasis(remainder);
      setExitPlan(null);
    } else setPositionBasis((basis) => basis + debit);
    setFees((current) => current + fee);
    settle({
      Stock: nextStock,
      Money: portfolio().Money - debit,
    });
    setLastExit(
      kind === "stop" || kind === "target" || kind === "liquidation" ? { kind, size, price: cost / size } : null,
    );
    if (kind !== "liquidation") progression.addMetric(ProgressionMetric.Trades, 1);
    record({ orderId, side, size, price: cost / size, cost, kind: kind === "scheduled" ? "filled" : kind });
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
      onMakerFill?.();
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
      if (quote(side, size, null, "gtc").issue) return null;
      const result = market.takeOrder(side, size);
      fill(side, result.id, result.fulfilled, result.cost, result.fulfilled < size ? "partial-fill" : "filled");
      return result;
    });

  const executeLimit = (side: OrderSide, price: number, size: number, mode: LimitMode) => {
    if (mode === "ioc") {
      const result = market.takeOrder(side, size, price);
      const orderId = result.id;
      record({ kind: "submitted", orderId, side, size, price, cost: 0 });
      fill(side, orderId, result.fulfilled, result.cost, result.fulfilled < size ? "partial-fill" : "filled");
      if (result.fulfilled < size)
        record({ kind: "canceled", orderId, side, size: size - result.fulfilled, price, cost: 0 });
      return { ...result, order: { id: orderId, price, size: 0 } };
    }
    const result = market.makeOrder(side, { price, size });
    const orderId = result.order.id;
    record({ kind: "submitted", orderId, side, size, price, cost: 0 });
    fill(side, orderId, result.fulfilled, result.cost, result.order.size > 0 ? "partial-fill" : "filled");
    if (result.order.size > 0) {
      const order = { id: orderId, side, price, initialSize: size, size: result.order.size, createdAt: time.time() };
      subscribe(order);
      setActiveOrders((orders) => [...orders, order]);
    }
    return result;
  };
  const placeLimitOrder = (side: OrderSide, price: number, size: number, mode: LimitMode) =>
    quote(side, size, price, mode).issue ? null : batch(() => executeLimit(side, price, size, mode));
  const placeLadderOrder = (side: OrderSide, low: number, high: number, size: number, steps: number) => {
    if (quoteLadder(side, low, high, size, steps).issue) return null;
    return batch(() => ladderPrices(low, high, steps).map((price) => executeLimit(side, price, size / steps, "gtc")));
  };

  const snapshot = (): AccountSnapshot => ({
    activeOrders: activeOrders(),
    orderUpgrades: orderUpgrades(),
    recurring: recurring(),
    orderHistory: { entries: orderHistory(), nextEntryId },
    portfolio: portfolio(),
    fees: fees(),
    positionBasis: positionBasis(),
    costBasis: costBasis(),
    realized: realized(),
    profitablePositions: profitablePositions(),
    exitPlan: exitPlan(),
    netDeposits: netDeposits(),
  });
  const restore = (snapshot: AccountSnapshot) => {
    for (const unsubscribe of subscriptions.values()) unsubscribe();
    subscriptions.clear();
    batch(() => {
      setClaims(solo);
      setPortfolio(snapshot.portfolio);
      setNetDeposits(snapshot.netDeposits);
      setFees(snapshot.fees);
      setPositionBasis(snapshot.positionBasis);
      setCostBasis(snapshot.costBasis);
      setRealized(snapshot.realized);
      setProfitablePositions(snapshot.profitablePositions);
      setExitPlan(snapshot.exitPlan);
      setLastExit(null);
      setActiveOrders(snapshot.activeOrders);
      setOrderUpgrades(snapshot.orderUpgrades);
      setRecurring(snapshot.recurring);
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
    if (!plan.triggered && plan.trail !== null) {
      const gap = (mark * plan.trail) / 100;
      if (stock > 0 ? mark > plan.low : mark < plan.high) {
        if (stock > 0 && mark - gap > plan.low) setExitPlan({ ...plan, low: mark - gap });
        if (stock < 0 && mark + gap < plan.high) setExitPlan({ ...plan, high: mark + gap });
        return;
      }
    } else if (!plan.triggered && mark > plan.low && mark < plan.high) return;
    const gain = plan.trail === null && (stock > 0 ? mark >= plan.high : mark <= plan.low);
    const triggered = plan.triggered ?? (gain ? "target" : "stop");
    setExitPlan({ ...plan, triggered });
    if (quote(side, Math.abs(stock), null, "gtc").issue) return;
    const result = market.takeOrder(side, Math.abs(stock));
    fill(side, result.id, result.fulfilled, result.cost, triggered);
  };

  // Sample the best external offer once per interval. No accumulated orders
  // after a skip, no sweep into higher prices, and no drawing on margin.
  const checkRecurring = () => {
    const plan = recurring();
    if (!plan || !schedules() || !recurringActive() || time.time() < plan.nextAt) return;
    const next = { ...plan, checks: plan.checks + 1, nextAt: time.time() + recurringInterval };
    if (plan.side === "sell") {
      const bid = market.orderBook().buy.at(-1);
      if (!bid || subscriptions.has(bid.id)) return setRecurring({ ...next, status: "empty" });
      if (bid.price < plan.limit) return setRecurring({ ...next, status: "price" });
      const remaining = plan.budget - plan.shares;
      const lot = Math.min(plan.lot, bid.size, remaining);
      const sale = quote("sell", lot, plan.limit, "ioc");
      if (sale.issue) return setRecurring({ ...next, status: sale.issue === "shares" ? "shares" : "empty" });
      const result = market.takeOrder("sell", lot, plan.limit);
      fill("sell", result.id, result.fulfilled, result.cost, "scheduled");
      const proceeds = result.cost - result.cost * options.feeRate();
      const complete = (lot === remaining && result.fulfilled === lot) || plan.shares + result.fulfilled >= plan.budget;
      return setRecurring({
        ...next,
        spent: plan.spent + proceeds,
        shares: complete ? plan.budget : plan.shares + result.fulfilled,
        status: complete ? "complete" : "scheduled",
      });
    }
    const ask = market.orderBook().sell.at(-1);
    if (!ask || subscriptions.has(ask.id)) return setRecurring({ ...next, status: "empty" });
    if (ask.price > plan.limit) return setRecurring({ ...next, status: "price" });
    const remaining = plan.budget - plan.spent;
    const rate = options.feeRate();
    // Round the last fractional lot down so fees cannot overdraw the budget.
    const requested = Math.min(plan.lot, ask.size);
    const gross = requested * ask.price;
    const last = gross + gross * rate >= remaining;
    const lot =
      gross + gross * rate > remaining ? (remaining * (1 - 4 * Number.EPSILON)) / (ask.price * (1 + rate)) : requested;
    const cost = lot * ask.price;
    const debit = cost + rate * cost;
    if (debit > withdrawable()) return setRecurring({ ...next, status: "cash" });
    if (!claims().orders.has(ask.id) && lot + reserved().bids > exchangeBalances().Stock)
      return setRecurring({ ...next, status: "empty" });
    const result = market.takeOrder("buy", lot, plan.limit);
    fill("buy", result.id, result.fulfilled, result.cost, "filled");
    setRecurring({
      ...next,
      spent: Math.min(plan.budget, plan.spent + debit),
      shares: plan.shares + result.fulfilled,
      status: last ? "complete" : "scheduled",
    });
  };

  createEffect(() => {
    if (onMakerFill) return;
    const elapsed = time.dt();
    untrack(() => {
      checkExit();
      checkRecurring();
      const { Money, Stock } = portfolio();
      if (elapsed <= 0 || (Money >= 0 && Stock >= 0)) return;
      progression.addMetric(ProgressionMetric.LeveragedTime, elapsed);
      // Borrow fees accrue in cash, including on short positions. Never
      // increase the number of shares outstanding to represent interest.
      const debt = Math.max(0, -Money) + (Stock < 0 ? -stockValue() : 0);
      const interest = debt * Math.expm1(Math.log1p(options.debtCapitalizationRate()) * (elapsed / 60_000));
      if (!interest) return;
      if (interest > availablePortfolio().Money && reserved().cash)
        for (const order of activeOrders()) if (order.side === "buy") cancelActiveOrder(order);
      if (Stock) setPositionBasis((basis) => basis + interest);
      setRealized(realized() - interest);
      setFees((paid) => paid + interest);
      settle({ Stock, Money: Money - interest });
    });
  });

  createEffect(() => {
    if (onMakerFill) return;
    const liquidation = liquidationPrice();
    if (liquidation === null) return;
    const { Stock } = portfolio();
    const side = Stock > 0 ? "sell" : "buy";
    const exit = market.marketPriceSpread()[side];
    if (marginEnabled() && (Stock > 0 ? exit > liquidation : exit < liquidation)) return;
    for (const order of activeOrders()) cancelActiveOrder(order);
    if (quote(side, Math.abs(Stock), null, "gtc").issue === "liquidity") return;
    const result = market.takeOrder(side, Math.abs(Stock));
    fill(side, result.id, result.fulfilled, result.cost, "liquidation");
  });

  return {
    id,
    portfolio,
    exchangeBalances,
    reserveForPeers,
    withdrawable,
    exitPlan,
    lastExit,
    watchPosition,
    profit,
    exitEstimate,
    profitablePositions,
    netDeposits,
    fees,
    realized,
    unrealized: () => stockValue() - costBasis(),
    quote,
    quoteLadder,
    placeLadderOrder,
    capacity,
    offer,
    buySlots,
    recurring,
    recurringActive,
    recurringIssue,
    recurringInterval,
    startRecurring,
    cancelRecurring,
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
