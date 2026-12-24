import { clamp } from "../utils";
import type { Building, DistrictSnapshot } from "./district";
import { boroughOf } from "./metropolis";
import { adjoining, type Terrain } from "./terrain";

type Plots = DistrictSnapshot["plots"];

export function energizedCells(plots: Plots) {
  const powered = new Set<number>();
  const queue = new Set<number>();
  for (const [key, p] of Object.entries(plots)) if (p.kind === "turbine" && !p.paused) queue.add(+key);

  // Windmills supply their immediate neighbors. Only substations extend
  // workshop coverage to the second ring, but both can reach a relay there.
  for (const i of queue) {
    const relay = plots[i].kind === "substation";
    powered.add(i);
    for (const near of adjoining(i)) {
      powered.add(near);
      for (const j of [near, ...adjoining(near)]) {
        if (relay) powered.add(j);
        if (plots[j]?.kind === "substation" && !plots[j].paused) queue.add(j);
      }
    }
  }
  return powered;
}

const heavy = (kind: Building | undefined) => kind === "forge" || kind === "works" || kind === "mill";

export function zoning(
  plots: Plots,
  powered: Set<number>,
  land: (i: number) => Terrain,
  i: number,
  ordinances: DistrictSnapshot["metro"]["ordinances"],
) {
  const active = (j: number) => (plots[j]?.paused ? undefined : plots[j]?.kind);
  const kind = active(i);
  const neighbors = adjoining(i);
  const nearby = neighbors.map(active);
  const park = nearby.includes("park");
  const industry = nearby.filter(heavy).length;
  const amenities = nearby.reduce(
    (sum, k, n) => sum + (k === "park" || k === "hall" ? 2 : Number(k === "college" || land(neighbors[n]) === "water")),
    0,
  );
  const livability = (ordinances[boroughOf(i)] === "garden" ? 2 : 0) + amenities - industry * (park ? 1 : 2);
  const residential = !plots[i] || kind === "homes";
  const conflict =
    (kind === "homes" && industry > 0 && !park) ||
    (heavy(kind) && neighbors.some((j) => active(j) === "homes" && !adjoining(j).some((k) => active(k) === "park")));
  const terrain = land(i);
  const natural =
    (terrain === "loam" && (!kind || kind === "farm")) ||
    (terrain === "grove" && (!kind || kind === "mill")) ||
    (terrain === "ore" && (!kind || kind === "forge"));
  const ideal =
    (residential && livability > 0) ||
    natural ||
    ((kind === "farm" || kind === "clinic") && nearby.includes("vault")) ||
    ((kind === "hall" || kind === "park" || kind === "college") && nearby.includes("homes"));
  const grid = powered.has(i);
  const status = conflict ? "conflict" : grid ? "grid" : ideal ? "ideal" : "neutral";
  const value = clamp(
    50 + (residential ? livability * 8 : conflict ? -16 : 0) + 10 * Number(grid) + 10 * Number(ideal),
    0,
    100,
  );
  return { status, value, livability, grid, buffered: residential && park && industry > 0 } as const;
}
