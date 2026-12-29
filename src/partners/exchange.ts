import { batch, createRoot } from "solid-js";
import { createAccount, type Account } from "../economy/account";
import { compareOrders, type RestingOrder } from "../market/order";
import { progressionGraph, ProgressionNode } from "../progression/data";
import { createProgression } from "../progression/interface";
import type { Game, GameSnapshot } from "../routes/game/createGame";

type Exchange = Pick<GameSnapshot, "market" | "simulation" | "orchestrator">;
const sides = ["buy", "sell"] as const;
const makerDepth = 36;
export const openOffers = 72;
// Retain quote changes across longer runs of fills at the same price.
const tapeLength = 96;

// A hosted solo save must account for every reconstructed quote exactly
// once. Otherwise a fill could reward two owners or settle against nobody.
export function validOpeningBook(game: Game): boolean {
  const account = game.actor.account.activeOrders();
  if (account.length > openOffers) return false;
  const { buy, sell } = game.simulation.snapshot().ownedOrders.orders;
  const owners = [...account, ...buy, ...sell];
  const pending = new Map(owners.map((order) => [order.id, order]));
  if (pending.size !== owners.length) return false;
  const book = game.market.orderBook();
  if (book.buy.length && book.sell.length && book.buy.at(-1)!.price >= book.sell.at(-1)!.price) return false;
  for (const side of sides) {
    for (const order of book[side]) {
      const owner = pending.get(order.id);
      if (owner?.side !== side || owner.size !== order.size || owner.price !== order.price) return false;
      pending.delete(order.id);
    }
  }
  return pending.size === 0;
}

