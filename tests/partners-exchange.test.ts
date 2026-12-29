import { saveFormat, validSave } from "../src/routes/game/saveFormat";
import { trainSeat } from "./trainSeat";
import { batch, createRoot } from "solid-js";
import { afterEach, expect, test } from "vitest";
import { accounts } from "../src/economy/circulation";
import { cycleMs } from "../src/economy/district";
import { validBrokerage } from "../src/economy/account";
import { Resource } from "../src/economy/inventory";
import { applyCommand, recordCommands, type Command } from "../src/partners/commands";
import {
  advanceExchange,
  applyBroker,
  bindBroker,
  brokerMethods,
  compactExchange,
  unbindBroker,
  validOpeningBook,
} from "../src/partners/exchange";
import { openWorld, joinWorld, removeFounder, simulateWorld, viewWorld } from "../src/partners/world";
import { ProgressionNode } from "../src/progression/data";
import { createGame, type Game, type GameSnapshot } from "../src/routes/game/createGame";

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
  progression.grant(ProgressionNode.TradingLeverage);
  progression.grant(ProgressionNode.RecurringOrders);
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
const check = (game: Game, peers: GameSnapshot[] = []) => {
  const { account } = game.actor;
  const snapshot = game.simulation.snapshot();
  expect(validBrokerage(account.snapshot(), account.exchangeBalances(), snapshot)).toBe(true);
  for (const side of ["buy", "sell"] as const) {
    const expected = [
      ...snapshot.ownedOrders.orders[side],
      ...account.activeOrders().filter((o) => o.side === side),
      ...peers.flatMap((p) => p.actor.account.activeOrders.filter((o) => o.side === side)),
    ];
    const orders = game.market.orderBook()[side];
    expect(orders).toHaveLength(expected.length);
    for (const order of orders) expect(expected.find((o) => o.id === order.id)).toMatchObject(order);
  }
};

test("a room resumes trading with its saved market regime", () => {
  const game = trader();
  const snapshot = game.snapshot();
  snapshot.orchestrator.regime = "turbulent";
  game.restore(snapshot);
  const resumed = reconnect(game);
  expect(resumed.economy.regime()).toBe("turbulent");
  resumed.simulation.tick(1000, 1 / 20);
  check(resumed);
});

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
    ["placeLimitOrder", ["buy", 1, -1, "gtc"]],
    ["placeLimitOrder", ["buy", 0.00001, "2", "gtc"]],
    ["placeLimitOrder", ["sell", Infinity, 1, "gtc"]],
    ["placeMarketOrder", ["__proto__", 2]],
    ["watchPosition", [200, false]],
    ["placeLimitOrder", ["buy", 1, 1, "other"]],
    ["placeLadderOrder", ["buy", 1, 2, 1, 100]],
    ["startRecurring", [{ side: "other", limit: 1, budget: 2, lot: 1 }]],
    ["startRecurring", [{ side: "buy", limit: 1, budget: 100, lot: 1, spent: -500 }]],
    ["cancelActiveOrder", [{ id: 123 }]],
    ["cancelRecurring", []],
  ] as [string, unknown[]][])
    expect(applyBroker(game, method, args)).toBe(false);
  expect(game.snapshot()).toEqual(original);
  expect(brokerMethods).toHaveLength(9);
  expect(applyBroker(game, "placeLimitOrder", ["buy", 0.01, 2, "gtc"])).toBe(true);
  const order = account.activeOrders()[0];
  expect(applyBroker(game, "cancelActiveOrder", [{ ...order, size: 1_000_000, side: "sell", price: 0 }])).toBe(true);
  expect(account.activeOrders()).toEqual([]);
  expect(game.market.hasOrder(order.id)).toBe(false);
  expect(account.portfolio()).toEqual({ Money: 50_000, Stock: 0 });
  expect(applyBroker(game, "addMoney", [-100])).toBe(true);
  expect(account.portfolio().Money).toBe(49_900);
});

