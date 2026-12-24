import { growingSeason, type Terrain } from "./terrain";
import { validCell } from "./world";

export type Crop = "farm" | "mill" | "forge";
type Stand = { stock: number; cycle: number; tended: number };
export type Sources = Record<number, Partial<Record<Crop, Stand>>>;

// Growth accrues in staggered harvests. Project forward only for parcels
// being inspected or worked, including parcels left fallow or demolished.
export function landStock(sources: Sources, seed: number, i: number, land: Terrain, kind: Crop, cycle: number) {
  const { interval, renewal, offset, capacity } = growingSeason(seed, i, land, kind);
  const previous = sources[i]?.[kind];
  const season = (at: number) => Math.floor((at + offset) / interval);
  const elapsed = previous ? season(cycle) - season(previous.cycle) : 0;
  const extra = previous ? Math.min(elapsed, previous.tended) : 0;
  const stock = previous ? Math.min(capacity, previous.stock + (elapsed + extra) * renewal) : capacity;
  const next = interval - ((cycle + offset) % interval);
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
