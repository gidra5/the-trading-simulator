import { createRoot } from "solid-js";
import { test, expect } from "vitest";
import { validAuction } from "../src/economy/auction";
import { cycleMs, createDistrict, goods } from "../src/economy/district";
import { createInventory, Resource } from "../src/economy/inventory";
import { type Instruction, orderLimit } from "../src/economy/tradeDesk";
import { ProgressionNode } from "../src/progression/data";

const { Money, Food, Commodities, Tools, Engines, Medicine } = Resource;
const restock: Instruction = {
  give: Money,
  take: Food,
  units: 2,
  limit: 30,
  reserve: 0,
  signal: "below",
  watch: Food,
  threshold: 3,
  repeats: 4,
  interval: 1,
  lifetime: 20,
};
function start() {
  const inv = createInventory();
  let index = 1;
  const licenses = new Set([ProgressionNode.Trading]);
  const city = createRoot(() =>
    createDistrict(
      inv,
      () => 13,
      () => index,
      (node) => licenses.has(node),
      { train: () => {}, brokerage: () => 0 },
    ),
  );
  const advance = (n = 1) => city.advance((city.state().cycle + n) * cycleMs);
  const book = () => city.state().auction.book;
  const desk = city.auction.desk;
  inv.addResource(Money, 3000);
  return { inv, city, stock: inv.resources, advance, book, desk, licenses, index: (value: number) => (index = value) };
}

test("a Trading license grants spot trading without city ownership, using the wholesale curve and ledger", () => {
  const { desk, city, stock, licenses, book } = start();
  licenses.clear();
  expect(desk.spot(restock)).toBe(false);
  expect(desk.place(restock, null)).toBe(false);
  expect(book().orders).toHaveLength(0);
  licenses.add(ProgressionNode.Trading);
  expect(goods.every(city.unlocked)).toBe(true);
  expect(city.state().contracts).toEqual([]);
  const order = { ...restock, take: Engines, units: 6 };
  const buy = city.quoteTrade(Engines, 6, "purchase");
  expect(desk.quote(order)).toEqual({ status: "ready", paid: buy.price, received: 6 });
  expect(desk.spot(order)).toBe(true);
  expect(stock().Engines).toBe(6);
  expect(stock().Money).toBeCloseTo(3000 - buy.price);
  expect(city.state().pressure.Engines).toBe(buy.pressure);
  expect(city.state().ledger[0]).toMatchObject({ kind: "purchase", amount: -buy.price });
  const before = stock().Money;
  const sell = city.quoteTrade(Engines, 3, "sale");
  expect(desk.spot({ give: Engines, take: Money, units: 3 })).toBe(true);
  expect(city.state().earned).toBe(sell.price);
  expect(book().history[0]).toMatchObject({ event: "spot", give: Engines, paid: 3, take: Money });
  expect(book().history[0].received).toBeCloseTo(stock().Money - before);
  expect(stock().Engines).toBe(3);
  expect(validAuction(city.state().auction)).toBe(true);
});

test("every distinct pair settles with the displayed inputs, barter spreads and shared four-cycle cooldown", () => {
  for (const give of [Money, ...goods])
    for (const take of [Money, ...goods]) {
      const { inv, desk, city, book, stock, advance } = start();
      city.restore({ ...city.state(), stage: 3 });
      // Trading for one engine at the standard spread costs 44 stone.
      for (const g of goods) inv.addResource(g, 50);
      const before = stock();
      const ticket = { give, take, units: 1 };
      const q = desk.quote(ticket);
      if (give === take) {
        expect(desk.spot(ticket)).toBe(false);
        expect(q.status).toBe("invalid");
        expect(stock()).toEqual(before);
        continue;
      }
      expect(desk.spot(ticket)).toBe(true);
      expect(stock()[give]).toBeCloseTo(before[give] - q.paid);
      expect(stock()[take]).toBeCloseTo(before[take] + book().history[0].received);
      if (give !== Money && take !== Money) {
        expect(stock().Money).toBe(before.Money);
        expect(desk.quote({ give: Tools, take: Food, units: 1 }).status).toBe("cooldown");
        advance(4);
        expect(desk.quote({ give: Tools, take: Food, units: 1 }).status).toBe("ready");
      }
    }
});
test("condition, limit and reserve all have to pass before a repeating order can restock", () => {
  const { desk, advance, book, inv, stock } = start();
  expect(desk.status({ ...restock, limit: 1 })).toBe("limit");
  expect(desk.status({ ...restock, reserve: 2999 })).toBe("reserve");
  expect(desk.place({ ...restock, interval: 3 }, null)).toBe(true);
  expect(stock().Food).toBe(0);
  advance();
  expect(stock().Food).toBe(2);
  expect(desk.state(book().orders[0])).toBe("waiting");
  advance(2);
  expect(stock().Food).toBe(2);
  advance();
  expect(stock().Food).toBe(4);
  advance(3);
  expect(desk.state(book().orders[0])).toBe("signal");
  inv.removeResource(Food, 3);
  advance();
  expect(stock().Food).toBe(3);
  expect(book().history.map((r) => r.cycle)).toEqual([8, 4, 1]);
  expect(book().orders[0].left).toBe(1);
});