test("solo and partner orders respect separate training for limits, automation and margin", () => {
  const game = empty();
  const { account, inventory, progression } = game.actor;
  const send = (method: (typeof brokerMethods)[number], ...args: unknown[]) => applyBroker(game, method, args);
  inventory.addResource(Resource.Money, 100);
  game.market.makeOrder("sell", { price: 1, size: 200 });
  game.market.makeOrder("buy", { price: 0.9, size: 200 });
  expect(account.addMoney(100)).toBe(false);
  expect(account.quote("buy", 1, null, "gtc").issue).toBe("locked");
  expect(account.placeMarketOrder("buy", 1)).toBeNull();
  expect(send("placeMarketOrder", "buy", 1)).toBe(false);

  progression.grant(ProgressionNode.Trading);
  expect(send("addMoney", 100)).toBe(true);
  expect(send("placeMarketOrder", "buy", 1)).toBe(true);
  expect(account.orderHistory()).toEqual([]);
  expect(send("placeLimitOrder", "buy", 0.5, 1, "gtc")).toBe(false);
  progression.grant(ProgressionNode.Journaling);
  expect(send("placeMarketOrder", "buy", 1)).toBe(true);
  expect(account.orderHistory()).toHaveLength(1);
  expect(account.quote("buy", 1, 0.5, "gtc").issue).toBe("locked");

  progression.grant(ProgressionNode.LimitOrders);
  expect(send("placeLimitOrder", "buy", 0.5, 1, "gtc")).toBe(true);
  expect(send("cancelActiveOrder", account.activeOrders()[0].id)).toBe(true);
  for (const mode of ["postOnly", "ioc"]) expect(send("placeLimitOrder", "buy", 0.5, 1, mode)).toBe(false);
  expect(send("placeLadderOrder", "buy", 0.4, 0.5, 1, 2)).toBe(false);
  expect(send("buySlots", false)).toBe(false);
  expect(send("watchPosition", 5, false)).toBe(false);

  progression.grant(ProgressionNode.TradingAdvanced);
  expect(send("watchPosition", 5, false)).toBe(true);
  expect(send("watchPosition", null, false)).toBe(true);
  expect(send("buySlots", false)).toBe(true);
  expect(send("placeLimitOrder", "buy", 0.5, 1, "ioc")).toBe(true);
  const plan = { side: "buy", lot: 1, limit: 1, budget: 10 };
  expect(send("startRecurring", plan)).toBe(false);
  expect(account.quote("buy", 90, null, "gtc").issue).toBe("cash");
  progression.grant(ProgressionNode.RecurringOrders);
  expect(send("startRecurring", plan)).toBe(true);
  expect(send("cancelRecurring")).toBe(true);
  expect(send("placeMarketOrder", "buy", 90)).toBe(false);
  progression.grant(ProgressionNode.TradingLeverage);
  expect(send("placeMarketOrder", "buy", 90)).toBe(true);
  expect(account.portfolio().Money).toBeLessThan(0);
});

test("reconnected price-time priority and automatic purchases survive real market events", () => {
  let game = trader();
  advanceExchange(game, 12_000);
  const best = game.market.marketPriceSpread();
  expect(applyBroker(game, "placeLimitOrder", ["buy", best.buy - (best.buy - best.sell) / 100, 1, "gtc"])).toBe(true);
  const pending = game.actor.account.activeOrders()[0];
  expect(applyBroker(game, "placeLimitOrder", ["buy", 0.0001, 2, "gtc"])).toBe(true);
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
  expect(applyBroker(game, "watchPosition", [5, false])).toBe(true);
  game = reconnect(game);
  expect(game.actor.account.exitPlan()).not.toBeNull();
  expect(applyBroker(game, "watchPosition", [null, false])).toBe(true);
  expect(applyBroker(game, "startRecurring", [{ side: "buy", limit: 5, budget: 30, lot: 1 }])).toBe(true);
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
  expect(applyBroker(first, "placeLimitOrder", ["sell", 99_999, 1, "gtc"])).toBe(true);
  expect(applyBroker(first, "placeLimitOrder", ["buy", 0.01, 99_998, "gtc"])).toBe(true);
  second.restore({ ...second.snapshot(), ...compactExchange(first) });
  second.actor.inventory.circulation.restore(first.actor.inventory.circulation.state());
  const invite = first.snapshot();
  bindBroker(second, [invite]);
  const { account } = second.actor;
  expect(account.exchangeBalances().Stock).toBe(1);
  expect(account.exchangeBalances().Money).toBeCloseTo(first.actor.inventory.circulation.balance("exchange") - 99_999);
  expect(second.simulation.capital.reserved.Stock()).toBeLessThanOrEqual(1);
  expect(second.simulation.capital.reserved.Money()).toBeLessThanOrEqual(account.exchangeBalances().Money);
  expect(applyBroker(second, "placeLimitOrder", ["buy", 0.001, 2, "gtc"])).toBe(false);
  expect(account.quote("sell", 1, 100, "gtc").issue).toBe("liquidity");
  advanceExchange(second, 12_000);
  expect(account.portfolio().Stock).toBe(0);
  expect(first.actor.account.snapshot()).toEqual(invite.actor.account);
  check(second, [invite]);
  bindBroker(second, []);
  expect(account.exchangeBalances().Stock).toBe(100_000);
});

