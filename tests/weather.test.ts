import { expect, test } from "vitest";
import { newCampaign } from "../src/economy/campaign";
import { newAcademy } from "../src/economy/knowledge";
import { worldId } from "../src/economy/world";
import { side } from "../src/economy/terrain";
import { forecast, weatherOutput } from "../src/economy/weather";
import type { Building, DistrictSnapshot } from "../src/economy/district";

function field() {
  const plots: DistrictSnapshot["plots"] = {};
  const city = { cycle: 0, plots, academy: newAcademy(), campaign: newCampaign() };
  const build = (i: number, kind: Building, paused = false) =>
    (plots[i] = { kind, paused, level: 1, paid: 0, wear: 0, gear: null, cap: null });
  const bonus = (i: number, sky: ReturnType<typeof forecast>["sky"]) => {
    const seed = 821;
    for (let n = 0; n < 192; n += 12)
      if (forecast(seed, n, "classic").sky === sky) {
        city.cycle = n;
        break;
      }
    expect(forecast(seed, city.cycle, "classic").sky).toBe(sky);
    return weatherOutput(city, seed, i);
  };
  return { build, bonus, city };
}
test("every forecast agrees with the next weather front and starts clear", () => {
  const results = new Set<string>();
  for (const seed of [0, 1, 7, 17, 234, 789, 4294967295]) {
    const year = [];
    for (let cycle = 0; cycle < 192; cycle++) {
      const { remaining, next, sky } = forecast(seed, cycle, "classic");
      expect(forecast(seed, cycle + remaining, "classic").sky).toBe(next);
      if (cycle < 12) expect(sky).toBe("clear");
      year.push(sky);
    }
    expect(new Set(year).size).toBe(5);
    results.add(year.join());
  }
  expect(results.size).toBeGreaterThan(1);
});

test("showers, heat and snow reward different industries and upgrades", () => {
  const { city, build, bonus } = field();
  build(5, "farm");
  build(6, "clinic");
  expect(bonus(5, "showers")).toBe(1);
  expect(bonus(6, "showers")).toBe(0);
  expect(bonus(6, "snow")).toBe(1);
  expect(bonus(5, "heat")).toBe(0);
  build(4, "park");
  expect(bonus(5, "heat")).toBe(1);
  build(4, "park", true);
  expect(bonus(5, "heat")).toBe(0);
  city.academy.tech.push("coldStorage");
  expect(bonus(5, "heat")).toBe(1);
});

test("wind power crosses a district line only when parcels actually touch", () => {
  const { build, bonus } = field();
  const end = side * side - 1;
  build(end, "turbine");
  build(end + 1, "mill");
  build(end + side, "mill");
  build(end - 1, "works");
  expect(bonus(end + 1, "wind")).toBe(0);
  expect(bonus(end + side, "wind")).toBe(0);
  expect(bonus(end - 1, "wind")).toBe(1);
  const east = worldId(24, 23);
  build(east, "mill");
  expect(bonus(east, "wind")).toBe(1);
  build(end, "turbine", true);
  expect(bonus(end - 1, "wind")).toBe(0);
});
