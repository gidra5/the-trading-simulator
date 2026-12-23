import { expect, test } from "vitest";
import { boroughOf, boroughs, offsetOf } from "../src/economy/metropolis";
import { side, validCell, worldDistance, worldId, worldMax, worldMin, worldPosition } from "../src/economy/world";

test("the four original downtown blocks retain their row-major lot numbers", () => {
  for (const [q, name] of boroughs.entries()) {
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        const i = offsetOf(name) + y * side + x;
        const wx = x + (q % 2) * side;
        const wy = y + Math.floor(q / 2) * side;
        const pos = worldPosition(i);
        expect(validCell(i) && worldId(wx, wy) === i && pos.x === wx && pos.y === wy && boroughOf(i) === name).toBe(
          true,
        );
      }
    }
  }
});

test("global addresses span a million cells in each direction and have no second downtown address", () => {
  expect(worldMax - worldMin + 1).toBe(1_000_000);
  expect(worldId(worldMin, worldMin)).toBe(2304);
  expect(worldId(worldMax, worldMax)).toBe(1_000_000_002_303);
  const corners = [worldMin, -17_615, -1, 0, 23, 24, 47, 48, 80_123, worldMax];
  for (const x of corners) {
    for (const y of corners) {
      const i = worldId(x, y);
      expect(validCell(i)).toBe(true);
      expect(worldPosition(i)).toEqual({ x, y });
      expect(boroughOf(i)).toBe(x < 24 ? (y < 24 ? "riverside" : "uptown") : y < 24 ? "foundry" : "heights");
      const address = 2304 + (y - worldMin) * 1_000_000 + x - worldMin;
      expect(validCell(address)).toBe(address === i);
    }
  }
  expect(worldDistance(worldId(worldMin, worldMax), worldId(worldMax, worldMin))).toBe(1_999_998);
  expect(worldDistance(worldId(23, 23), worldId(24, 24))).toBe(2);
  expect(worldDistance(worldId(0, 0), worldId(-1, 0))).toBe(1);
});

test("out of range coordinates never wrap to a neighboring row", () => {
  for (const n of [worldMin - 1, worldMax + 1, 3.5, Infinity, NaN]) {
    expect(validCell(worldId(n, 0))).toBe(false);
    expect(validCell(worldId(0, n))).toBe(false);
  }
  for (const n of [-1, 0.1, 1_000_000_002_304, Infinity, NaN]) expect(validCell(n)).toBe(false);
});
