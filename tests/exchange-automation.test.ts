import { createRoot } from "solid-js";
import { expect, test, vi } from "vitest";
import { createAccount, orderCapacity, validRecurring } from "../src/economy/account";
import { createInventory, Resource } from "../src/economy/inventory";
import { createMarketState } from "../src/market";
import { ProgressionNode, progressionGraph } from "../src/progression/data";
import { createProgression } from "../src/progression/interface";
import { createSimulationTimeState } from "../src/simulation/time";

const setup = (advanced = true) =>
  createRoot(() => {
    const time = createSimulationTimeState();
    const market = createMarketState({
      time: time.time,
      deltaSnapshotInterval: () => 100,
      histogramFanout: () => 5,
      histogramPriceReference: () => 1,
      orderBookFanout: () => 5,
      orderBookLevels: () => 5,
    });
    const inventory = createInventory();
    const progression = createProgression(progressionGraph);
    inventory.addResource(Resource.Money, 201_000);
    progression.grant(ProgressionNode.Journaling);
    if (advanced) {
      progression.grant(ProgressionNode.TradingLeverage);
      progression.grant(ProgressionNode.RecurringOrders);
    }
    const account = createAccount({
      inventory,
      market,
      time,
      progression,
      feeRate: () => 0.01,
      debtCapitalizationRate: () => 0,
      maintenanceMargin: () => 0.05,
    });
    account.addMoney(100);
    const tick = () => time.advance(account.recurringInterval);
    return { account, inventory, market, time, tick, progression };
  });
const rule = { side: "buy" as const, lot: 2, limit: 1.5, budget: 10 };

test("the trade journal alone cannot authorize permits or automatic purchases", () => {
  const { account } = setup(false);
  expect(account.buySlots(false)).toBe(false);
  expect(account.startRecurring(rule)).toBe(false);
  expect(account.portfolio().Money).toBe(100);
});

test("capacity covers outstanding orders on both sides while market orders remain available", () => {
  const { account, market } = setup();
  market.makeOrder("sell", { price: 1, size: 2 });
  account.placeMarketOrder("buy", 2);
  account.placeLimitOrder("buy", 0.5, 1, "gtc");
  account.placeLimitOrder("sell", 2, 1, "gtc");
  expect(account.capacity()).toBe(2);
  expect(account.quote("buy", 1, 0.5, "gtc").issue).toBe("capacity");
  expect(account.placeLimitOrder("sell", 2, 1, "gtc")).toBeNull();
  market.makeOrder("sell", { price: 1, size: 2 });
  expect(account.placeLimitOrder("buy", 1, 3, "gtc")).toBeNull();
  expect(account.placeMarketOrder("buy", 1)?.fulfilled).toBe(1);
  expect(account.placeLimitOrder("buy", 1, 1, "gtc")?.fulfilled).toBe(1);
  expect(account.activeOrders()).toHaveLength(2);
  account.cancelActiveOrder(account.activeOrders()[0]);
  expect(account.placeLimitOrder("buy", 0.5, 1, "gtc")).not.toBeNull();
});

test("permit prices consume only free funds, with no change to deposits", () => {
  const { account } = setup();
  account.placeLimitOrder("buy", 1, 90, "gtc");
  expect(account.buySlots(false)).toBe(false);
  account.cancelActiveOrder(account.activeOrders()[0]);
  const cost = account.offer(false)!.cost;
  expect(account.buySlots(false)).toBe(true);
  expect(account.capacity()).toBe(3);
  expect(account.withdrawable()).toBe(100 - cost);
  expect(account.netDeposits()).toBe(100);
  expect(account.profit()).toBe(-cost);
  const saved = account.snapshot();
  account.buySlots(false);
  account.restore(saved);
  expect(account.capacity()).toBe(3);
});

test("slot sizes double every ten upgrades through 100 then a lifetime permit, with equal bulk pricing", () => {
  const single = setup().account;
  const bundle = setup().account;
  single.addMoney(200000);
  bundle.addMoney(200000);
  expect([0, 10, 20, 30, 40, 50, 60, 70, 71, 72].map(orderCapacity)).toEqual([
    2,
    12,
    32,
    72,
    152,
    312,
    632,
    1272,
    1372,
    Infinity,
  ]);
  for (let n = 0; n < 72; n++) {
    expect(single.offer(false)?.slots).toBe(n === 71 ? Infinity : Math.min(100, 2 ** Math.floor(n / 10)));
    expect(single.buySlots(false)).toBe(true);
  }
  for (let i = 0; i < 9; i++) expect(bundle.buySlots(true)).toBe(true);
  expect(bundle.buySlots(true)).toBe(false);
  expect(bundle.capacity()).toBe(Infinity);
  expect(bundle.portfolio()).toEqual(single.portfolio());
  expect(bundle.offer(false)).toBeNull();
});

