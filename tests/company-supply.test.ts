import { createRoot } from "solid-js";
import { expect, onTestFinished, test } from "vitest";
import { accounts, validCirculation } from "../src/economy/circulation";
import { Resource } from "../src/economy/inventory";
import { applyCommand } from "../src/partners/commands";
import { ProgressionNode } from "../src/progression/data";
import { createGame } from "../src/routes/game/createGame";

function project() {
  const game = createRoot((dispose) => {
    onTestFinished(dispose);
    return createGame();
  });
  const { actor, district } = game;
  const { resources, addResource, circulation } = actor.inventory;
  district.found("classic", "Cam");
  game.economy.train(ProgressionNode.Projects);
  addResource(Resource.Money, 180);
  district.register("City Works");
  district.bidFor("metro");
  expect(district.company().project).toBe("metro");
  const supply = () => applyCommand(game, { group: "district", method: "supply", args: [] });
  const check = () => {
    const balances = [
      circulation.state(),
      district.state(),
      resources().Money,
      actor.account.portfolio().Money,
    ] as const;
    const { held, issued } = accounts(...balances);
    expect(held).toBe(issued);
    expect(validCirculation(...balances)).toBe(true);
  };
  const expectUnchanged = () => {
    const city = district.state();
    const stock = resources();
    const funds = circulation.state();
    expect(supply()).toBe(false);
    expect(district.state()).toBe(city);
    expect(resources()).toBe(stock);
    expect(circulation.state()).toBe(funds);
    check();
  };
  return { district, circulation, resources, addResource, supply, check, expectUnchanged };
}

test("a funded project rejects a shipment with no matching whole units without changing state", () => {
  const { addResource, expectUnchanged } = project();
  addResource(Resource.Food, 30);
  addResource(Resource.Tools, 0.75);
  expectUnchanged();
});

test("an empty freight fund accepts partial supplies without paying or consuming surplus", () => {
  const { district, circulation, resources, addResource, supply, check, expectUnchanged } = project();
  circulation.transfer("freight", "bank", circulation.balance("freight"));
  addResource(Resource.Commodities, 32);
  addResource(Resource.Tools, 3.5);
  const ledger = district.state().ledger;
  expect(supply()).toBe(true);
  expect(district.company()).toMatchObject({ project: "metro", remaining: { Tools: 15 } });
  expect(resources()).toMatchObject({ Commodities: 2, Tools: 0.5, Money: 0 });
  expect(circulation.balance("freight")).toBe(0);
  expect(district.state().ledger).toBe(ledger);
  check();
  expectUnchanged();
});

test("the final shipment waits for both the deposit and reward, then pays exactly once", () => {
  const { district, circulation, resources, addResource, supply, check, expectUnchanged } = project();
  const { payment, deposit } = district.company();
  const payout = payment + deposit;
  circulation.transfer("freight", "bank", circulation.balance("freight") - payout + 1);
  addResource(Resource.Commodities, 30);
  addResource(Resource.Tools, 18);
  expectUnchanged();
  circulation.transfer("bank", "freight", 1);
  expect(supply()).toBe(true);
  expect(resources()).toMatchObject({ Commodities: 0, Tools: 0, Money: payout });
  expect(circulation.balance("freight")).toBe(0);
  expect(district.company()).toMatchObject({ project: null, remaining: {}, wins: { metro: 1 } });
  expect(district.state().ledger.slice(0, 2)).toMatchObject([
    { kind: "award", amount: payment },
    { kind: "refund", amount: deposit },
  ]);
  expect(district.state().earned).toBe(payment);
  check();
  expectUnchanged();
});
