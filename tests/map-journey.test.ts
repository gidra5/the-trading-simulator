import { expect, test } from "vitest";
import { mapJourney } from "../src/ui-kit/mapJourney";
import { type Terrain } from "../src/economy/terrain";

import { worldId } from "../src/economy/world";

const origin = { x: 11.5, y: 11.5 };
const meadow = (): Terrain => "grass";
test("trips load at a door, follow the road through the junction and finish at the destination", () => {
  const route = mapJourney([274, 275, 276, 300, 324], new Set([275, 276, 300]), meadow, () => false, origin);
  expect(route.at(-1)).toEqual(route.at(0));
  expect(route.at(1.5)).toEqual(route.at(1));
  expect(route.at(0).left).toBeCloseTo(-68);
  expect(route.at(0.5)).toMatchObject({ left: 100, top: 0, street: true });
  expect(route.at(0.9)).toMatchObject({ sign: -1, away: false });
  expect(route.at(1).left).toBeCloseTo(-68);
});

test("paths follow a warehouse perimeter and can use ferry channels in either direction", () => {
  const route = mapJourney([274, 275, 276], new Set(), meadow, (i) => i === 275, origin);
  expect(route.at(0.5).left).toBeCloseTo(-47);
  const channel = (i: number) => (i === 275 ? "water" : "grass");
  const ferry = mapJourney([276, 275, 274], new Set(), channel, () => false, origin);
  expect(ferry.at(0.5)).toMatchObject({ water: true, away: true, sign: -1 });
  expect(ferry.at(0.05).water).toBe(false);
  expect(ferry.at(1).water).toBe(false);
});

test("adjacent firms have a visible handoff even without a road between them", () => {
  const adjacent = mapJourney([274, 275], new Set(), meadow, () => true, origin);
  expect(adjacent.at(0.5).left).toBe(-50);
  expect(adjacent.at(1).left - adjacent.at(0).left).toBeCloseTo(36);
});

test("routes use world geometry across district lines and remote cell addresses", () => {
  for (const x of [0, 24, 48, -237234, 500022]) {
    const path = [x - 1, x, x + 1].map((n) => worldId(n, 15));
    const r = mapJourney(path, new Set([path[1]]), meadow, () => false, { x, y: 15 });
    expect(r.at(0.5)).toMatchObject({ left: 0, top: 0, street: true });
    expect(r.at(1).left).toBeCloseTo(68);
  }
});
