import { createRng } from "../rng";
import type { Borough } from "./metropolis";

export const side = 24;
export type Terrain = "grass" | "grove" | "loam" | "ore" | "water" | "ridge" | "station" | "landmark";

// The railhead, civic square and a flat starting meadow give every seed a
// viable opening. Outlying river bends and mineral seams follow the survey.
export function terrainFor(seed: number, borough: Borough): Terrain[] {
  const salt = { riverside: 203, foundry: 457, uptown: 719, heights: 997 };
  const rng = createRng(seed + salt[borough] * 65537).sample;
  const phase = rng() * Math.PI * 2;
  const sweep = 0.19 + 0.13 * rng();
  const width = borough === "riverside" ? 2.8 : 1.4;
  const hills = borough === "heights" ? 3.2 : 1.7;
  const ore = borough === "foundry" ? 0.42 : 0.18;
  const patches = Array.from(
    { length: 28 },
    () =>
      ({
        x: rng() * side,
        y: rng() * side,
        radius: 1.4 + rng() * 2,
        kind: rng() < ore ? "ore" : rng() < 0.45 ? "loam" : "grove",
      }) as const,
  );
  return Array.from({ length: side * side }, (_, i) => {
    const x = i % side;
    const y = Math.floor(i / side);
    if (x === 16 && y === 11) return "station";
    if (x === 11 && y === 7) return "landmark";
    if (x >= 8 && x <= 15 && y >= 8 && y <= 15) return "grass";
    const bank = 18.4 + 1.7 * Math.sin(sweep * x + phase) + 0.6 * Math.cos(x * 0.52 - phase);
    if (y >= Math.floor(bank) && y < Math.floor(bank + width)) return "water";
    if (y < Math.max(0, hills + 1.4 * Math.cos(x * 0.38 + phase) + rng() - 0.7)) return "ridge";
    const field = patches.find((p) => (x - p.x) ** 2 + (y - p.y) ** 2 < p.radius ** 2 + (rng() - 0.5));
    return field?.kind ?? (rng() < 0.1 ? "grove" : "grass");
  });
}

export const developable = (land: Terrain) => land === "grass" || land === "grove" || land === "loam" || land === "ore";

export function adjoining(i: number) {
  const x = i % side;
  const y = Math.floor(i / side) % side;
  const cells: number[] = [];
  if (x) cells.push(i - 1);
  if (x < side - 1) cells.push(i + 1);
  if (y) cells.push(i - side);
  if (y < side - 1) cells.push(i + side);
  return cells;
}
