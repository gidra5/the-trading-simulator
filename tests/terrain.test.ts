import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { adjoining, developable, landAt, terrainFor, side } from "../src/economy/terrain";
import { boroughs, offsetOf } from "../src/economy/metropolis";
import { validCell, worldDistance, worldId, worldMin, worldMax } from "../src/economy/world";
import { createDistrict } from "../src/economy/district";
import { createInventory, Resource } from "../src/economy/inventory";

test("survey preserves river access, reproducible resources and buildable starter land", () => {
  const land = terrainFor(390, "riverside");
  expect(land).toEqual(terrainFor(390, "riverside"));
  expect(land).not.toEqual(terrainFor(391, "riverside"));
  expect(land).not.toEqual(terrainFor(390, "heights"));
  expect(land).toHaveLength(side * side);
  expect(land).toContain("water");
  expect(land).toContain("ore");
  for (let y = 8; y <= 15; y++) for (let x = 8; x <= 15; x++) expect(land[y * side + x]).toBe("grass");
});

test("roads connect plants to stations and depots, removing a link loses the output bonus", () =>
  createRoot((dispose) => {
    const d = createDistrict(
      createInventory(),
      () => 390,
      () => 1,
      () => false,
      { train: () => {}, brokerage: () => 0 },
    );
    d.found("builder", "Tom");
    const station = 11 * side + 16;
    d.build(station, "farm");
    expect(d.state().plots[station]).toBeUndefined();
    d.build(station - 4, "farm");
    d.pave(station - 3);
    d.pave(station - 2);
    expect(d.production(station - 4)?.amount).toBe(3);
    d.pave(station - 1);
    expect(d.production(station - 4)?.amount).toBe(4);
    d.pave(station - 2);
    expect(d.production(station - 4)?.amount).toBe(3);
    d.build(station - 2, "depot");
    expect(d.production(station - 4)?.amount).toBe(4);
    d.manage(station - 2, "pause");
    expect(d.production(station - 4)?.amount).toBe(3);
    const ore = terrainFor(390, "riverside").indexOf("ore");
    d.build(ore, "forge");
    expect(d.production(ore)?.natural).toBe(true);
    dispose();
  }));

test("a blueprint survives saving and only spends when the whole development fits", () =>
  createRoot((dispose) => {
    const inventory = createInventory();
    const d = createDistrict(
      inventory,
      () => 17,
      () => 1,
      () => false,
      { train: () => {}, brokerage: () => 0 },
    );
    d.sketch(274, "farm");
    d.sketch(275, "mill");
    d.sketch(276, "road");
    d.sketch(277, "works");
    expect(d.draft()).toHaveLength(3);
    expect(d.pricePlan()).toBe(32 + 36 + 3);
    const draft = structuredClone(d.state());
    d.discard();
    expect(d.draft()).toHaveLength(0);
    d.restore(draft);
    inventory.addResource(Resource.Money, 70);
    d.construct();
    expect(d.state().plots[274]).toBeUndefined();
    expect(inventory.resources().Money).toBe(70);
    inventory.addResource(Resource.Money, 1);
    d.construct();
    expect(d.draft()).toHaveLength(0);
    expect(d.state().plots[274]).toMatchObject({ kind: "farm", paid: 32 });
    expect(d.state().plots[275]?.paid).toBe(36);
    expect(d.state().roads).toEqual([276]);
    expect(inventory.resources().Money).toBe(0);
    expect(d.state().contracts[0].cargo).toEqual({ Food: 6 });
    dispose();
  }));

test("adjacency crosses survey and district lines without wrapping numbered lots", () => {
  expect(adjoining(side)).not.toContain(side - 1);
  expect(adjoining(side - 1)).toContain(side * side);
  expect(adjoining(side * (side - 1))).toContain(side * side * 2);
  for (const x of [worldMin, -17, -1, 0, 23, 24, 47, 48, 191_113, worldMax]) {
    for (const y of [worldMin, -1, 0, 23, 24, 47, 48, worldMax]) {
      const i = worldId(x, y);
      const neighbors = adjoining(i);
      const edgeX = x === worldMin || x === worldMax;
      const edgeY = y === worldMin || y === worldMax;
      expect(new Set(neighbors).size).toBe(4 - Number(edgeX) - Number(edgeY));
      for (const j of neighbors) {
        expect(validCell(j)).toBe(true);
        expect(adjoining(j)).toContain(i);
        expect(worldDistance(i, j)).toBe(1);
      }
    }
  }
});

