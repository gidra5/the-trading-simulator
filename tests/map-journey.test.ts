import { expect, test } from "vitest";
import { mapJourney } from "../src/ui-kit/mapJourney";
import { type Terrain } from "../src/economy/terrain";

const meadow: Terrain[] = Array(24 * 24).fill("grass");
test("trips load at a door, follow the road through the junction and finish at the destination", () => {
  const route = mapJourney([274, 275, 276, 300, 324], new Set([275, 276, 300]), meadow, () => false);
  expect(route.at(-1)).toEqual(route.at(0));
  expect(route.at(1.5)).toEqual(route.at(1));
  expect(route.at(0).left).toBeCloseTo(-68);
  expect(route.at(0.5)).toMatchObject({ left: 100, top: 0, street: true });
  expect(route.at(0.9)).toMatchObject({ sign: -1, away: false });
  expect(route.at(1).left).toBeCloseTo(-68);
});

test("paths follow a warehouse perimeter and can use ferry channels in either direction", () => {
  const route = mapJourney([274, 275, 276], new Set(), meadow, (i) => i === 275);
  expect(route.at(0.5).left).toBeCloseTo(-47);
  const channel = meadow.slice();
  channel[275] = "water";
  const ferry = mapJourney([276, 275, 274], new Set(), channel, () => false);
  expect(ferry.at(0.5)).toMatchObject({ water: true, away: true, sign: -1 });
  expect(ferry.at(0.05).water).toBe(false);
  expect(ferry.at(1).water).toBe(false);
});

test("adjacent firms have a visible handoff even without a road between them", () => {
  const adjacent = mapJourney([274, 275], new Set(), meadow, () => true);
  expect(adjacent.at(0.5).left).toBe(-50);
  expect(adjacent.at(1).left - adjacent.at(0).left).toBeCloseTo(36);
});