test("priorities do not cascade, paused orders expire and cancelled orders stay cancelled", () => {
  const { desk, advance, book, stock, index } = start();
  desk.place({ ...restock, signal: "indexHigh", threshold: 1.04, lifetime: 4 }, null);
  desk.place({ ...restock, take: Tools, limit: 150, signal: "indexLow", threshold: 1.07, repeats: 1 }, null);
  desk.first(2);
  index(1.05);
  advance();
  expect(book().history).toHaveLength(1);
  expect(stock().Tools).toBe(2);
  expect(stock().Food).toBe(0);
  desk.toggle(1);
  advance(2);
  expect(desk.state(book().orders[0])).toBe("paused");
  advance();
  expect(book().orders).toHaveLength(0);
  expect(book().history[0].event).toBe("expire");
  desk.place(restock, null);
  desk.cancel(3);
  desk.cancel(3);
  advance();
  expect(book().history.map((r) => r.event)).toEqual(["cancel", "expire", "fill"]);
});

test("replay mid-program preserves cross-product triggers, reserves and warehouse space", () => {
  const { desk, advance, book, stock, inv, city } = start();
  inv.addResource(Tools, 6);
  const sale = {
    ...restock,
    give: Tools,
    take: Money,
    units: 2,
    reserve: 3,
    limit: 1,
    signal: "ask" as const,
    watch: Medicine,
    threshold: 100,
  };
  expect(desk.status({ ...sale, limit: 500 })).toBe("limit");
  expect(desk.status({ ...sale, signal: "bid", threshold: 1 })).toBe("ready");
  expect(desk.status({ ...sale, signal: "demand", watch: city.event().good })).toBe("ready");
  expect(desk.status({ ...sale, signal: "above", watch: Tools, threshold: 7 })).toBe("signal");
  desk.place(sale, null);
  desk.place({ ...restock, give: Tools, take: Commodities, signal: "always", reserve: 3, units: 1 }, null);
  advance();
  expect(desk.state(book().orders[0])).toBe("reserve");
  expect(stock().Tools).toBe(4);
  const state = structuredClone(city.state());
  const wallet = inv.snapshot();
  const replay = start();
  replay.city.restore(state);
  replay.inv.restore(wallet);
  advance(4);
  replay.advance(4);
  expect(book()).toEqual(replay.book());
  expect(stock()).toEqual(replay.stock());
  expect(stock().Commodities).toEqual(1);
  expect(stock().Tools).toBe(3);
  inv.addResource(Food, city.capacity());
  expect(desk.quote(restock).status).toBe("full");
  expect(desk.spot(restock)).toBe(false);
  expect(validAuction(city.state().auction)).toBe(true);
});

test("invalid and unbounded programs cannot be scheduled or loaded and the journal is bounded", () => {
  const { desk, city, book } = start();
  for (const patch of [
    { units: 0 },
    { limit: 0 },
    { interval: 0 },
    { repeats: 51 },
    { signal: "execute" },
    { lifetime: 900 },
    { give: Food },
    { units: 1.1 },
    { units: 11 },
    { reserve: -1 },
  ]) {
    expect(desk.place({ ...restock, ...patch } as Instruction, null)).toBe(false);
  }
  for (let i = 0; i < orderLimit; i++) expect(desk.place(restock, null)).toBe(true);
  expect(desk.place(restock, null)).toBe(false);
  const corrupt = structuredClone(city.state().auction);
  corrupt.book.orders[0].left = 300;
  expect(validAuction(corrupt)).toBe(false);
  for (const order of book().orders) desk.cancel(order.id);
  for (let i = 0; i < 10; i++) desk.spot(restock);
  expect(book().history.length).toBe(12);
  expect(validAuction(city.state().auction)).toBe(true);
});

