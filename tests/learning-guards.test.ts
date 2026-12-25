import { createRoot } from "solid-js";
import { expect, onTestFinished, test } from "vitest";
import { cycleMs } from "../src/economy/district";
import { futures } from "../src/economy/finance";
import { Resource } from "../src/economy/inventory";
import { applyCommand } from "../src/partners/commands";
import { practiceCredit, ProgressionNode as N } from "../src/progression/data";
import { createGame } from "../src/routes/game/createGame";

function setup(skill: N) {
  const game = createRoot((dispose) => {
    onTestFinished(dispose);
    return createGame();
  });
  const {
    district,
    actor: { inventory, progression },
  } = game;
  game.settings.setSeed(17);
  district.found("classic", "Jo");
  progression.grant(skill);
  inventory.addResource(Resource.Money, 500);
  return { game, district, inventory, progression };
}

test("replacing the free starter shop keeps the waiver but earns no additional practice", () => {
  const { game, district, progression, inventory } = setup(N.Entrepreneur);
  district.build(274, "farm");
  expect(progression.metrics().Builds).toBe(1);
  expect(progression.practice()).toBe(practiceCredit.Builds);
  const earned = progression.snapshot();
  district.manage(274, "remove");
  expect(applyCommand(game, { group: "district", method: "build", args: [275, "mill"] })).toBe(true);
  expect(district.state().plots[275].paid).toBe(0);
  expect(inventory.resources().Money).toBe(500);
  expect(progression.snapshot()).toEqual(earned);
  district.build(274, "farm");
  expect(progression.metrics().Builds).toBe(2);
  expect(progression.practice()).toBe(2 * practiceCredit.Builds);
});

test("blueprint construction credits paid facilities and excludes roads and a reused waiver", () => {
  const { district, progression } = setup(N.Blueprints);
  const before = progression.metrics().Builds;
  district.sketch(274, "farm");
  district.sketch(275, "road");
  district.sketch(276, "mill");
  district.sketch(277, "farm");
  district.construct();
  expect(district.state().roads).toContain(275);
  expect(district.state().plots[274].paid).toBe(0);
  expect(district.state().plots[276].paid).toBeGreaterThan(0);
  expect(progression.metrics().Builds).toBe(before + 2);
  expect(progression.practice()).toBe(2 * practiceCredit.Builds);
});

test("refundable futures margin earns practice only after taking market exposure", () => {
  const { game, district, inventory, progression } = setup(N.Futures);
  const { bank, state } = district;
  district.advance(cycleMs);
  const before = progression.snapshot();
  for (let i = 0; i < 3; i++) {
    bank.openFuture("riverside", "long");
    const { id } = state().finance.futures[0];
    expect(applyCommand(game, { group: "bank", method: "closeFuture", args: [id] })).toBe(true);
  }
  expect(inventory.resources().Money).toBe(500);
  expect(progression.snapshot()).toEqual(before);
  bank.openFuture("riverside", "long");
  const { id } = state().finance.futures[0];
  const shock = structuredClone(state());
  shock.neighbors.firms.riverside.cash += 100;
  district.restore(shock);
  bank.closeFuture(id);
  bank.closeFuture(id);
  expect(progression.metrics().Banking).toBe(before.metrics.Banking + 1);
  expect(progression.practice()).toBe(practiceCredit.Banking);
  bank.openFuture("riverside", "long");
  bank.openFuture("riverside", "short");
  district.advance((futures.cycles + 1) * cycleMs);
  expect(state().finance.futures).toHaveLength(0);
  expect(progression.practice()).toBe(3 * practiceCredit.Banking);
});

test("a project earns practice for actual deliveries, including partial loads", () => {
  const { game, district, inventory, progression } = setup(N.Projects);
  district.register("Works");
  district.bidFor("metro");
  const before = progression.snapshot();
  applyCommand(game, { group: "district", method: "supply", args: [] });
  expect(progression.snapshot()).toEqual(before);
  inventory.addResource(Resource.Tools, 1);
  district.supply();
  expect(progression.practice()).toBe(before.practice + practiceCredit.Actions);
  district.supply();
  expect(progression.practice()).toBe(before.practice + practiceCredit.Actions);
});

test("passing on a neighbor request costs nothing and earns nothing", () => {
  const { district, inventory, progression } = setup(N.Neighbors);
  const offer = { borough: "riverside" as const, closes: 4, bid: 5, units: 2, requested: 1 };
  const open = () => district.restore({ ...district.state(), neighbors: { ...district.state().neighbors, offer } });
  open();
  district.respond(offer, "pass");
  expect(district.state().neighbors.offer).toBeNull();
  expect(progression.practice()).toBe(0);
  open();
  inventory.addResource(Resource.Food, 1);
  district.respond(offer, "give");
  expect(progression.practice()).toBe(practiceCredit.Actions);
});