test("recorded brokerage controls replay on the server without accepting client fills", () => {
  const client = trader();
  advanceExchange(client, 12_000);
  const server = reconnect(client);
  const sent: Command[] = [];
  const undo = recordCommands(client, (cmd) => sent.push(JSON.parse(JSON.stringify(cmd))));
  const { account } = client.actor;
  account.addMoney(-1);
  account.buySlots(true);
  account.placeMarketOrder("buy", 2);
  account.watchPosition(5, false);
  account.watchPosition(null, false);
  account.startRecurring({ side: "buy", limit: 5, lot: 1, budget: 10 });
  account.cancelRecurring();
  account.placeLimitOrder("buy", 0.0001, 2, "gtc");
  account.placeLadderOrder("buy", 0.0001, 0.0002, 2, 2);
  account.cancelActiveOrder(account.activeOrders()[0]);
  undo();
  expect(new Set(sent.map((cmd) => cmd.method))).toEqual(new Set(brokerMethods));
  expect(sent.at(-1)?.args).toEqual([expect.any(Number)]);
  for (const command of sent) expect(applyCommand(server, command), command.method).toBe(true);
  expect(server.actor.account.snapshot()).toEqual(account.snapshot());
  expect(server.actor.inventory.circulation.balance("exchange")).toEqual(
    client.actor.inventory.circulation.balance("exchange"),
  );
});

