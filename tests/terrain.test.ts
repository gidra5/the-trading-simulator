import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { adjoining, terrainFor, side } from "../src/economy/terrain";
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

test("a blueprint survives saving, quotes one free starter and only spends when the whole development fits", () =>
  createRoot((dispose) => {
    const inventory = createInventory();
    const d = createDistrict(
      inventory,
      () => 17,
      () => 1,
      () => false,
    );
    d.sketch(274, "farm");
    d.sketch(275, "mill");
    d.sketch(276, "road");
    d.sketch(277, "works");
    expect(d.draft()).toHaveLength(3);
    expect(d.pricePlan()).toBe(39);
    const draft = structuredClone(d.state());
    d.discard();
    expect(d.draft()).toHaveLength(0);
    d.restore(draft);
    d.construct();
    expect(d.state().plots[274]).toBeNull();
    inventory.addResource(Resource.Money, 39);
    d.construct();
    expect(d.draft()).toHaveLength(0);
    expect(d.state().plots[274]?.kind).toBe("farm");
    expect(d.state().plots[275]?.paid).toBe(36);
    expect(d.state().roads).toEqual([276]);
    expect(inventory.resources().Money).toBe(0);
    expect(d.state().contracts[0].cargo).toEqual({ Food: 6 });
    dispose();
  }));
