import { createRoot } from "solid-js";
import { expect, onTestFinished, test } from "vitest";
import { Resource } from "../src/economy/inventory";
import { lunchOrderSize, ProgressionNode as N } from "../src/progression/data";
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
  for (let i = 1; i < 180; i++) economy.office.shift("papers");
  advance(300_000);
  expect(progression.isComplete(N.Duty)).toBe(false);
  expect(progression.metrics().Handwork).toBe(179);
  economy.office.shift("papers");
  expect(progression.isComplete(N.Duty)).toBe(true);
  economy.office.clock("papers");
  advance(120_000);
  expect(progression.metrics().Handwork).toBe(180 + 20);
  expect(progression.metrics().Crafts).toBe(0);
  expect(progression.metrics().FoodSales).toBe(0);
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
    origin === N.Handwork
      ? [N.Duty, N.Wholesale, N.Entrepreneur]
      : [N.Quarrying, N.Forestry, N.Smithing, N.Prospecting, N.CopperMining, N.Handwork];
  const times = [];
  for (const goal of goals) {
    const from = seconds;
    spend(pace.navigate + pace.read + pace.decide);
    progression.scheduler.scheduleLast(goal);
    spend(pace.navigate);
    while (!progression.isComplete(goal)) {
      expect(seconds - from, goal + JSON.stringify(inventory.resources())).toBeLessThan(300);
      if (goal === N.Duty) {
        const shifts = Math.min(25, 180 - progression.metrics().Handwork);
        for (let i = 0; i < shifts; i++) economy.office.shift("papers");
        spend(shifts / pace.taps);
      } else if (goal === N.Wholesale) {
        for (let i = 0; i < 5; i++) district.trade(Resource.Food, 1, "sale");
        spend(pace.navigate + 5 / pace.taps);
      } else if (goal === N.Entrepreneur) {
        const side = inventory.resources().Food < 20 ? "purchase" : "sale";
        district.trade(Resource.Food, 5, side);
        spend(pace.navigate + 2 / pace.taps);
      } else if (goal === N.Handwork && inventory.resources().Food >= lunchOrderSize) {
        spend(pace.navigate + 1 / pace.taps);
        economy.apprentice();
      } else {
        const gathering = () => {
          if (goal === N.Smithing) return progression.metrics().Timber < 35 ? Resource.Commodities : Resource.Stone;
          if (goal === N.Prospecting) return Resource.Stone;
          if (goal === N.CopperMining) return Resource.Iron;
          return Resource.Food;
        };
        const good = gathering();
        if (needs.needs().Stress < economy.craftCost(good)) {
          spend(2 * pace.navigate + pace.check);
          advance(economy.breakMs, true);
        }
        let made = 0;
        while (made < 10 && needs.needs().Stress >= economy.craftCost(good) && !progression.isComplete(goal)) {
          economy.makeResource(good);
          made++;
          if (gathering() !== good) break;
        }
        spend(made / pace.taps);
        if ((goal === N.Quarrying || goal === N.Forestry) && inventory.resources().Food >= 5) {
          spend(pace.navigate);
          for (let i = 0; i < 5; i++) district.trade(Resource.Food, 1, "sale");
          spend(5 / pace.taps);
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
    expect(five[0]).toBeLessThan(four[0]);
    const average = usual.reduce((sum, n) => sum + n) / usual.length;
    expect(average).toBeGreaterThanOrEqual(95);
    expect(average).toBeLessThanOrEqual(145);
    fast.forEach((s, i) => expect(s).toBeLessThan(usual[i]));
  },
  90_000,
);

test("a worker can open the Academy at full health while paused", () => {
  const { progression, economy, district, needs } = start(N.Handwork);
  progression.scheduler.scheduleLast(N.Science);
  for (let i = 0; i < 32; i++) economy.office.shift("papers");
  for (let i = 0; i < 8; i++) economy.eatFood();
  expect(needs.needs().Health).toBe(100);
  for (let i = 0; i < 3; i++) economy.routines.run("walk");
  expect(needs.needs()).toMatchObject({ Food: 76, Sleep: 88 });
  for (let i = 0; i < 6; i++) economy.routines.run("read");
  expect(progression.isComplete(N.Science)).toBe(true);
  expect(progression.metrics()).toMatchObject({ Meals: 8, Walks: 3, Readings: 6, Studies: 0 });
  expect(district.academy().points).toBe(48);
  district.analyze("physics");
  expect(progression.metrics().Studies).toBe(1);
  expect(district.academy().points).toBe(16);
});

test("a grower can reach the workshop within starter storage without unlocking trade", () => {
  const { progression, economy, advance, needs } = start(N.Crafting);
  progression.scheduler.scheduleLast(N.Engineering);
  for (const [resource, count] of [
    [Resource.Food, 40],
    [Resource.Commodities, 35],
    // At low Calm the twelve attempts for Smithing can yield fewer than
    // eight units. Gather through the Prospecting milestone to cover Tools.
    [Resource.Stone, 20],
    [Resource.Tools, 8],
  ] as const) {
    for (let i = 0; i < count; i++) {
      if (needs.needs().Stress < economy.craftCost(resource)) advance(economy.breakMs, true);
      economy.makeResource(resource);
    }
  }
  expect([...progression.completed()]).toEqual([N.Crafting, N.Forestry, N.Quarrying, N.Smithing, N.Engineering]);
  expect(progression.metrics()).toMatchObject({ Crafts: 103, Timber: 35, Stone: 20, Tools: 8, FoodSales: 0 });
});