test("recurring buys wait for a seller and the price ceiling, never sweep the next offer", () => {
  const { account, market, time, tick } = setup();
  expect(account.startRecurring(rule)).toBe(true);
  expect(account.startRecurring(rule)).toBe(false);
  tick();
  expect(account.recurring()?.status).toBe("empty");
  market.makeOrder("sell", { price: 1.6, size: 20 });
  tick();
  expect(account.recurring()?.status).toBe("price");
  market.makeOrder("sell", { price: 1.5, size: 1 });
  time.advance(14999);
  expect(account.portfolio().Stock).toBe(0);
  time.advance(1);
  expect(account.recurring()).toMatchObject({ status: "scheduled", checks: 3, shares: 1 });
  expect(account.recurring()?.spent).toBeCloseTo(1.515);
  expect(account.orderHistory()[0]).toMatchObject({ kind: "filled", cost: 1.5 });
  expect(market.orderBook().sell.at(-1)?.size).toBe(20);
});

test("budget includes fees, resumes on its saved clock and stops after the last fractional lot", () => {
  const { account, market, time, tick } = setup();
  market.makeOrder("sell", { price: 1, size: 50 });
  account.startRecurring(rule);
  tick();
  const snapshot = account.snapshot();
  expect(validRecurring(snapshot.recurring)).toBe(true);
  time.advance(10000);
  account.cancelRecurring();
  tick();
  expect(account.portfolio().Stock).toBe(2);
  time.restore({ time: 25000 });
  account.restore(snapshot);
  time.advance(4999);
  expect(account.portfolio().Stock).toBe(2);
  time.advance(1);
  expect(account.portfolio().Stock).toBe(4);
  for (let i = 0; i < 5; i++) tick();
  expect(account.recurring()).toMatchObject({ status: "complete", checks: 5 });
  expect(account.recurring()?.spent).toBeLessThanOrEqual(10);
  expect(account.portfolio().Money).toBeCloseTo(90);
  expect(account.portfolio().Stock).toBeCloseTo(10 / 1.01);
  expect(account.recurringActive()).toBe(false);
  expect(account.startRecurring(rule)).toBe(true);
  time.advance(60000);
  expect(account.recurring()?.shares).toBe(2);
});

test("recurring buys skip unavailable funds without disturbing resting orders or taking margin", () => {
  const { account, market, tick } = setup();
  market.makeOrder("sell", { price: 1, size: 100 });
  expect(account.startRecurring({ ...rule, budget: 101 })).toBe(false);
  account.startRecurring(rule);
  account.placeLimitOrder("buy", 0.5, 195, "gtc");
  tick();
  expect(account.recurring()?.status).toBe("cash");
  expect(account.portfolio()).toEqual({ Stock: 0, Money: 100 });
  expect(account.activeOrders()).toHaveLength(1);
  account.cancelActiveOrder(account.activeOrders()[0]);
  tick();
  expect(account.portfolio().Stock).toBe(2);
  expect(account.addMoney(-account.withdrawable())).toBe(true);
  tick();
  expect(account.recurring()?.status).toBe("cash");
  expect(account.portfolio().Money).toBe(0);
});

test("manual and resting sales cancel the plan, and a bracket will never reopen a closed position", () => {
  const { account, market, tick } = setup();
  market.makeOrder("buy", { price: 0.95, size: 50 });
  market.makeOrder("sell", { price: 1, size: 50 });
  account.startRecurring(rule);
  tick();
  account.placeMarketOrder("sell", 2);
  tick();
  expect(account.portfolio().Stock).toBe(0);
  expect(account.recurring()?.status).toBe("canceled");
  account.startRecurring(rule);
  tick();
  account.placeLimitOrder("sell", 0.98, 1, "gtc");
  tick();
  expect(account.recurring()?.status).toBe("empty");
  market.takeOrder("buy", 1);
  expect(account.recurringActive()).toBe(false);
  account.startRecurring(rule);
  account.watchPosition(5, false);
  expect(account.recurringActive()).toBe(false);
  expect(account.startRecurring(rule)).toBe(false);
  market.takeOrder("buy", 50);
  market.makeOrder("buy", { price: 1.2, size: 2 });
  tick();
  tick();
  expect(account.portfolio().Stock).toBe(0);
});

test("invalid inputs and corrupted saved plans are refused", () => {
  const { account } = setup();
  for (const n of [0, -1, Infinity, NaN, 1e9 + 1]) {
    expect(account.startRecurring({ ...rule, lot: n })).toBe(false);
    expect(account.startRecurring({ ...rule, limit: n })).toBe(false);
    expect(account.startRecurring({ ...rule, budget: n })).toBe(false);
  }
  account.startRecurring(rule);
  const plan = account.recurring()!;
  expect(validRecurring({ ...plan, spent: 11 })).toBe(false);
  expect(validRecurring({ ...plan, nextAt: NaN })).toBe(false);
  expect(validRecurring({ ...plan, checks: -1 })).toBe(false);
  expect(validRecurring({ ...plan, status: "invalid" as never })).toBe(false);
});

