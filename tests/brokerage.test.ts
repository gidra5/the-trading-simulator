import { afterEach, expect, test } from "vitest";
import { validBrokerage } from "../src/economy/account";
import { accounts } from "../src/economy/circulation";
import { Resource } from "../src/economy/inventory";
import { ProgressionMetric, ProgressionNode } from "../src/progression/data";
import { actor, district, resetProgress, restore, settings, simulation, snapshot } from "../src/routes/game/state";

afterEach(resetProgress);

test("the live city and its order book share a single funded exchange across saves", { timeout: 30_000 }, () => {
  const { inventory, progression, account } = actor;
  const reconcile = () => {
    const broker = account.portfolio();
    const bank = inventory.circulation.state();
    const books = accounts(bank, district.state(), inventory.resources().Money, broker.Money);
    const book = simulation.snapshot();
    const { total, reserved } = book.capital;
    expect(books.issued).toBeCloseTo(books.held, 6);
    expect(total.Money).toBe(bank.balances.exchange);
    expect(total.Stock + Math.max(0, broker.Stock)).toBeCloseTo(100_000, 6);
    expect(reserved.Stock).toBeLessThanOrEqual(total.Stock);
    expect(reserved.Money).toBeLessThanOrEqual(total.Money);
    expect(validBrokerage(account.snapshot(), total.Money, book)).toBe(true);
    book.capital.reserved.Stock += 1;
    expect(validBrokerage(account.snapshot(), total.Money, book)).toBe(false);
  };
  settings.setSeed(42);
  expect(account.portfolio()).toEqual({ Stock: 0, Money: 0 });
  expect(account.addMoney(1)).toBe(false);
  reconcile();
  simulation.tick(15_000);
  inventory.addResource(Resource.Money, 300);
  progression.addMetric(ProgressionMetric.Handwork, 10);
  progression.advanceFrontier(ProgressionNode.Trading);
  expect(account.addMoney(100)).toBe(true);
  for (let i = 0; i < 4; i++) expect(account.placeMarketOrder("buy", 1)?.fulfilled).toBe(1);
  progression.advanceFrontier(ProgressionNode.TradingAdvanced);
  expect(account.placeLimitOrder("buy", 0.0001, 10, "gtc")).not.toBeNull();
  reconcile();
  const checkpoint = structuredClone(snapshot());
  const sell = () => {
    account.cancelActiveOrder(account.activeOrders()[0]);
    simulation.tick(10_000);
    expect(account.placeMarketOrder("sell", 4)?.fulfilled).toBe(4);
    expect(account.addMoney(-account.withdrawable())).toBe(true);
    reconcile();
    return inventory.resources().Money;
  };
  const realized = sell();
  restore(checkpoint);
  reconcile();
  expect(sell()).toBeCloseTo(realized, 8);
});
