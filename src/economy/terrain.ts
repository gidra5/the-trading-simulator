import type { Crop } from "./sources";
import { clamp } from "../utils";
import { offsetOf, type Borough } from "./metropolis";
import { side, worldId, worldMax, worldMin, worldPosition } from "./world";

export { side };
export type Terrain = "grass" | "grove" | "loam" | "ore" | "water" | "ridge" | "station" | "landmark";

// A lattice corner is a function of its coordinates, never of the viewport
// or the order in which the map was explored.
function corner(seed: number, x: number, y: number) {
  let n = seed ^ Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca77);
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

const ease = (n: number) => n * n * (3 - 2 * n);
const blend = (from: number, to: number, weight: number) => from + (to - from) * weight;

function line(seed: number, x: number, row: number) {
  const col = Math.floor(x);
  return blend(corner(seed, col, row), corner(seed, col + 1, row), ease(x - col));
}

function field(seed: number, x: number, y: number) {
  const row = Math.floor(y);
  return blend(line(seed, x, row), line(seed, x, row + 1), ease(y - row));
}

// Gentle bends in the founding valley widen into long meanders upstream.
function bend(seed: number, along: number, center: number) {
  const away = ease(clamp((Math.abs(along - 23.5) - 25) / 144, 0, 1));
  const bends = (line(seed, along / 100, 1) - 0.5) * 51 + (line(seed, along / 36, 2) - 0.5) * 13;
  return center + away * bends + (line(seed, along / 14, 3) - 0.5) * 4.2 + (line(seed, along / 6, 4) - 0.5) * 1.6;
}

const railOffset = (n: number) => n - 96 * Math.round(n / 96);

// Bend the whole river around the station approach instead of cutting a
// square hole in the water. Both channels are confined to a 76-cell belt.
function channel(seed: number, along: number, center: number, rail: number, cross: number) {
  const value = bend(seed, along, center);
  if (Math.abs(rail) >= 18) return value;
  const offset = bend(seed, along - rail, center) - cross;
  const shift = (offset < 0 ? -1 : 1) * Math.max(0, 7 - Math.abs(offset));
  return value + shift * ease(1 - Math.abs(rail) / 18);
}

export function landAt(seed: number, i: number): Terrain {
  const { x, y } = worldPosition(i);
  const dx = railOffset(x - 16);
  const dy = railOffset(y - 11);
  if (dx === 0 && dy === 0) return "station";
  if (x >= 0 && x < 2 * side && y >= 0 && y < 2 * side) {
    const col = x % side;
    const row = y % side;
    if (col === 16 && row === 11) return "station";
    if (col === 11 && row === 7) return "landmark";
    if (col >= 8 && col <= 15 && row >= 8 && row <= 15) return "grass";
  }

  if (Math.abs(y - 21.8) <= 38 || (y >= 0 && Math.abs(x - 22.5) <= 38)) {
    const river = channel(seed, x, 21.8, dx, 11);
    if (Math.abs(y - river) < 1.4 + line(seed, x / 21, 5) * 0.75) return "water";
    if (y >= river && Math.abs(x - channel(seed + 397, y, 22.5, dy, 16)) < 1.35 + line(seed, y / 28, 6) * 0.6)
      return "water";
  }

  // Watersheds produce lakes and highlands. Each station stands on a
  // gradual rise with room for streets and a depot beside the tracks.
  const outskirts = Math.max(0, Math.abs(x - 23.5) - 24, Math.abs(y - 23.5) - 18);
  const wild = ease(Math.min(1, outskirts / 19, (dx * dx + dy * dy) / 56));
  const relief = field(seed + 71, x / 49, y / 45) * 0.73 + field(seed + 73, x / 13, y / 14) * 0.27;
  if (relief < wild * 0.235) return "water";
  const rock = field(seed + 101, x / 7, y / 6);
  if (relief + 0.17 * rock > 1.17 - wild * 0.33) return "ridge";

  const soil = field(seed + 127, x / 5, y / 4);
  const stand = field(seed + 193, x / 4, y / 5);
  if (rock > 0.77 && soil < 0.68) return "ore";
  if (soil > 0.73) return "loam";
  if (stand + 0.13 * soil > 0.73) return "grove";
  return "grass";
}

export function terrainFor(seed: number, borough: Borough): Terrain[] {
  const start = offsetOf(borough);
  return Array.from({ length: side * side }, (_, i) => landAt(seed, start + i));
}

export const developable = (land: Terrain) => land === "grass" || land === "grove" || land === "loam" || land === "ore";

export function adjoining(i: number) {
  const { x, y } = worldPosition(i);
  const cells: number[] = [];
  if (x > worldMin) cells.push(worldId(x - 1, y));
  if (x < worldMax) cells.push(worldId(x + 1, y));
  if (y > worldMin) cells.push(worldId(x, y - 1));
  if (y < worldMax) cells.push(worldId(x, y + 1));
  return cells;
}

// Each reserve stays with its parcel, even when a shop moves or changes hands.
export function growingSeason(seed: number, i: number, land: Terrain, kind: Crop) {
  const { x, y } = worldPosition(i);
  if (kind === "forge") {
    const interval = 16;
    const renewal = (land === "ore" ? 52 : 32) + Math.floor(corner(seed + 397, x, y) * 9);
    return { interval, renewal, offset: Math.floor(corner(seed + 419, x, y) * interval), capacity: renewal * 2 };
  }
  const farm = kind === "farm";
  const rich = land === (farm ? "loam" : "grove");
  const poor = land === "ore";
  const variation = corner(seed + (farm ? 319 : 353), x, y);
  const interval = farm ? 6 : 9;
  const renewal = (farm ? 32 : 34) + Math.floor(variation * 9) + (rich ? 21 : poor ? -9 : 0);
  const offset = Math.floor(corner(seed + 373, x, y) * interval);
  return { interval, renewal, offset, capacity: renewal * 2 };
}
