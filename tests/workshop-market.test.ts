import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { Resource } from "../src/economy/inventory";
import { applyCommand, recordCommands, type Command } from "../src/partners/commands";
import { ProgressionNode as N } from "../src/progression/data";
import { createGame } from "../src/routes/game/createGame";

const bakery = () => {
  const game = createRoot(() => createGame());
  const { inventory, progression } = game.actor;
  const { fabrication: bench } = game.district;
  game.district.found("classic", "Jo");
  progression.grant(N.Engineering);
  inventory.addResource(Resource.Food, 8);
  bench.craft("flour");
  bench.craft("bread");
  bench.craft("bread");
  const sell = (...args: unknown[]) => applyCommand(game, { group: "fabrication", method: "sell", args });
  return { game, inventory, progression, bench, sell };
};

test("a workshop can sell its whole lot, while splitting a sale requires Wholesale", () => {
  const { bench, sell, progression } = bakery();
  expect(bench.lot("bread").units).toBe(4);
  expect(sell("bread", 1)).toBe(false);
  expect(sell("bread", 4)).toBe(true);
  expect(bench.lot("bread").units).toBe(0);
  expect(progression.metrics()).toMatchObject({ Sales: 0, Turnover: 0, FoodSales: 0 });
});

test("a partial wholesale order pays the quoted grade, preserves the remaining stock and replays once", () => {
  const { game, inventory, bench, progression } = bakery();
  const remote = bakery();
  for (const seat of [progression, remote.progression]) seat.grant(N.Wholesale);
  const commands: Command[] = [];
  const stop = recordCommands(game, (action) => commands.push(action));
  const before = bench.lot("bread");
  const amount = 3 * bench.price("bread");
  const cash = inventory.resources().Money;
  const wholesale = inventory.circulation.balance("wholesale");
  bench.sell("bread", 3);
  stop();
  expect(bench.lot("bread")).toEqual({ ...before, units: 1 });
  expect(bench.bench()).toMatchObject({ sold: 3, revenue: amount });
  expect(inventory.resources().Money).toBe(cash + amount);
  expect(inventory.circulation.balance("wholesale")).toBe(wholesale - amount);
  expect(progression.metrics()).toMatchObject({ Sales: 1, Turnover: amount, FoodSales: 0 });
  expect(commands).toEqual([{ group: "fabrication", method: "sell", args: ["bread", 3] }]);
  expect(applyCommand(remote.game, commands[0])).toBe(true);
  expect(applyCommand(remote.game, commands[0])).toBe(false);
  expect(remote.bench.bench()).toEqual(bench.bench());
  expect(remote.progression.metrics()).toEqual(progression.metrics());
});

test("turnover counts the gross workshop sale even when the crew shares the proceeds", () => {
  const { game, inventory, bench, progression } = bakery();
  progression.grant(N.Wholesale);
  progression.grant(N.Benefits);
  game.district.register("Harbor Bakery");
  game.district.setProfitShare(10);
  const cash = inventory.resources().Money;
  const gross = bench.price("bread") * 4;
  bench.sell("bread", 4);
  expect(inventory.resources().Money).toBeCloseTo(cash + gross * 0.9);
  expect(progression.metrics()).toMatchObject({ Sales: 1, Turnover: gross });
});

test("invalid quantities and a depleted wholesale fund cannot consume products or earn sale credit", () => {
  const { inventory, bench, sell, progression } = bakery();
  progression.grant(N.Wholesale);
  const stock = bench.bench();
  for (const n of [-1, 0, 0.5, 5]) {
    expect(bench.canSell("bread", n)).toBe(false);
    expect(sell("bread", n)).toBe(false);
  }
  expect(sell("bread")).toBe(false);
  expect(sell("bread", "1")).toBe(false);
  const unit = bench.price("bread");
  inventory.transferCash("wholesale", inventory.circulation.balance("wholesale") - unit);
  expect(bench.canSell("bread", 2)).toBe(false);
  expect(sell("bread", 2)).toBe(false);
  expect(bench.bench()).toBe(stock);
  expect(progression.metrics()).toMatchObject({ Sales: 0, Turnover: 0 });
  expect(sell("bread", 1)).toBe(true);
  expect(inventory.circulation.balance("wholesale")).toBe(0);
  expect(bench.lot("bread").units).toBe(3);
});
