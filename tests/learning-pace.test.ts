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
  function advance(ms: number, resting = false) {
    for (let elapsed = 0; elapsed < ms; elapsed += 2000) {
      const dt = Math.min(2000, ms - elapsed);
      economy.tick(dt, () => {});
      if (resting) economy.rest(elapsed, dt, false);
    }
    expect(needs.dead()).toBe(false);
  }
  return { advance, progression, inventory, needs, economy, district };
}

test("elapsed time earns nothing, while completed work on duty counts like manual shifts", () => {
  const { advance, progression, economy } = start(N.Handwork);
  progression.scheduler.scheduleLast(N.Duty);
  for (let i = 1; i < practiceGoal; i++) economy.office.shift("papers");
  advance(300_000);
  expect(progression.isComplete(N.Duty)).toBe(false);
  expect(progression.practice()).toBe(practiceGoal - 1);
  economy.office.shift("papers");
  expect(progression.isComplete(N.Duty)).toBe(true);
  expect(progression.practice()).toBe(0);
  economy.office.clock("papers");
  advance(120_000);
  expect(progression.metrics().Handwork).toBe(practiceGoal + 20);
  expect(progression.practice()).toBe(20);
  expect(progression.points()).toBe(0);
}, 60_000);

// Estimates of human attention belong here, never in the reward calculation.
// Advance the running game in short bursts. A solo break fast-forwards twelve
// simulation seconds, so only navigating and using the controls costs wall time.
const normal = { taps: 4.5, read: 20, decide: 12, navigate: 3, check: 6 };
const focused = { taps: 5, read: 3, decide: 2, navigate: 1, check: 1 };
function play(origin: N.Crafting | N.Handwork, pace: typeof normal) {
  const { advance, progression, economy, inventory, needs, district } = start(origin);
  let seconds = 0;
  const spend = (duration: number) => {
    seconds += duration;
    advance(Math.round(duration * 1000));
  };
  const goals =
    origin === N.Handwork ? [N.Wholesale, N.Entrepreneur, N.Roads] : [N.Forestry, N.PersonalDevelopment, N.Handwork];
  const times = [];
  for (const goal of goals) {
    const from = seconds;
    spend(pace.navigate + pace.read + pace.decide);
    progression.scheduler.scheduleLast(goal);
    spend(pace.navigate);
    if (goal === N.Entrepreneur) {
      spend(pace.navigate + pace.check);
      district.trade(Resource.Food, 1, "sale");
      expect(progression.metrics().Sales).toBe(1);
      spend(pace.navigate);
    }
    if (goal === N.Roads) {
      spend(pace.navigate + pace.read + pace.decide);
      district.build(274, "farm");
      expect(progression.metrics().Builds).toBe(1);
      spend(pace.navigate);
    }
    while (!progression.isComplete(goal)) {
      expect(seconds - from, goal).toBeLessThan(300);
      if (origin === N.Handwork) {
        const shifts = Math.min(25, practiceGoal - progression.practice());
        for (let i = 0; i < shifts; i++) economy.office.shift("papers");
        spend(shifts / pace.taps);
      } else {
        if (needs.needs().Stress < economy.craftCost()) {
          spend(2 * pace.navigate + pace.check);
          advance(economy.breakMs, true);
        }
        let grown = 0;
        while (grown < 10 && needs.needs().Stress >= economy.craftCost() && !progression.isComplete(goal)) {
          economy.makeResource(Resource.Food);
          grown++;
        }
        spend(grown / pace.taps);
        if (!progression.isComplete(goal)) {
          spend(pace.navigate);
          let sold = 0;
          while (sold < 5 && inventory.resources().Food >= 1 && !progression.isComplete(goal)) {
            district.trade(Resource.Food, 1, "sale");
            sold++;
          }
          spend(sold / pace.taps);
        }
      }
      if (!progression.isComplete(goal)) spend(pace.check);
    }
    times.push(Math.round(seconds - from));
  }
  return times;
}

test.each([N.Handwork, N.Crafting] as const)(
  "%s reaches early skills in about two minutes, faster with a plan",
  (origin) => {
    const four = play(origin, { ...normal, taps: 4 });
    const usual = play(origin, normal);
    const five = play(origin, { ...normal, taps: 5 });
    const fast = play(origin, focused);
    console.info(origin, { four, usual, five, fast });
    five.forEach((s, i) => expect(s).toBeLessThan(four[i]));
    const average = usual.reduce((sum, n) => sum + n) / usual.length;
    expect(average).toBeGreaterThanOrEqual(95);
    expect(average).toBeLessThanOrEqual(145);
    fast.forEach((s, i) => expect(s).toBeLessThan(usual[i]));
  },
  90_000,
);
