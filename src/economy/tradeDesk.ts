import { batch } from "solid-js";
import { goods, type DistrictSnapshot, type Good } from "./district";
import { Resource, resourceValues, type InventoryState } from "./inventory";

const { Money } = Resource;
export const signals = [
  "always",
  "below",
  "above",
  "demand",
  "bid",
  "ask",
  "indexHigh",
  "indexLow",
  "freshHigh",
  "freshLow",
] as const;
export const orderLimit = 6;
type Pair = { give: Resource; take: Resource };
type Ticket = Pair & { units: number };
export type Instruction = Ticket & {
  limit: number;
  reserve: number;
  signal: (typeof signals)[number];
  watch: Good;
  threshold: number;
  repeats: number;
  interval: number;
  lifetime: number;
};
type Order = Instruction & { id: number; active: boolean; due: number; expires: number; left: number };
const events = ["spot", "fill", "cancel", "expire"] as const;
type Receipt = {
  cycle: number;
  id: number;
  event: (typeof events)[number];
  give: Resource;
  take: Resource;
  paid: number;
  received: number;
};
// Keep a single set of local closes in cents. This recovers all directed
// pair histories without storing an entry for every possible combination.
const windowSize = 48;
type Close = { cycle: number; bid: number[]; ask: number[]; value: number[]; fee: number };
export const newBook = () => ({ serial: 0, orders: [] as Order[], history: [] as Receipt[], samples: [] as Close[] });
type Book = ReturnType<typeof newBook>;

const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
const bounded = (n: number, max: number) => count(n) && n > 0 && n <= max;
const value = (n: number) => n >= 0 && n <= 1_000_000;
const amount = (asset: Resource, n: number) =>
  value(n) && (asset === Money ? Math.round(n * 100) / 100 === n : count(n));
const pair = ({ give, take }: Pair) => give !== take && resourceValues.includes(give) && resourceValues.includes(take);
const ticket = (t: Ticket) => pair(t) && bounded(t.units, 10);

function validRule(r: Instruction) {
  return (
    ticket(r) &&
    amount(r.take === Money ? Money : r.give, r.limit) &&
    r.limit > 0 &&
    amount(r.give, r.reserve) &&
    signals.includes(r.signal) &&
    goods.includes(r.watch) &&
    typeof r.threshold === "number" &&
    value(r.threshold) &&
    bounded(r.repeats, 50) &&
    bounded(r.interval, 60) &&
    bounded(r.lifetime, 600)
  );
}

export function validBook(book: Book) {
  return (
    count(book.serial) &&
    book.orders.length <= orderLimit &&
    book.history.length <= 12 &&
    book.samples.length <= windowSize &&
    book.samples.every(
      (row, i) =>
        count(row.cycle) &&
        (!i || row.cycle > book.samples[i - 1].cycle) &&
        (row.fee === 10 || row.fee === 11) &&
        [row.bid, row.ask, row.value].every(
          (prices) => prices.length === goods.length && prices.every((cents) => bounded(cents, 100_000_000)),
        ),
    ) &&
    book.orders.every(
      (r) =>
        validRule(r) &&
        bounded(r.id, book.serial) &&
        typeof r.active === "boolean" &&
        count(r.due) &&
        count(r.expires) &&
        bounded(r.left, r.repeats),
    ) &&
    new Set(book.orders.map((r) => r.id)).size === book.orders.length &&
    book.history.every(
      (h) =>
        pair(h) &&
        events.includes(h.event) &&
        count(h.cycle) &&
        (h.event === "spot" ? h.id === 0 : bounded(h.id, book.serial)) &&
        amount(h.give, h.paid) &&
        amount(h.take, h.received),
    )
  );
}

type CashTrade = "sale" | "purchase";
export type Exchange = {
  trader: () => boolean;
  index: () => number;
  demand: () => Good;
  quote: (g: Good, units: number, kind: CashTrade) => number;
  execute: (g: Good, units: number, kind: CashTrade) => void;
};