test("replacing a rule keeps its priority and cannot revive an expired order", () => {
  const { desk, book, advance } = start();
  desk.place({ ...restock, lifetime: 1 }, null);
  desk.place(restock, null);
  expect(desk.place({ ...restock, take: Tools, limit: 150, lifetime: 2 }, 1)).toBe(true);
  expect(book().orders.map((r) => r.id)).toEqual([1, 2]);
  advance(2);
  expect(book().history.some((r) => r.take === Tools && r.event === "fill")).toBe(true);
  expect(desk.place(restock, 1)).toBe(false);
  expect(book().orders.map((r) => r.id)).toEqual([2]);
});

test("the tape records only unlocked cycles, recovers all directed relative rates and rejects corrupt data", () => {
  const { desk, book, city, advance, licenses } = start();
  licenses.clear();
  advance(2);
  expect(book().samples).toHaveLength(0);
  licenses.add(ProgressionNode.Trading);
  expect(desk.tape(restock).trend).toBe("warming");
  advance(1);
  const items = [Money, ...goods];
  const pairs = items.flatMap((give) => items.filter((take) => give !== take).map((take) => ({ give, take })));
  const references = pairs.map((pair) => desk.tape(pair).current);
  for (const [i, pair] of pairs.entries()) {
    const { paid, received } = desk.quote({ ...pair, units: 1 });
    if (pair.take === Money) expect(references[i]).toBe(received);
    else if (pair.give === Money) expect(references[i]).toBe(paid);
    else expect(Math.ceil(references[i])).toBe(paid);
  }
  advance();
  for (const [i, pair] of pairs.entries()) {
    expect(desk.tape(pair).points[0]).toEqual({ cycle: 3, value: references[i] });
  }
  advance(54);
  expect(book().samples).toHaveLength(48);
  expect(validAuction(city.state().auction)).toBe(true);
  const broken = structuredClone(city.state().auction);
  broken.book.samples[0].bid[0] = 0;
  expect(validAuction(broken)).toBe(false);
  const reversed = structuredClone(city.state().auction);
  reversed.book.samples.reverse();
  expect(validAuction(reversed)).toBe(false);
});

test("pair breakouts use strictly earlier closes, never the active cycle or a tied quote", () => {
  const { desk, city, advance, stock, book } = start();
  const ticket = { ...restock, signal: "freshLow" as const, repeats: 1 };
  const pressure = (value: number) =>
    city.restore({ ...city.state(), pressure: { ...city.state().pressure, Food: value } });
  advance(3);
  const price = desk.tape(ticket).current;
  expect(desk.tape(ticket).trend).toBe("warming");
  advance();
  // Pin the previous three closes to the current ask, independent of NPC demand.
  const snapshot = structuredClone(city.state());
  const ask = desk.tape(ticket).current;
  for (const row of snapshot.auction.book.samples) row.ask[goods.indexOf(Food)] = Math.round(ask * 100);
  city.restore(snapshot);
  expect(desk.tape(ticket).trend).toBe("inside");
  expect(desk.status(ticket)).toBe("signal");
  pressure(0.3);
  expect(desk.tape(ticket).trend).toBe("freshHigh");
  expect(desk.status({ ...ticket, signal: "freshHigh" })).toBe("ready");
  pressure(-0.45);
  expect(desk.tape(ticket).current).toBeLessThan(price);
  expect(desk.status(ticket)).toBe("ready");
  desk.place(ticket, null);
  advance();
  expect(stock().Food).toBe(2);
  expect(book().history[0].event).toBe("fill");
});

test("professional traders can swap a different pair after only two cycles", () => {
  const { city, inv, desk, advance } = start();
  city.restore({ ...city.state(), academy: { ...city.state().academy, mastery: { Trading: "specialist" } } });
  inv.addResource(Tools, 20);
  expect(city.auction.swapCycles()).toBe(2);
  expect(desk.spot({ give: Tools, take: Food, units: 1 })).toBe(true);
  advance();
  expect(desk.spot({ give: Tools, take: Commodities, units: 1 })).toBe(false);
  advance();
  expect(desk.spot({ give: Tools, take: Commodities, units: 1 })).toBe(true);
});