test("one shared price tape settles partial and complete fills with an offline founder", () => {
  const seller = trader();
  const buyer = trader();
  advanceExchange(seller, 12_000);
  expect(applyBroker(seller, "placeMarketOrder", ["buy", 3])).toBe(true);
  const other = buyer.snapshot();
  other.time = seller.time.snapshot();
  bindBroker(seller, [other]);
  const spread = seller.market.marketPriceSpread();
  const price = (spread.buy + spread.sell) / 2;
  expect(applyBroker(seller, "placeLimitOrder", ["sell", price, 3, "gtc"])).toBe(true);
  seller.actor.progression.scheduler.toggle(ProgressionNode.PriceAlerts);
  const sellerStore = { ...seller.snapshot(), ...compactExchange(seller) };
  sellerStore.actor.progression.metrics.Trades = 7;
  const previous = { ...sellerStore.actor.progression.metrics };
  const original = sellerStore.actor.account;
  const order = original.activeOrders[0];
  const before = seller.actor.inventory.circulation.balance("exchange");
  other.actor.inventory.circulation = seller.actor.inventory.circulation.state();
  batch(() => {
    buyer.restore(other);
    bindBroker(buyer, [sellerStore]);
  });
  expect(buyer.market.marketPriceSpread().buy).toBe(price);
  expect(applyBroker(buyer, "cancelActiveOrder", [order.id])).toBe(false);
  expect(applyBroker(buyer, "placeMarketOrder", ["buy", 1])).toBe(true);
  expect(sellerStore.actor.account.activeOrders).toEqual([{ ...order, size: 2 }]);
  expect(sellerStore.actor.account.portfolio.Stock).toBe(2);
  expect(sellerStore.actor.account.orderHistory.entries[0]).toMatchObject({ kind: "partial-fill", price, size: 1 });
  expect(sellerStore.actor.progression.metrics).toEqual({ ...previous, Trades: 8 });
  expect(applyBroker(buyer, "placeMarketOrder", ["buy", 2])).toBe(true);
  expect(sellerStore.actor.account.activeOrders).toEqual([]);
  expect(sellerStore.actor.account.portfolio.Stock).toBe(0);
  expect(sellerStore.actor.progression.metrics).toEqual({ ...previous, Trades: 9 });
  expect(sellerStore.actor.progression.scheduler.nodes).toEqual([ProgressionNode.PriceAlerts]);
  expect(sellerStore.actor.account.portfolio.Money).toBeCloseTo(original.portfolio.Money + price * 3 * 0.9999, 8);
  expect(buyer.actor.account.portfolio().Stock).toBe(3);
  expect(buyer.actor.inventory.circulation.balance("exchange")).toBeCloseTo(before + price * 3 * 0.0002, 8);
  const oldTime = sellerStore.time.time;
  advanceExchange(buyer, 6000, true);
  const buyerStore = { ...buyer.snapshot(), ...compactExchange(buyer) };
  expect(sellerStore.time.time).toBe(oldTime);
  expect(sellerStore.market).toEqual(buyerStore.market);
  sellerStore.actor.inventory.circulation = buyer.actor.inventory.circulation.state();
  batch(() => {
    seller.restore(sellerStore);
    bindBroker(seller, [buyerStore]);
  });
  expect(seller.actor.progression.isComplete(ProgressionNode.PriceAlerts)).toBe(true);
  expect(seller.actor.progression.scheduler.nodes()).toEqual([]);
  const revision = buyer.market.revision();
  advanceExchange(seller, 6000, false);
  expect(seller.time.time()).toBeCloseTo(buyer.time.time(), 7);
  expect(seller.market.revision()).toBe(revision);
  expect(seller.market.marketPriceSpread()).toEqual(buyer.market.marketPriceSpread());
  check(seller, [buyerStore]);
});

test("hosting an imported book requires one funded owner per quote", () => {
  const game = trader();
  advanceExchange(game, 12_000);
  expect(applyBroker(game, "placeLimitOrder", ["buy", 0.001, 2, "gtc"])).toBe(true);
  const loaded = reconnect(game);
  expect(validOpeningBook(loaded)).toBe(true);
  const original = loaded.actor.account.snapshot();
  const order = original.activeOrders[0];
  for (const activeOrders of [[], [order, order], [{ ...order, size: 5 }], [{ ...order, price: 0.002 }]]) {
    loaded.actor.account.restore({ ...original, activeOrders });
    expect(validOpeningBook(loaded)).toBe(false);
  }
  loaded.actor.account.restore(original);
  loaded.market.makeOrder("buy", { price: 0.0005, size: 1 });
  expect(validOpeningBook(loaded)).toBe(false);
});

test("four full desks remain on one bounded book and only the driver advances prices", { timeout: 30_000 }, () => {
  const room: GameSnapshot[] = [];
  let ledger = trader().actor.inventory.circulation.state();
  for (let n = 0; n < 4; n++) {
    const game = trader();
    if (room.length) {
      const { market, simulation, orchestrator, time } = room[0];
      game.restore({ ...game.snapshot(), market, simulation, orchestrator, time });
    } else advanceExchange(game, 12_000);
    game.actor.inventory.circulation.restore(ledger);
    bindBroker(game, room.slice());
    for (let i = 0; i < 3; i++) expect(applyBroker(game, "buySlots", [true])).toBe(true);
    for (let i = 0; i < 72; i++)
      expect(applyBroker(game, "placeLimitOrder", ["buy", 0.00001, i + 1, "gtc"])).toBe(true);
    ledger = game.actor.inventory.circulation.state();
    room.push({ ...game.snapshot(), ...compactExchange(game) });
  }
  const start = performance.now();
  let largest = 0;
  let revision = 0;
  for (let turn = 0; turn < 8; turn++) {
    for (let n = 0; n < room.length; n++) {
      const seat = (turn + n) % room.length;
      const game = empty();
      const others = room.filter((_, key) => key !== seat);
      room[seat].actor.inventory.circulation = ledger;
      batch(() => {
        game.restore(structuredClone(room[seat]));
        bindBroker(game, others);
      });
      advanceExchange(game, 6000, n === 0);
      if (!n) revision = game.market.revision();
      expect(game.market.revision()).toBe(revision);
      const book = compactExchange(game);
      largest = Math.max(largest, JSON.stringify(book).length);
      ledger = game.actor.inventory.circulation.state();
      room[seat] = { ...game.snapshot(), ...book };
      expect(game.actor.account.activeOrders()).toHaveLength(72);
      expect(game.time.time()).toBeCloseTo(12_000 + (turn + 1) * 6000, 7);
    }
  }
  const elapsed = performance.now() - start;
  console.log({ fourFounders: largest, avgActorMs: Math.round(elapsed / 32) });
  expect(largest).toBeLessThan(60_000);
  expect(elapsed / 32).toBeLessThan(500);
  const orders = room.flatMap((p) => p.actor.account.activeOrders.map((o) => o.id));
  expect(new Set(orders).size).toBe(288);
  for (const p of room) expect(p.market).toEqual(room[0].market);
});

