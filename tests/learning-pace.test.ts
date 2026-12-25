import { createRoot } from "solid-js";
import { expect, onTestFinished, test } from "vitest";
import { Resource } from "../src/economy/inventory";
import { practiceGoal, ProgressionNode as N } from "../src/progression/data";
import { createGame } from "../src/routes/game/createGame";

function start(origin: N.Handwork | N.Crafting) {
  const { actor, district, economy, settings } = createRoot((dispose) => {
    onTestFinished(dispose);
    return createGame();
  });
  settings.setSeed(42);
  district.found("classic", "Jo");
  const { progression, inventory, needs } = actor;
  progression.advanceFrontier(origin);
  // Match GamePage’s time skip so trading, the city, duty and needs all run.
  function advance(ms: number, resting = false) {
    for (let elapsed = 0; elapsed < ms; elapsed += 2000) {
      economy.tick(2000, () => {});
      if (resting) economy.rest(elapsed, 2000, false);
    }
    expect(needs.dead()).toBe(false);
  }
  return { advance, progression, inventory, needs, economy };
}

test("a paid worker earns one skill in five minutes and can practice the next on duty", () => {
  const { advance, progression, inventory, economy } = start(N.Handwork);
  const { office } = economy;
  progression.scheduler.scheduleLast(N.Duty);
  progression.scheduler.scheduleLast(N.PersonalDevelopment);
  for (let i = 0; i < practiceGoal; i++) office.shift("papers");
  expect(inventory.resources().Food).toBe(1);
  expect(inventory.resources().Money).toBeCloseTo(6.6);
  expect(progression.practice()).toBe(practiceGoal);
  advance(298_000);
  expect(progression.isComplete(N.Duty)).toBe(false);
  advance(2000);
  expect(progression.isComplete(N.Duty)).toBe(true);
  expect(progression.practice()).toBe(0);

  office.clock("papers");
  advance(300_000);
  expect(progression.isComplete(N.PersonalDevelopment)).toBe(true);
  expect(office.progress()).toBe(56);
  expect(progression.points()).toBe(0);
  office.clock(null);
  const before = progression.practice();
  economy.routines.run("walk");
  expect(progression.practice()).toBe(before + 1);
}, 60_000);

test("a grower can recover from exhaustion and learn paid work without wholesale or money", () => {
  const { advance, progression, inventory, needs, economy } = start(N.Crafting);
  const grow = () => economy.makeResource(Resource.Food);
  progression.scheduler.scheduleLast(N.Forestry);
  progression.scheduler.scheduleLast(N.PersonalDevelopment);
  progression.scheduler.scheduleLast(N.Handwork);
  for (let i = 0; i < practiceGoal; i++) grow();
  expect(inventory.resources().Food).toBeGreaterThanOrEqual(1);
  expect(needs.needs().Stress).toBe(82);
  advance(300_000);
  expect(progression.isComplete(N.Forestry)).toBe(true);
  for (let i = 0; i < practiceGoal; i++) grow();
  advance(300_000);
  expect(progression.isComplete(N.PersonalDevelopment)).toBe(true);

  for (let i = 0; i < practiceGoal; i++) grow();
  expect(needs.needs().Stress).toBeLessThan(economy.craftCost());
  expect(progression.practice()).toBeLessThan(practiceGoal);
  advance(economy.breakMs, true);
  for (let i = progression.practice(); i < practiceGoal; i++) grow();
  expect(progression.practice()).toBe(practiceGoal);
  advance(300_000 - economy.breakMs);
  expect(progression.isComplete(N.Handwork)).toBe(true);
  expect(inventory.resources().Money).toBe(0);
  economy.office.shift("papers");
  expect(inventory.resources().Money).toBeGreaterThan(0);
}, 60_000);