test("an exact budget leaves no dust on the book or in the player's shares", () => {
  const { account, market, tick } = setup();
  market.makeOrder("sell", { price: 1, size: 2 });
  account.startRecurring({ ...rule, budget: 2.02 });
  tick();
  expect(account.portfolio().Stock).toBe(2);
  expect(market.orderBook().sell).toHaveLength(0);
  expect(account.recurring()?.status).toBe("complete");
});

test("an exact final debit cannot round the saved recurring spend above its budget", () => {
  const { account, market, tick } = setup();
  account.startRecurring({ ...rule, budget: 2.6866 });
  // With the 1% fee, adding the two debits would round up to 2.6866000000000003.
  for (const size of [0.67, 1.99]) {
    market.makeOrder("sell", { price: 1, size });
    tick();
  }
  const { recurring } = account.snapshot();
  expect(recurring).toMatchObject({ status: "complete", checks: 2, spent: 2.6866 });
  expect(validRecurring(recurring)).toBe(true);
});

test("recurring sales count partial fills and stay within the fractional share budget", () => {
  const { account, market, tick } = setup();
  market.makeOrder("sell", { price: 1, size: 1 });
  account.placeMarketOrder("buy", 1);
  expect(account.startRecurring({ ...rule, side: "sell", lot: 0.2, budget: 0.3 })).toBe(true);
  market.makeOrder("buy", { price: 2, size: 1 });
  // Both an ordinary lot and a final lot that only partially fill must record actual proceeds and keep going.
  const take = market.takeOrder;
  const half = (side: "buy" | "sell", size: number, price?: number) => take(side, size / 2, price);
  vi.spyOn(market, "takeOrder").mockImplementationOnce(half).mockImplementationOnce(half);
  tick();
  expect(account.recurring()).toMatchObject({ status: "scheduled", checks: 1, shares: 0.1 });
  expect(account.recurring()?.spent).toBeCloseTo(0.198);
  tick();
  expect(account.recurring()).toMatchObject({ status: "scheduled", checks: 2, shares: 0.2 });
  expect(account.recurring()?.spent).toBeCloseTo(0.396);
  tick();
  expect(account.recurring()).toMatchObject({ status: "complete", checks: 3, shares: 0.3 });
  expect(account.recurring()?.spent).toBeCloseTo(0.594);
  expect(validRecurring(account.snapshot().recurring)).toBe(true);
  expect(account.portfolio().Stock).toBeCloseTo(0.7);
});

test("profitable positions count full exits after both fees, through partial sales and reload", () => {
  const { account, market } = setup();
  market.makeOrder("sell", { price: 1, size: 2 });
  account.placeMarketOrder("buy", 2);
  expect(account.exitEstimate()?.breakEven).toBeCloseTo(1.01 / 0.99);
  market.makeOrder("buy", { price: 1.01, size: 2 });
  expect(account.exitEstimate()?.profit).toBeCloseTo(-0.0202);
  account.placeMarketOrder("sell", 2);
  expect(account.profitablePositions()).toBe(0);
  expect(account.exitEstimate()).toBeNull();

  market.makeOrder("sell", { price: 1, size: 2 });
  account.placeMarketOrder("buy", 2);
  market.makeOrder("buy", { price: 1.2, size: 1 });
  expect(account.exitEstimate()?.profit).toBeNull();
  account.placeMarketOrder("sell", 1);
  expect(account.profitablePositions()).toBe(0);
  const saved = account.snapshot();
  account.addMoney(5);
  account.restore(saved);
  account.addMoney(-10);
  account.buySlots(false);
  market.makeOrder("buy", { price: 0.95, size: 1 });
  expect(account.exitEstimate()?.profit).toBeCloseTo(0.1085);
  account.placeMarketOrder("sell", 1);
  expect(account.profitablePositions()).toBe(1);
  expect(account.exitEstimate()).toBeNull();
  account.restore(saved);
  expect(account.profitablePositions()).toBe(0);
  expect(account.exitEstimate()?.breakEven).toBeCloseTo((2.02 - 1.188) / 0.99);
});

test("reversing a position separates the old trade from the new short", () => {
  const { account, market } = setup();
  market.makeOrder("sell", { price: 1, size: 2 });
  account.placeMarketOrder("buy", 2);
  market.makeOrder("buy", { price: 1.1, size: 3 });
  account.placeMarketOrder("sell", 3);
  expect(account.profitablePositions()).toBe(1);
  expect(account.exitEstimate()?.breakEven).toBeCloseTo((1.1 * 0.99) / 1.01);
  market.makeOrder("sell", { price: 1, size: 1 });
  expect(account.exitEstimate()?.profit).toBeCloseTo(0.079);
  account.placeMarketOrder("buy", 1);
  expect(account.profitablePositions()).toBe(2);
  expect(account.exitEstimate()).toBeNull();
});