test("opening and joining a world enforce the save format's 24-character founder limit", () => {
  const shape = empty().snapshot();
  const name = "A".repeat(24);
  const world = openWorld(null, name, 17)!;
  const snapshot = { ...viewWorld(world, "red").player, format: saveFormat };
  expect(validSave(snapshot, shape)).toBe(true);
  expect(openWorld(structuredClone(snapshot), name, 17)).not.toBeNull();
  expect(openWorld(structuredClone(snapshot), name + "B", 17)).toBeNull();
  expect(openWorld(null, name + "B", 17)).toBeNull();
  expect(joinWorld(world, "blue", name + "B")).toBe(false);
  expect(joinWorld(world, "blue", name)).toBe(true);
  expect(validSave({ ...viewWorld(world, "blue").player, format: saveFormat }, shape)).toBe(true);
});

test("exhaustion recovery transfers the rounded fee to the shared bank", () => {
  const game = empty();
  game.district.found("classic", "May");
  game.actor.inventory.addResource(Resource.Money, 123.45);
  const bank = game.actor.inventory.circulation.balance("bank");
  const world = openWorld({ ...game.snapshot(), format: saveFormat }, "May", 17)!;
  expect(joinWorld(world, "blue", "Lee")).toBe(true);
  viewWorld(world, "red").player.actor.needs.needs.Health = 0;
  expect(simulateWorld(world, 0, "red", { kind: "recover" }, world.connected)).toBe(true);
  const { player, otherMoney } = viewWorld(world, "red");
  const { resources, circulation } = player.actor.inventory;
  expect(player.actor.needs.needs.Health).toBe(100);
  expect(resources.Money).toBe(111.1);
  expect(circulation.balances.bank).toBeCloseTo(bank + 12.35, 8);
  const { held, issued } = accounts(circulation, player.district, resources.Money + otherMoney, 0);
  expect(held).toBeCloseTo(issued, 6);
});

