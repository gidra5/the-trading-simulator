import { createRoot } from "solid-js";
import { afterEach, expect, test } from "vitest";
import { validBrokerage } from "../src/economy/account";
import { Resource } from "../src/economy/inventory";
import { advanceExchange, applyBroker, bindBroker, brokerMethods, compactExchange } from "../src/partners/exchange";
import { ProgressionMetric, ProgressionNode } from "../src/progression/data";
import { createGame, type Game } from "../src/routes/game/createGame";

const roots = new Set<VoidFunction>();
afterEach(() => {
  for (const dispose of roots) dispose();
  roots.clear();
});
const empty = () =>
  createRoot((dispose) => {
    roots.add(dispose);
    return createGame();
  });
const trader = () => {
  const game = empty();
  game.settings.setSeed(42);
  bindBroker(game, []);
  const { inventory, progression } = game.actor;
  inventory.addResource(Resource.Money, 51_000);
  progression.addMetric(ProgressionMetric.Handwork, 10);
  progression.advanceFrontier(ProgressionNode.Trading);
  progression.addMetric(ProgressionMetric.Trades, 10);
  progression.advanceFrontier(ProgressionNode.Journaling);
  progression.advanceFrontier(ProgressionNode.TradingAdvanced);
  progression.advanceFrontier(ProgressionNode.TradingLeverage);
  expect(applyBroker(game, "addMoney", [50_000])).toBe(true);
  return game;
};

const wire = (game: Game) => JSON.parse(JSON.stringify({ ...game.snapshot(), ...compactExchange(game) }));
const reconnect = (game: Game) => {
  const next = empty();
  next.restore(wire(game));
  bindBroker(next, []);
  return next;
};
const check = (game: Game) => {
  const { account, inventory } = game.actor;
  const snapshot = game.simulation.snapshot();
  expect(validBrokerage(account.snapshot(), inventory.circulation.balance("exchange"), snapshot)).toBe(true);
  for (const side of ["buy", "sell"] as const) {
    const expected = [...snapshot.ownedOrders.orders[side], ...account.activeOrders().filter((o) => o.side === side)];
    const orders = game.market.orderBook()[side];
    expect(orders).toHaveLength(expected.length);
    for (const order of orders) expect(expected.find((o) => o.id === order.id)).toMatchObject(order);
  }
};

test("a server accepts only licensed, validated broker commands, including cancellations by local order ID", () => {
  const locked = empty();
  expect(applyBroker(locked, "addMoney", [1])).toBe(false);
  const game = trader();
  const { account } = game.actor;
  const original = game.snapshot();
  for (const [method, args] of [
    ["restore", [{ portfolio: { Money: 1_000_000, Stock: 1_000_000 } }]],
    ["constructor", []],
    ["__proto__", []],
    ["reserveForPeers", [[], 99999]],
    ["addMoney", [Number.NaN]],
    ["addMoney", [-50001]],
    ["buySlots", [1]],
    ["placeLimitOrder", ["buy", 1, -1]],
    ["placeLimitOrder", ["buy", 0.00001, "2"]],
    ["placeLimitOrder", ["sell", Infinity, 1]],
    ["placeMarketOrder", ["__proto__", 2]],
    ["watchPosition", [200]],
    ["startRecurring", [{ limit: 1, budget: 100, lot: 1, spent: -500 }]],
    ["cancelActiveOrder", [{ id: 123 }]],
    ["cancelRecurring", []],
  ] as [string, unknown[]][])
    expect(applyBroker(game, method, args)).toBe(false);
  expect(game.snapshot()).toEqual(original);
  expect(brokerMethods).toHaveLength(8);
  expect(applyBroker(game, "placeLimitOrder", ["buy", 0.01, 2])).toBe(true);
  const order = account.activeOrders()[0];
  expect(applyBroker(game, "cancelActiveOrder", [{ ...order, size: 1_000_000, side: "sell", price: 0 }])).toBe(true);
  expect(account.activeOrders()).toEqual([]);
  expect(game.market.hasOrder(order.id)).toBe(false);
  expect(account.portfolio()).toEqual({ Money: 50_000, Stock: 0 });
  expect(applyBroker(game, "addMoney", [-100])).toBe(true);
  expect(account.portfolio().Money).toBe(49_900);
});