export function createTradeDesk(
  read: () => DistrictSnapshot,
  write: (book: Book) => void,
  inventory: InventoryState,
  capacity: () => number,
  enabled: () => boolean,
  barter: {
    quote: (give: Good, take: Good, units: number) => { cost: number; status: string };
    swap: (give: Good, take: Good, units: number) => void;
    value: (g: Good) => number;
    fee: () => number;
  },
  market: Exchange,
) {
  const book = () => read().auction.book;
  const stock = inventory.resources;
  const quote = (t: Ticket) => {
    const { give, take, units } = t;
    if (!ticket(t) || !enabled()) return { paid: 0, received: 0, status: "invalid" } as const;
    const offer = give !== Money && take !== Money ? barter.quote(give, take, units) : null;
    const paid = offer?.cost ?? (give === Money && take !== Money ? market.quote(take, units, "purchase") : units);
    const received = take === Money && give !== Money ? market.quote(give, units, "sale") : units;
    const status =
      (take !== Money && inventory.circulation.available(take) < units) ||
      (take === Money && inventory.circulation.balance("wholesale") < received)
        ? "empty"
        : offer?.status === "closed"
          ? "cooldown"
          : stock()[give] < paid
            ? "short"
            : take !== Money && stock()[take] + received > capacity()
              ? "full"
              : "ready";
    return { paid, received, status } as const;
  };
  const close = (): Close => ({
    cycle: read().cycle,
    bid: goods.map((g) => Math.round(market.quote(g, 1, "sale") * 100)),
    ask: goods.map((g) => Math.round(market.quote(g, 1, "purchase") * 100)),
    value: goods.map(barter.value),
    fee: barter.fee(),
  });
  const rate = ({ give, take }: Pair, sample: Close | null) => {
    if (take === Money && give !== Money)
      return sample ? sample.bid[goods.indexOf(give)] / 100 : market.quote(give, 1, "sale");
    if (give === Money && take !== Money)
      return sample ? sample.ask[goods.indexOf(take)] / 100 : market.quote(take, 1, "purchase");
    if (give === Money || take === Money) throw new Error("A pair needs a good");
    const worth = (g: Good) => (sample ? sample.value[goods.indexOf(g)] : barter.value(g));
    return (worth(take) * (sample?.fee ?? barter.fee())) / (worth(give) * 10);
  };
  const tape = (pair: Pair) => {
    const cycle = read().cycle;
    const points = book()
      .samples.filter((s) => s.cycle < cycle)
      .map((s) => ({ cycle: s.cycle, value: rate(pair, s) }));
    const prior = points.slice(-12).map((p) => p.value);
    const current = rate(pair, null);
    const trend =
      prior.length < 3
        ? "warming"
        : current > Math.max(...prior)
          ? "freshHigh"
          : current < Math.min(...prior)
            ? "freshLow"
            : "inside";
    points.push({ cycle, value: current });
    return { points, current, trend, change: current / points[0].value - 1 } as const;
  };
  const measure = (r: Instruction) => {
    switch (r.signal) {
      case "always":
        return 0;
      case "freshHigh":
      case "freshLow":
        return tape(r).trend === r.signal ? 1 : 0;
      case "demand":
        return market.demand() === r.watch ? 1 : 0;
      case "below":
      case "above":
        return stock()[r.watch];
      case "bid":
        return market.quote(r.watch, 1, "sale");
      case "ask":
        return market.quote(r.watch, 1, "purchase");
      case "indexHigh":
      case "indexLow":
        return Math.round(market.index() * 10000) / 10000;
    }
  };
  const meets = (r: Instruction) => {
    const n = measure(r);
    switch (r.signal) {
      case "always":
        return true;
      case "freshHigh":
      case "freshLow":
      case "demand":
        return n === 1;
      case "indexHigh":
      case "above":
      case "bid":
        return n >= r.threshold;
      case "indexLow":
      case "below":
      case "ask":
        return n <= r.threshold;
    }
  };
  const status = (r: Instruction) => {
    if (!validRule(r)) return "invalid";
    if (!meets(r)) return "signal";
    const q = quote(r);
    if (r.take === Money ? q.received < r.limit : q.paid > r.limit) return "limit";
    if (q.status !== "ready") return q.status;
    if (stock()[r.give] < q.paid + r.reserve - 1e-9) return "reserve";
    return "ready";
  };
  const state = (order: Order) => (!order.active ? "paused" : order.due > read().cycle + 1 ? "waiting" : status(order));
  const record = (t: Ticket, id: number, event: Receipt["event"], paid: number, received: number) => {
    const entry = { cycle: read().cycle, id, event, give: t.give, take: t.take, paid, received };
    write({ ...book(), history: [entry, ...book().history.slice(0, 11)] });
  };
  const execute = (t: Ticket, id: number) => {
    const { give, take, units } = t;
    const q = quote(t);
    if (q.status !== "ready") return false;
    const cash = stock().Money;
    if (give === Money && take !== Money) market.execute(take, units, "purchase");
    else if (take === Money && give !== Money) market.execute(give, units, "sale");
    else if (give !== Money && take !== Money) barter.swap(give, take, units);
    // Tax and shareholder payments settle in the same transaction. The
    // receipt shows spendable cash, while the limit is on the gross quote.
    const net = take === Money ? Math.round((stock().Money - cash) * 100) / 100 : q.received;
    record(t, id, id ? "fill" : "spot", q.paid, net);
    return true;
  };
  const change = (orders: Order[]) => write({ ...book(), orders });
  const place = (r: Instruction, replacing: number | null) => {
    const b = book();
    if (!enabled() || !validRule(r)) return false;
    const current = b.orders.find((o) => o.id === replacing);
    if (replacing === null ? b.orders.length >= orderLimit : !current) return false;
    const id = replacing ?? b.serial + 1;
    const placed = {
      ...r,
      id,
      due: read().cycle + 1,
      expires: read().cycle + r.lifetime,
      active: true,
      left: r.repeats,
    };
    if (current) {
      if ((Object.keys(placed) as (keyof Order)[]).every((key) => placed[key] === current[key])) return false;
      change(b.orders.map((o) => (o === current ? placed : o)));
    } else write({ ...b, serial: id, orders: [...b.orders, placed] });
    return true;
  };
  const cancel = (id: number) =>
    batch(() => {
      const r = book().orders.find((o) => o.id === id);
      if (!r) return;
      change(book().orders.filter((o) => o.id !== id));
      record(r, id, "cancel", 0, 0);
    });
  const first = (id: number) => {
    const selected = book().orders.find((o) => o.id === id);
    if (selected && book().orders[0] !== selected) change([selected, ...book().orders.filter((o) => o.id !== id)]);
  };
  // Ordered rules are a small declarative program. Settle at most one
  // instruction per cycle, so an input cannot cascade into an instant loop.
  const tick = () => {
    if (!enabled() && !book().orders.length) return;
    const now = read().cycle;
    let filled = false;
    const next: Order[] = [];
    for (const order of book().orders) {
      let current = order;
      if (
        !filled &&
        enabled() &&
        order.active &&
        order.due <= now &&
        now <= order.expires &&
        status(order) === "ready" &&
        execute(order, order.id)
      ) {
        filled = true;
        if (order.left === 1) continue;
        current = { ...order, left: order.left - 1, due: now + order.interval };
      }
      if (now >= current.expires) record(current, current.id, "expire", 0, 0);
      else next.push(current);
    }
    const b = book();
    const orders = filled || next.length !== b.orders.length ? next : b.orders;
    if (enabled()) write({ ...b, orders, samples: [...b.samples.slice(1 - windowSize), close()] });
    else if (orders !== b.orders) change(orders);
  };
  return {
    enabled,
    tape,
    quote,
    measure,
    state,
    status,
    tick,
    place,
    cancel,
    first,
    spot: (t: Ticket) => batch(() => execute(t, 0)),
    toggle: (id: number) => {
      const { orders } = book();
      if (!orders.some((r) => r.id === id)) return;
      change(orders.map((r) => (r.id === id ? { ...r, active: !r.active } : r)));
    },
  };
}