test("two careers can earn shares, cross the room book, and leave without abandoning a live order", () => {
  const world = openWorld(null, "May", 42)!;
  expect(joinWorld(world, "blue", "Lee")).toBe(true);
  const shift = { group: "office", method: "shift", args: ["papers"] };
  const broker = (method: (typeof brokerMethods)[number], ...args: unknown[]) => ({ group: "account", method, args });
  const act = (seat: "blue" | "red", ...commands: Command[]) =>
    expect(simulateWorld(world, 0, seat, { kind: "commands", commands }, ["blue", "red"])).toBe(true);
  for (const seat of ["red", "blue"] as const) {
    trainSeat(
      viewWorld(world, seat).player,
      ProgressionNode.Handwork,
      ProgressionNode.HandworkProficiency,
      ProgressionNode.Trading,
    );
    act(seat, ...Array(35).fill(shift), broker("addMoney", 40));
  }
  for (let i = 0; i < 4; i++) simulateWorld(world, 3000, "red", null, ["blue", "red"]);
  const player = (seat: "red" | "blue") => viewWorld(world, seat).player;
  const account = (seat: "red" | "blue") => player(seat).actor.account;
  act("blue", ...Array(4).fill(broker("placeMarketOrder", "buy", 1)));
  expect(account("blue").portfolio.Stock).toBe(4);
  trainSeat(player("blue"), ProgressionNode.LimitOrders);
  const game = empty();
  game.restore(player("red"));
  const { buy, sell } = game.market.marketPriceSpread();
  const price = (buy + sell) / 2;
  act("blue", broker("placeLimitOrder", "sell", price, 3, "gtc"));
  expect(account("blue").activeOrders).toHaveLength(1);
  const id = account("blue").activeOrders[0].id;
  const exchange = () => player("red").actor.inventory.circulation.balances.exchange;
  const before = exchange();
  act("red", broker("placeMarketOrder", "buy", 2));
  expect(account("red").portfolio.Stock).toBe(2);
  expect(account("blue").portfolio.Stock).toBe(2);
  expect(account("blue").activeOrders[0].size).toBe(1);
  expect(exchange()).toBeCloseTo(before + price * 2 * 0.0002, 7);
  expect(player("blue").market).toEqual(player("red").market);
  expect(player("blue").actor.inventory.circulation.balances.exchange).toBe(exchange());
  // The pooled graph must forget the peer's shares and resting ask before another room opens.
  game.restore(player("red"));
  const solo = game.actor.account.exchangeBalances();
  bindBroker(game, [player("blue")]);
  expect(game.actor.account.exchangeBalances().Stock).toBe(solo.Stock - 2);
  unbindBroker(game);
  expect(game.actor.account.exchangeBalances()).toEqual(solo);
  const next = openWorld(null, "Ada", 17)!;
  expect(joinWorld(next, "blue", "Ben")).toBe(true);
  for (const seat of ["red", "blue"] as const) {
    const founder = viewWorld(next, seat).player;
    expect(founder.actor.account.portfolio).toEqual({ Money: 0, Stock: 0 });
    expect(founder.simulation.capital.total).toEqual({ Money: 100_000, Stock: 100_000 });
    expect(founder.actor.account.activeOrders).toEqual([]);
  }

  removeFounder(world, "blue");
  game.restore(player("red"));
  expect(game.market.hasOrder(id)).toBe(false);
  expect(validOpeningBook(game)).toBe(true);
  simulateWorld(world, 3000, "red", null, ["red"]);
  expect(account("red").portfolio.Stock).toBe(2);
});