test("each downtown survey is a window into the same map with protected meadows and the entire Riverside layout", () => {
  for (const seed of [0, 17, 390, 1729, 4294967295]) {
    for (const name of boroughs) {
      const survey = terrainFor(seed, name);
      expect(survey.every((tile, i) => tile === landAt(seed, offsetOf(name) + i))).toBe(true);
      expect(survey[11 * side + 16]).toBe("station");
      expect(survey[7 * side + 11]).toBe("landmark");
      for (let y = 8; y <= 15; y++) expect(survey.slice(side * y + 8, side * y + 16)).toEqual(Array(8).fill("grass"));
    }
  }
  let sites = 0;
  for (let y = 6; y <= 16; y++) for (let x = 6; x <= 16; x++) sites += Number(developable(landAt(1729, worldId(x, y))));
  expect(sites).toBe(119);
});

test("river channels remain connected across the founding blocks and their edges", () => {
  for (const seed of [1, 17, 390, 1729, 4294967295]) {
    const water = new Set<number>();
    for (let x = -24; x < 72; x++)
      for (let y = 12; y < 72; y++) {
        const i = worldId(x, y);
        if (landAt(seed, i) === "water") water.add(i);
      }
    const start = [...water].find((i) => worldDistance(i, worldId(0, 20)) <= 2)!;
    const visited = new Set([start]);
    for (const i of visited) for (const j of adjoining(i)) if (water.has(j)) visited.add(j);
    for (const x of [-24, 0, 23, 24, 47, 48, 71]) {
      expect(Array.from({ length: 12 }, (_, k) => worldId(x, 15 + k)).some((i) => visited.has(i))).toBe(true);
    }
    expect(Array.from({ length: 16 }, (_, k) => worldId(15 + k, 71)).some((i) => visited.has(i))).toBe(true);
  }
});

test("distant coordinates have distinct geography and stations on the regional rail network", () => {
  const block = (x: number, y: number) =>
    Array.from({ length: side * side }, (_, i) => landAt(1729, worldId(x + (i % side), y + Math.floor(i / side))));
  const landmarks = new Set<string>();
  for (const n of [-5000, -89, -1, 1, 813, 5000]) {
    const x = 16 + 96 * n;
    const y = 11 - 96 * n;
    expect(landAt(1729, worldId(x, y))).toBe("station");
    const survey = block(x - 16, y - 11);
    expect(survey).not.toContain("landmark");
    expect(survey).not.toEqual(block(x - 16 + side, y - 11));
    landmarks.add(survey.join());
  }
  expect(landmarks.size).toBe(6);
});

test("remote stations keep their street approaches clear across river bends and highlands", () => {
  for (let n = -5000; n <= 5000; n += 37) {
    for (const [x, y] of [
      [16 + n * 96, 11],
      [16, 11 + n * 96],
      [16 + n * 96, 11 - 96 * n],
    ]) {
      const station = worldId(x, y);
      expect(landAt(1729, station)).toBe("station");
      expect(adjoining(station).every((i) => developable(landAt(1729, i)))).toBe(true);
    }
  }
});

test("roads connect a distant workplace to its station without allocating distant empty blocks", () =>
  createRoot((dispose) => {
    const d = createDistrict(
      createInventory(),
      () => 1729,
      () => 1,
      () => false,
      { train: () => {}, brokerage: () => 0 },
    );
    d.found("builder", "June");
    const x = 16 + 96 * 2600;
    const y = 11 + 96 * 1300;
    const field = worldId(x - 2, y);
    const street = worldId(x - 1, y);
    d.build(field, "farm");
    expect(d.state().plots[field]?.kind).toBe("farm");
    const before = d.production(field)!.amount;
    d.pave(street);
    expect(d.production(field)!.amount).toBe(before + 1);
    expect(Object.keys(d.state().plots)).toEqual([String(field)]);
    d.pave(street);
    expect(d.production(field)!.amount).toBe(before);
    dispose();
  }));
