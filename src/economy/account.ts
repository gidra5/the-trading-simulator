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
const recurringStatuses = ["scheduled", "price", "cash", "empty", "complete", "canceled"] as const;
type RecurringOptions = { limit: number; budget: number; lot: number };
type Recurring = RecurringOptions & {
  spent: number;
  shares: number;
  checks: number;
  nextAt: number;
  status: (typeof recurringStatuses)[number];
};
const validOptions = ({ limit, budget, lot }: RecurringOptions) =>
  [limit, budget, lot].every((n) => Number.isFinite(n) && n > 0 && n <= 1e9);
export const validRecurring = (plan: Recurring | null) =>
  plan === null ||
  (!!plan &&
    validOptions(plan) &&
    recurringStatuses.includes(plan.status) &&
    Number.isSafeInteger(plan.checks) &&
    plan.checks >= 0 &&
    [plan.nextAt, plan.spent, plan.shares].every((n) => Number.isFinite(n) && n >= 0) &&
    plan.spent <= plan.budget);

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
  profitablePositions: number;
};

const issuedShares = 100_000;

// Cash and shares on loan are claims, not spendable assets. A borrowed
// share sold back to the exchange is still a single share in its custody.
const exchangeStock = (stock: number) => issuedShares - Math.max(0, stock);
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

export const validBrokerage = (
  account: AccountSnapshot,
  exchangeCash: number,
  simulation: TradingSimulationSnapshot,
) => {
  const { Stock, Money } = account.portfolio;
  const { buy, sell } = simulation.ownedOrders.orders;
  if (![account.activeOrders, buy, sell].every((orders) => orders.every(Boolean))) return false;
  const reserved = commitments(account.activeOrders);
  const makers = commitments([...buy, ...sell]);
  // Older saves also contain modelling totals that varied with news. The
  // live exchange always takes its totals from custody, never that cache.
  const { capital } = simulation;
  return (
    [Money, Stock, account.fees, account.netDeposits, exchangeCash].every(Number.isFinite) &&
    account.fees >= 0 &&
    Math.abs(Stock) <= issuedShares &&
    reserved.cash <= Math.max(0, Money) + 1e-8 &&
    reserved.stock <= Math.max(0, Stock) + 1e-8 &&
    reserved.asks <= exchangeCash + 1e-8 &&
    reserved.bids <= exchangeStock(Stock) + 1e-8 &&
    Math.abs(makers.cash - capital.reserved.Money) < 1e-6 &&
    Math.abs(makers.stock - capital.reserved.Stock) < 1e-6 &&
    makers.cash <= Math.min(exchangeCash, capital.total.Money) + 1e-6 &&
    makers.stock <= Math.min(exchangeStock(Stock), capital.total.Stock) + 1e-6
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
  const marginEnabled = () => progression.isComplete(ProgressionNode.TradingLeverage);
  const record = (entry: Omit<OrderHistoryEntry, "id" | "timestamp">) => {
    const required = entry.kind === "liquidation" ? ProgressionNode.LiquidationJournaling : ProgressionNode.Journaling;
    if (!progression.isComplete(required)) return;
    const event = { ...entry, id: nextEntryId++, timestamp: time.time() };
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
  const offer = (bundle: boolean) => (capacity() >= claims().orderLimit ? null : slotOffer(orderUpgrades(), bundle));
  const buySlots = (bundle: boolean) => {
    const upgrade = offer(bundle);
    if (!advanced() || !upgrade || withdrawable() < upgrade.cost) return false;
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
  const recurringIssue = (options: RecurringOptions): "locked" | "exit" | "short" | "invalid" | "cash" | null => {
    if (!advanced() || recurringActive()) return "locked";
    if (exitPlan()) return "exit";
    if (portfolio().Stock < 0) return "short";
    if (!validOptions(options)) return "invalid";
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

  const watchPosition = (percent: number | null) => {
    if (percent === null) {
      setExitPlan(null);
      return;
    }
    const { Stock } = portfolio();
    if (!advanced() || !Stock || activeOrders().length) return;
    cancelRecurring();
    const mark = market.marketPriceSpread()[Stock > 0 ? "sell" : "buy"];
    const gap = (mark * percent) / 100;
    setExitPlan({ low: mark - gap, high: mark + gap, triggered: null });
  };

  // Market orders sweep the book. A limit reserves the unfilled part at its own price.
  const quote = (side: OrderSide, size: number, price: number | null): OrderQuote => {
    const reject = (issue: OrderIssue): OrderQuote => ({ issue, total: 0, size: 0, fee: 0, borrowing: false });
    if (!(size > 0 && size <= 1e9) || (price !== null && !(price > 0 && price <= 1e9))) return reject("invalid");
    if (price !== null && !advanced()) return reject("locked");

    if (price !== null && exitPlan()) return reject("plan");
    let cost = 0;
    let filled = 0;
    let matchedCash = 0;
    let matchedShares = 0;
    const orders = market.orderBook()[oppositeSide(side)];
    for (let index = orders.length - 1; index >= 0 && filled < size; index--) {
      const order = orders[index];
      if (price !== null && (side === "buy" ? order.price > price : order.price < price)) break;
      if (subscriptions.has(order.id)) return reject("self");
      const amount = Math.min(order.size, size - filled);
      if (claims().orders.has(order.id)) {
        matchedShares += amount;
        matchedCash += order.price * amount;
      }
      filled += amount;
      cost += order.price * amount;
    }
    if (price !== null && filled < size) {
      if (activeOrders().length >= capacity()) return reject("capacity");
      cost += (size - filled) * price;
    }
    const quantity = price === null ? filled : size;
    if (quantity === 0) return reject("empty");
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
    if (!marginEnabled() || price !== null) return { ...result, issue: side === "buy" ? "cash" : "shares" };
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

  const exitEstimate = createMemo(() => {
    const stock = portfolio().Stock;
    if (!stock) return null;
    const side = stock > 0 ? "sell" : "buy";
    const exit = quote(side, Math.abs(stock), null);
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
    kind: "partial-fill" | "filled" | "liquidation" | ExitCause,
  ) => {
    if (!size) return;
    if (side === "sell" || kind === "liquidation") cancelRecurring();
    const fee = cost * options.feeRate();
    const stock = portfolio().Stock;
    const quantity = side === "buy" ? size : -size;
    const debit = (side === "buy" ? cost : -cost) + fee;
    const nextStock = stock + quantity;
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
    orderUpgrades: orderUpgrades(),
    recurring: recurring(),
    orderHistory: { entries: orderHistory(), nextEntryId },
    portfolio: portfolio(),
    fees: fees(),
    positionBasis: positionBasis(),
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
    if (!plan.triggered && mark > plan.low && mark < plan.high) return;
    const gain = stock > 0 ? mark >= plan.high : mark <= plan.low;
    const triggered = plan.triggered ?? (gain ? "target" : "stop");
    setExitPlan({ ...plan, triggered });
    if (quote(side, Math.abs(stock), null).issue) return;
    const result = market.takeOrder(side, Math.abs(stock));
    fill(side, result.id, result.fulfilled, result.cost, triggered);
  };

  // Sample the best external offer once per interval. No accumulated orders
  // after a skip, no sweep into higher prices, and no drawing on margin.
  const checkRecurring = () => {
    const plan = recurring();
    if (!plan || !recurringActive() || time.time() < plan.nextAt) return;
    const next = { ...plan, checks: plan.checks + 1, nextAt: time.time() + recurringInterval };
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
      spent: plan.spent + debit,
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
    if (quote(side, Math.abs(Stock), null).issue === "liquidity") return;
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
    quote,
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