test("reconnected price-time priority and automatic purchases survive real market events", () => {
  let game = trader();
  advanceExchange(game, 12_000);
  const best = game.market.marketPriceSpread();
  expect(applyBroker(game, "placeLimitOrder", ["buy", best.buy - (best.buy - best.sell) / 100, 1])).toBe(true);
  const pending = game.actor.account.activeOrders()[0];
  expect(applyBroker(game, "placeLimitOrder", ["buy", 0.0001, 2])).toBe(true);
  const distant = game.actor.account.activeOrders()[1];
  game = reconnect(game);
  expect(game.actor.account.activeOrders()[0]).toEqual(pending);
  expect(game.market.priceHistory().length).toBeGreaterThan(1);
  for (let n = 0; n < 12 && game.market.hasOrder(pending.id); n++) {
    advanceExchange(game, 6_000);
    game = reconnect(game);
    check(game);
  }
  expect(game.market.hasOrder(pending.id)).toBe(false);
  expect(game.actor.account.portfolio().Stock).toBe(1);
  expect(game.actor.account.activeOrders()).toEqual([distant]);
  expect(applyBroker(game, "cancelActiveOrder", [distant.id])).toBe(true);
  expect(applyBroker(game, "watchPosition", [5])).toBe(true);
  game = reconnect(game);
  expect(game.actor.account.exitPlan()).not.toBeNull();
  expect(applyBroker(game, "watchPosition", [null])).toBe(true);
  expect(applyBroker(game, "startRecurring", [{ limit: 5, budget: 30, lot: 1 }])).toBe(true);
  const before = game.time.time();
  game = reconnect(game);
  advanceExchange(game, 33_000);
  expect(game.time.time()).toBeCloseTo(before + 33_000, 7);
  expect(game.actor.account.recurring()?.checks).toBe(2);
  expect(game.actor.account.portfolio().Stock).toBe(3);
  expect(applyBroker(game, "cancelRecurring", [])).toBe(true);
  expect(applyBroker(game, "placeMarketOrder", ["sell", 3])).toBe(true);
  expect(game.actor.account.portfolio().Stock).toBe(0);
  check(game);
});

test("other investors' holdings and open offers fence off the common exchange before any fill", () => {
  const first = trader();
  const second = trader();
  for (const game of [first, second]) advanceExchange(game, 18_000);
  expect(applyBroker(first, "placeMarketOrder", ["buy", 1])).toBe(true);
  expect(applyBroker(first, "placeLimitOrder", ["sell", 99_999, 1])).toBe(true);
  expect(applyBroker(first, "placeLimitOrder", ["buy", 0.01, 99_998])).toBe(true);
  second.actor.inventory.circulation.restore(first.actor.inventory.circulation.state());
  const invite = first.actor.account.snapshot();
  bindBroker(second, [invite]);
  const { account } = second.actor;
  expect(account.exchangeBalances().Stock).toBe(1);
  expect(account.exchangeBalances().Money).toBeCloseTo(first.actor.inventory.circulation.balance("exchange") - 99_999);
  expect(second.simulation.capital.reserved.Stock()).toBeLessThanOrEqual(1);
  expect(second.simulation.capital.reserved.Money()).toBeLessThanOrEqual(account.exchangeBalances().Money);
  expect(applyBroker(second, "placeLimitOrder", ["buy", 0.001, 2])).toBe(false);
  expect(account.quote("sell", 1, 100).issue).toBe("liquidity");
  advanceExchange(second, 12_000);
  expect(account.portfolio().Stock).toBe(0);
  expect(first.actor.account.snapshot()).toEqual(invite);
  check(second);
  bindBroker(second, []);
  expect(account.exchangeBalances().Stock).toBe(100_000);
});

test("a full partner desk fits in 60 kB with a replayable tape through repeated restores", { timeout: 30_000 }, () => {
  let game = trader();
  advanceExchange(game, 12_000);
  for (let i = 0; i < 3; i++) expect(applyBroker(game, "buySlots", [true])).toBe(true);
  expect(game.actor.account.capacity()).toBe(72);
  expect(applyBroker(game, "buySlots", [true])).toBe(false);
  for (let i = 0; i < 72; i++) expect(applyBroker(game, "placeLimitOrder", ["buy", 0.001, i + 1])).toBe(true);
  expect(applyBroker(game, "placeLimitOrder", ["buy", 0.001, 1])).toBe(false);
  const original = game.actor.account.activeOrders();
  const fullSweep = performance.now();
  game.simulation.tick(60_000);
  const elapsedFull = performance.now() - fullSweep;
  const { market, simulation, orchestrator } = game.snapshot();
  const raw = JSON.stringify({ market, simulation, orchestrator }).length;
  const compact = JSON.stringify(compactExchange(game)).length;
  expect(compact).toBeLessThan(raw / 3);
  const firstPrice = game.market.marketPriceSpread();
  game = reconnect(game);
  expect(game.market.marketPriceSpread()).toEqual(firstPrice);
  let largest = compact;
  const start = performance.now();
  for (let n = 0; n < 24; n++) {
    advanceExchange(game, 6_000);
    const revision = game.market.revision();
    largest = Math.max(largest, JSON.stringify(compactExchange(game)).length);
    game = reconnect(game);
    expect(game.market.revision()).toBe(revision);
    expect(game.actor.account.activeOrders()).toEqual(original);
    expect(game.market.priceHistory().length).toBeGreaterThan(1);
    check(game);
  }
  const elapsed = performance.now() - start;
  console.log({
    raw,
    compact,
    largest,
    fullMinuteMs: Math.round(elapsedFull),
    avgSixSecondCycleMs: Math.round(elapsed / 24),
  });
  expect(largest).toBeLessThan(60_000);
  expect(elapsed / 24).toBeLessThan(500);
  expect(game.time.time()).toBeCloseTo(216_000, 7);
});
