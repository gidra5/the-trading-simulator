import { createSignal, type Signal } from "solid-js";
import { challenges, type Mode } from "../../economy/campaign";

// Keep each race independent so a win in another tab cannot erase an unrelated record.
const records = new Map<string, Signal<number>>();
const key = (mode: Mode, seed: number) => `capital-city:best:${mode === "rush" ? `rush-${seed}` : mode}`;

function readRecord(id: string, deadline: number) {
  try {
    const value = Number(localStorage.getItem(id));
    return Number.isInteger(value) && value > 0 && value <= deadline ? value : 0;
  } catch {
    return 0;
  }
}

function record(mode: Mode, seed: number) {
  const id = key(mode, seed);
  if (!records.has(id)) records.set(id, createSignal(readRecord(id, challenges[mode]?.cycles ?? 0)));
  return records.get(id)!;
}

export function bestFinish(mode: Mode, seed: number) {
  return record(mode, seed)[0]();
}

export function recordFinish(mode: Mode, seed: number, cycle: number) {
  const deadline = challenges[mode]?.cycles ?? 0;
  if (cycle <= 0 || cycle > deadline) return;
  const id = key(mode, seed);
  const [best, setBest] = record(mode, seed);
  const stored = readRecord(id, deadline);
  const fastest = Math.min(best() || cycle, stored || cycle, cycle);
  setBest(fastest);
  if (stored === fastest) return;
  try {
    localStorage.setItem(id, String(fastest));
  } catch {
    // The session record still works when browser storage is unavailable.
  }
}
