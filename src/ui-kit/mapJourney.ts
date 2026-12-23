import { worldPosition, worldId } from "../economy/world";
import type { Terrain } from "../economy/terrain";
import { clamp } from "../utils";
import { project } from "./mapCamera";

// The simulation supplies the route. Draw the final few yards to each loading
// bay, following the perimeter of occupied parcels instead of crossing a roof.
export function mapJourney(
  path: number[],
  roads: ReadonlySet<number>,
  land: (i: number) => Terrain,
  occupied: (i: number) => boolean,
  origin: { x: number; y: number },
) {
  const waypoints: { x: number; y: number; distance: number }[] = [];
  function add(x: number, y: number) {
    const prev = waypoints.at(-1);
    const distance = prev ? prev.distance + Math.hypot(x - prev.x, y - prev.y) : 0;
    if (distance !== prev?.distance) waypoints.push({ x, y, distance });
  }
  const points = path.map(worldPosition);
  path.forEach((i, k) => {
    const { x, y } = points[k];
    const prev = points[k - 1],
      next = points[k + 1];
    if (!prev || !next) {
      const door = next ?? prev;
      add(x + (door.x - x) * 0.32, y + (door.y - y) * 0.32);
      return;
    }
    const before = { x: (x + prev.x) / 2, y: (y + prev.y) / 2 };
    const after = { x: (x + next.x) / 2, y: (y + next.y) / 2 };
    add(before.x, before.y);
    if (!roads.has(i) && (occupied(i) || land(i) === "ridge" || land(i) === "grove" || land(i) === "ore")) {
      if (prev.x === next.x) {
        add(x + 0.47, before.y);
        add(x + 0.47, after.y);
      } else if (prev.y === next.y) {
        add(before.x, y + 0.47);
        add(after.x, y + 0.47);
      } else {
        add(before.x + after.x - x, before.y + after.y - y);
      }
    } else add(x, y);
    add(after.x, after.y);
  });
  const d = waypoints
    .map(({ x, y }, i) => {
      const { left, top } = project(x, y, origin);
      return `${i === 0 ? "M" : "L"}${left} ${top}`;
    })
    .join("");
  const length = waypoints.at(-1)!.distance;
  function at(progress: number) {
    const distance = clamp(progress, 0, 1) * length;
    const j = waypoints.findIndex((p, i) => i > 0 && p.distance >= distance);
    const a = waypoints[j - 1],
      b = waypoints[j];
    const f = (distance - a.distance) / (b.distance - a.distance);
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const x = a.x + dx * f,
      y = a.y + dy * f;
    const cell = worldId(Math.round(x), Math.round(y));
    const { left, top } = project(x, y, origin);
    return {
      left,
      top,
      sign: dx > dy ? 1 : -1,
      away: dx + dy < 0,
      water: land(cell) === "water",
      street: roads.has(cell),
    };
  }
  return { d, at };
}
