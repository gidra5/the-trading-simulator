import type { Mode } from "./campaign";
import { growingSeason, type Terrain } from "./terrain";
import { seasonAt } from "./weather";
import { validCell } from "./world";

export type Crop = "farm" | "mill" | "forge";
type Stand = { stock: number; cycle: number; tended: number };
export type Sources = Record<number, Partial<Record<Crop, Stand>>>;

// Growth accrues in staggered harvests. Project forward only for parcels
// being inspected or worked, including parcels left fallow or demolished.
export function landStock(
  sources: Sources,
  seed: number,
  i: number,
  land: Terrain,
  kind: Crop,
  cycle: number,
  mode: Mode,
) {
  const { interval, renewal: base, offset, capacity } = growingSeason(seed, i, land, kind);
  const previous = sources[i]?.[kind];
  const season = (at: number) => Math.floor((at + offset) / interval);
  const elapsed = previous ? season(cycle) - season(previous.cycle) : 0;
  const extra = previous ? Math.min(elapsed, previous.tended) : 0;
  const next = interval - ((cycle + offset) % interval);
  const growth = (at: number) => (kind !== "forge" && seasonAt(at, mode) === "spring" ? Math.round(base * 1.25) : base);
  const renewal = growth(cycle + next);
  // Each renewal uses the season on its own date, including on fallow land.
  let stock = previous?.stock ?? capacity;
  for (let n = 0; n < elapsed && stock < capacity; n++) {
    const at = cycle + next - (elapsed - n) * interval;
    stock = Math.min(capacity, stock + growth(at) * (n < extra ? 2 : 1));
  }
  const tended = (previous?.tended ?? 0) - extra;
  return { kind, stock, capacity, next, interval, renewal, tended, cycle };
}
export function workLand(
  sources: Sources,
  field: ReturnType<typeof landStock> & { i: number },
  action: number | "tend",
) {
  const { i, kind, cycle, tended, stock } = field;
  const change = action === "tend" ? { cycle, stock, tended: 3 } : { cycle, stock: stock - action, tended };
  sources[i] = { ...sources[i], [kind]: change };
}

export function validSources(sources: Sources, cycle: number) {
  if (!sources || typeof sources !== "object" || Array.isArray(sources)) return false;
  return Object.entries(sources).every(
    ([key, fields]) =>
      validCell(+key) &&
      String(+key) === key &&
      !!fields &&
      typeof fields === "object" &&
      !Array.isArray(fields) &&
      Object.entries(fields).every(
        ([kind, record]) =>
          (kind === "farm" || kind === "mill" || kind === "forge") &&
          !!record &&
          Number.isSafeInteger(record.stock) &&
          record.stock >= 0 &&
          record.stock <= (kind === "forge" ? 120 : 126) &&
          Number.isSafeInteger(record.tended) &&
          record.tended >= 0 &&
          record.tended <= 3 &&
          Number.isSafeInteger(record.cycle) &&
          record.cycle >= 0 &&
          record.cycle <= cycle,
      ),
  );
}
