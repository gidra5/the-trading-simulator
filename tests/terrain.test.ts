import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { adjoining, terrainFor, side } from "../src/economy/terrain";
import { createDistrict } from "../src/economy/district";
import { createInventory } from "../src/economy/inventory";

test("survey preserves river access, reproducible resources and buildable starter land", () => {
  const land = terrainFor(390, "riverside");
  expect(land).toEqual(terrainFor(390, "riverside"));
  expect(land).not.toEqual(terrainFor(391, "riverside"));
  expect(land).not.toEqual(terrainFor(390, "heights"));
  expect(land).toHaveLength(side * side);
  expect(land).toContain("water");
  expect(land).toContain("ore");
  for (let y = 8; y <= 15; y++) for (let x = 8; x <= 15; x++) expect(land[y * side + x]).toBe("grass");
  expect(adjoining(side)).not.toContain(side - 1);
  expect(adjoining(side * side)).not.toContain(side * side - side);
});

test("roads connect plants to stations and depots, removing a link loses the output bonus", () =>
  createRoot((dispose) => {
    const d = createDistrict(
      createInventory(),
      () => 390,
      () => 1,
      () => false,
    );
    d.found("builder", "Tom");
    const station = 11 * side + 16;
    d.build(station, "farm");
    expect(d.state().plots[station]).toBeNull();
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