// The server sends a small, replayable book. Only NPC quotes far from the
// market can be dropped. A player keeps every order and its queue identity.
function trimExchange(game: Game): Exchange {
  // A founder without Trading can still be driving the market for peers with charts.
  const { market, simulation, orchestrator } = game.snapshotExchange(true);
  const current = game.market.orderBook();
  const owned = simulation.ownedOrders.orders;
  const capital = simulation.capital;
  const retained = { buy: new Map<number, RestingOrder>(), sell: new Map<number, RestingOrder>() };
  const omitted = new Set<number>();
  const makers = new Set([...owned.buy, ...owned.sell].map((order) => order.id));
  const held = { Money: 0, Stock: 0 };
  for (const side of sides) {
    const orders = current[side];
    const asset = side === "buy" ? "Money" : "Stock";
    let count = 0;
    for (let i = orders.length - 1; i >= 0; i--) {
      const order = orders[i];
      if (makers.has(order.id)) {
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
  orchestrator.marketParameterEffectInstances = orchestrator.marketParameterEffectInstances.slice(-6);
  return { market, simulation, orchestrator };
}

const rooms = new WeakMap<Game, { peers: GameSnapshot[]; dispose: VoidFunction }>();

export function compactExchange(game: Game): Exchange {
  const snapshot = trimExchange(game);
  // One checkpoint per room, with separate personal clocks and random streams.
  for (const peer of rooms.get(game)?.peers ?? []) Object.assign(peer, snapshot);
  return snapshot;
}

export function unbindBroker(game: Game) {
  const room = rooms.get(game);
  if (!room) return;
  room.dispose();
  rooms.delete(game);
  game.actor.account.reserveForPeers([], Infinity);
}

// Attach other founders' offers to the same matcher and settle both ends
// against the shared ledger. Their private clocks and automations run only
// when their own turn comes around.
export function bindBroker(game: Game, peers: GameSnapshot[]) {
  unbindBroker(game);
  const { account, inventory } = game.actor;
  const reserve = () =>
    account.reserveForPeers(
      peers.map((peer) => peer.actor.account),
      openOffers,
    );
  createRoot((dispose) => {
    rooms.set(game, { peers, dispose });
    batch(() => {
      reserve();
      const { reserved, total } = game.simulation.capital;
      if (reserved.Money() > total.Money() || reserved.Stock() > total.Stock()) {
        // Retire unfunded NPC offers before matching, without posting any fills.
        const { market, simulation } = trimExchange(game);
        const previous = account.snapshot();
        game.market.restore(market);
        game.simulation.restore(simulation);
        account.restore(previous);
        reserve();
      }
      for (const peer of peers) {
        if (!peer.actor.account.activeOrders.length) continue;
        const progression = createProgression(progressionGraph);
        progression.restore({ ...peer.actor.progression, scheduler: { nodes: [] } });
        const maker = createAccount(
          {
            inventory,
            market: game.market,
            time: game.time,
            progression,
            feeRate: () =>
              (peer.district.work.deals.Trading === "partner" ? 0.00005 : 0.0001) *
              (peer.district.academy.mastery.Trading === "mentor" ? 0.5 : 1),
            debtCapitalizationRate: () => 0,
            maintenanceMargin: () => 0.05,
          },
          () => {
            peer.actor.account = maker.snapshot();
            // Count each maker fill as a trade. Keep the queue on their
            // own seat so it runs when that founder next takes a turn.
            peer.actor.progression = { ...progression.snapshot(), scheduler: peer.actor.progression.scheduler };
            reserve();
          },
        );
        maker.restore(peer.actor.account);
      }
    });
  });
}

export function advanceExchange(game: Game, ms: number, drive = true) {
  // One seat advances the shared book. Every seat ages exactly once, even
  // offline, so interest and recurring checks follow its personal clock.
  for (let left = ms; left > 0; left -= 6_000) {
    const dt = Math.min(left, 6_000);
    if (drive) game.simulation.tick(dt, 1 / 20);
    else game.time.advance(dt);
  }
}

export const brokerMethods = [
  "addMoney",
  "buySlots",
  "placeMarketOrder",
  "placeLimitOrder",
  "placeLadderOrder",
  "cancelActiveOrder",
  "watchPosition",
  "startRecurring",
  "cancelRecurring",
] as const satisfies readonly (keyof Account)[];

export const quantity = (n: unknown): n is number => typeof n === "number" && n >= 1e-8 && n <= 1e9;

// Never apply a quoted price, a cash delta from a fill, or a portfolio from
// the wire. The local matcher and account perform all checks and settlement.
export function applyBroker(game: Game, method: string, args: unknown[]): boolean {
  const { account, progression, needs, sleep } = game.actor;
  if (!Array.isArray(args) || !progression.isComplete(ProgressionNode.Trading) || needs.dead() || sleep.sleeping())
    return false;
  const [first, second, third, fourth, fifth] = args;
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
        args.length === 4 &&
        (first === "buy" || first === "sell") &&
        quantity(second) &&
        quantity(third) &&
        (fourth === "gtc" || fourth === "postOnly" || fourth === "ioc") &&
        account.placeLimitOrder(first, second, third, fourth) !== null
      );
    case "placeLadderOrder":
      return (
        args.length === 5 &&
        (first === "buy" || first === "sell") &&
        quantity(second) &&
        quantity(third) &&
        quantity(fourth) &&
        quantity(fifth) &&
        account.placeLadderOrder(first, second, third, fourth, fifth) !== null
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
      if (
        args.length !== 2 ||
        typeof second !== "boolean" ||
        (first !== null && first !== 2 && first !== 5 && first !== 10)
      )
        return false;
      const previous = account.exitPlan();
      account.watchPosition(first, second);
      return previous !== account.exitPlan();
    }
    case "startRecurring": {
      if (
        args.length !== 1 ||
        !first ||
        typeof first !== "object" ||
        Object.keys(first).length !== 4 ||
        !("side" in first) ||
        (first.side !== "buy" && first.side !== "sell") ||
        !("limit" in first) ||
        !("lot" in first) ||
        !("budget" in first)
      )
        return false;
      const { limit, lot, budget } = first;
      return (
        quantity(limit) &&
        quantity(lot) &&
        quantity(budget) &&
        account.startRecurring({ side: first.side, limit, lot, budget })
      );
    }
    case "cancelRecurring":
      if (args.length || !account.recurringActive()) return false;
      account.cancelRecurring();
      return true;
    default:
      return false;
  }
}
