import { batch } from "solid-js";
import type { Account, AccountSnapshot } from "../economy/account";
import { compareOrders, type RestingOrder } from "../market/order";
import { ProgressionNode } from "../progression/data";
import type { Game, GameSnapshot } from "../routes/game/createGame";

type Exchange = Pick<GameSnapshot, "market" | "simulation" | "orchestrator">;
const sides = ["buy", "sell"] as const;
const makerDepth = 36;
const openOffers = 72;
const tapeLength = 64;

// The server sends a small, replayable book. Only NPC quotes far from the
// market can be dropped. A player keeps every order and its queue identity.
export function compactExchange(game: Game): Exchange {
  const { market, simulation, orchestrator } = game.snapshot();
  const current = game.market.orderBook();
  const owned = simulation.ownedOrders.orders;
  const capital = simulation.capital;
  const retained = { buy: new Map<number, RestingOrder>(), sell: new Map<number, RestingOrder>() };
  const omitted = new Set<number>();
  const offers = new Set(game.actor.account.activeOrders().map((order) => order.id));
  const held = { Money: 0, Stock: 0 };
  for (const side of sides) {
    const orders = current[side];
    const asset = side === "buy" ? "Money" : "Stock";
    let count = 0;
    for (let i = orders.length - 1; i >= 0; i--) {
      const order = orders[i];
      if (!offers.has(order.id)) {
        const cost = side === "buy" ? order.size * order.price : order.size;
        if (count >= makerDepth || held[asset] + cost > capital.total[asset]) {
          omitted.add(order.id);
          continue;
        }
        held[asset] += cost;
        count++;
      }
      retained[side].set(order.id, { ...order });
    }
    owned[side] = owned[side].filter((order) => retained[side].has(order.id));
  }
  capital.reserved = held;

  // Walk the recent tape backwards from the retained book to produce its
  // exact starting checkpoint. Replay still drives candles and market depth.
  const { checkpoint, history } = market.orderBook;
  let start = history.length;
  let changesLeft = tapeLength;
  while (start && start > history.length - tapeLength) {
    const entry = history[start - 1];
    entry.changes = entry.changes.filter((change) => !omitted.has(change.order.id));
    if (entry.changes.length > changesLeft) break;
    changesLeft -= entry.changes.length;
    for (let i = entry.changes.length - 1; i >= 0; i--) {
      const change = entry.changes[i];
      const order = change.order;
      if (change.kind === "add") retained[change.side].delete(order.id);
      else retained[change.side].set(order.id, change.kind === "remove" ? order : { ...order, size: change.prevSize });
    }
    start--;
  }
  if (start) {
    checkpoint.timestamp = history[start - 1].timestamp;
    checkpoint.revision = history[start - 1].revision;
  }
  market.orderBook.history = history.slice(start);
  for (const side of sides)
    checkpoint.orderBook[side] = [...retained[side].values()].sort((a, b) => compareOrders(a, side, b));
  // Older news has already moved prices. Keep the recent modifiers bounded
  // even when a room stays open for days without a market regime change.
  orchestrator.marketParameterEffectInstances = orchestrator.marketParameterEffectInstances?.slice(-6);
  return { market, simulation, orchestrator };
}

// Peer commitments are projected from the other seats at activation, never
// accepted from a client or persisted as a second exchange balance.
export function bindBroker(game: Game, peers: AccountSnapshot[]) {
  const { account } = game.actor;
  batch(() => {
    account.reserveForPeers(peers, openOffers);
    const { reserved, total } = game.simulation.capital;
    if (reserved.Money() <= total.Money() && reserved.Stock() <= total.Stock()) return;
    // Another seat used cash or stock while this book was inactive. Retire
    // unfunded makers before matching, without posting any artificial fills.
    const { market, simulation } = compactExchange(game);
    const previous = account.snapshot();
    game.market.restore(market);
    game.simulation.restore(simulation);
    account.restore(previous);
    account.reserveForPeers(peers, openOffers);
  });
}

export function advanceExchange(game: Game, ms: number) {
  // Thin market events across the whole interval. The simulation still
  // advances its full clock, including quiet periods between matches.
  for (let left = ms; left > 0; left -= 6_000) game.simulation.tick(Math.min(left, 6_000), 1 / 20);
}

export const brokerMethods = [
  "addMoney",
  "buySlots",
  "placeMarketOrder",
  "placeLimitOrder",
  "cancelActiveOrder",
  "watchPosition",
  "startRecurring",
  "cancelRecurring",
] as const satisfies readonly (keyof Account)[];

const quantity = (n: unknown): n is number => typeof n === "number" && n >= 1e-8 && n <= 1e9;

// Never apply a quoted price, a cash delta from a fill, or a portfolio from
// the wire. The local matcher and account perform all checks and settlement.
export function applyBroker(game: Game, method: string, args: unknown[]): boolean {
  const { account, progression, needs, sleep } = game.actor;
  if (!Array.isArray(args) || !progression.isComplete(ProgressionNode.Trading) || needs.dead() || sleep.sleeping())
    return false;
  const [first, second, third] = args;
  switch (method) {
    case "addMoney":
      return args.length === 1 && typeof first === "number" && quantity(Math.abs(first)) && account.addMoney(first);
    case "buySlots":
      return args.length === 1 && typeof first === "boolean" && account.buySlots(first);
    case "placeMarketOrder":
      return (
        args.length === 2 &&
        (first === "buy" || first === "sell") &&
        quantity(second) &&
        account.placeMarketOrder(first, second) !== null
      );
    case "placeLimitOrder":
      return (
        args.length === 3 &&
        (first === "buy" || first === "sell") &&
        quantity(second) &&
        quantity(third) &&
        account.placeLimitOrder(first, second, third) !== null
      );
    case "cancelActiveOrder": {
      if (args.length !== 1) return false;
      const id = first && typeof first === "object" && "id" in first ? first.id : first;
      const order = account.activeOrders().find((order) => order.id === id);
      if (!order) return false;
      account.cancelActiveOrder(order);
      return true;
    }
    case "watchPosition": {
      if (args.length !== 1 || (first !== null && first !== 2 && first !== 5 && first !== 10)) return false;
      const previous = account.exitPlan();
      account.watchPosition(first);
      return previous !== account.exitPlan();
    }
    case "startRecurring": {
      if (
        args.length !== 1 ||
        !first ||
        typeof first !== "object" ||
        Object.keys(first).length !== 3 ||
        !("limit" in first) ||
        !("lot" in first) ||
        !("budget" in first)
      )
        return false;
      const { limit, lot, budget } = first;
      return quantity(limit) && quantity(lot) && quantity(budget) && account.startRecurring({ limit, lot, budget });
    }
    case "cancelRecurring":
      if (args.length || !account.recurringActive()) return false;
      account.cancelRecurring();
      return true;
    default:
      return false;
  }
}