test("a full partner desk fits in 60 kB with a replayable tape through repeated restores", { timeout: 30_000 }, () => {
  let game = trader();
  advanceExchange(game, 12_000);
  for (let i = 0; i < 3; i++) expect(applyBroker(game, "buySlots", [true])).toBe(true);
  expect(game.actor.account.capacity()).toBe(72);
  expect(applyBroker(game, "buySlots", [true])).toBe(false);
  for (let i = 0; i < 72; i++) expect(applyBroker(game, "placeLimitOrder", ["buy", 0.001, i + 1, "gtc"])).toBe(true);
  expect(applyBroker(game, "placeLimitOrder", ["buy", 0.001, 1, "gtc"])).toBe(false);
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

test("imported and online Trade Desk rules keep priority, fill privately and conserve room cash", () => {
  const game = empty();
  game.settings.setSeed(17);
  game.district.found("classic", "Morgan");
  game.actor.progression.grant(ProgressionNode.Handwork);
  game.actor.progression.grant(ProgressionNode.TradeDesk);
  for (let i = 0; i < 38; i++) game.economy.office.shift("papers");
  const rule = {
    give: Resource.Money,
    take: Resource.Food,
    units: 1,
    limit: 15,
    reserve: 0,
    signal: "always",
    watch: Resource.Food,
    threshold: 0,
    repeats: 2,
    interval: 2,
    lifetime: 20,
  } as const;
  expect(game.district.auction.desk.place(rule, null)).toBe(true);
  const snapshot = { ...structuredClone(game.snapshot()), format: saveFormat } as const;
  const w = openWorld(snapshot, "Morgan", 17)!;
  expect(w).toBeTruthy();
  expect(joinWorld(w, "blue", "Lee")).toBe(true);
  const view = () => viewWorld(w, "red");
  const book = () => view().player.district.auction.book;
  const audit = () => {
    const { player, otherMoney } = view();
    const { inventory, account } = player.actor;
    const { issued, held } = accounts(
      inventory.circulation,
      player.district,
      inventory.resources.Money + otherMoney,
      account.portfolio.Money,
    );
    expect(held).toBeCloseTo(issued, 6);
  };
  const desk = (method: string, ...args: unknown[]) => {
    const commands = [{ group: "desk", method, args }];
    expect(simulateWorld(w, 0, "red", { kind: "commands", commands }, ["red", "blue"])).toBe(true);
    audit();
  };
  expect(book().orders).toHaveLength(1);
  desk("place", rule, null);
  desk("place", { ...rule, units: 2 }, 2);
  desk("first", 2);
  desk("toggle", 2);
  expect(book().orders[0]).toMatchObject({ active: false, id: 2 });
  desk("toggle", 2);
  simulateWorld(w, cycleMs, "blue", null, ["blue"]);
  expect(book().history[0]).toMatchObject({ event: "fill", id: 2, received: 2 });
  expect(book().orders[0].left).toBe(1);
  expect(viewWorld(w, "blue").player.district.auction.book.orders).toHaveLength(0);
  audit();
  desk("cancel", 2);
  simulateWorld(w, cycleMs, "red", null, ["red", "blue"]);
  expect(book().history[0]).toMatchObject({ event: "fill", id: 1, received: 1 });
  audit();
});

test("the shared market pays a peer for private visits, classes and one reserved workshop sale", () => {
  const world = openWorld(null, "May", 17)!;
  expect(joinWorld(world, "blue", "Lee")).toBe(true);
  const peer = () => viewWorld(world, "blue").player;
  const host = () => viewWorld(world, "red").player;
  trainSeat(peer(), ProgressionNode.Handwork, ProgressionNode.Clinics, ProgressionNode.Campus, ProgressionNode.Retail);
  const commands: Command[] = [
    ...Array(10).fill({ group: "office", method: "shift", args: ["papers"] }),
    { group: "district", method: "build", args: [273, "farm"] },
  ];
  expect(simulateWorld(world, 0, "blue", { kind: "commands", commands }, ["blue"])).toBe(true);
  const shop = peer();
  shop.district.deliveries = 5;
  shop.actor.inventory.circulation.balances.bank -= 1000;
  shop.actor.inventory.resources.Money += 1000;
  shop.district.fabrication.lots.bread = { units: 2, grade: 100, made: 1 };
  const open = [
    { group: "district", method: "build", args: [274, "clinic"] },
    { group: "district", method: "build", args: [275, "college"] },
    { group: "residents", method: "craftRetail", args: [true] },
  ];
  expect(simulateWorld(world, 0, "blue", { kind: "commands", commands: open }, ["blue"])).toBe(true);
  const before = peer().actor.inventory.resources.Money;
  for (let cycle = 1; cycle <= 4; cycle++) {
    simulateWorld(world, cycleMs, "red", null, ["red"]);
    const { actor, district } = host();
    const { held, issued } = accounts(
      actor.inventory.circulation,
      district,
      actor.inventory.resources.Money + viewWorld(world, "red").otherMoney,
      actor.account.portfolio.Money,
    );
    expect(held).toBeCloseTo(issued, 6);
  }
  const till = peer().actor.inventory.circulation.stand;
  expect(till).toMatchObject({ crafted: 1, visits: 1 });
  expect(till.tuition).toBeGreaterThan(0);
  expect(till.revenue).toBe(12 + 10 * till.tuition);
  expect(peer().actor.inventory.resources.Money).toBe(before + till.revenue);
  expect(peer().district.fabrication.lots.bread?.units).toBe(1);
  expect(host().actor.inventory.circulation.stand.sales).toBe(0);
  expect(host().actor.inventory.circulation.residents).toEqual(peer().actor.inventory.circulation.residents);
});
