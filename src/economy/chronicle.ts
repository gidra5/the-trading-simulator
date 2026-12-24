import { averageProsperity, type CirculationSnapshot } from "./circulation";
import type { DistrictSnapshot } from "./district";
import { civicKinds } from "./events";
import { boroughs, wonders, type Wonder, type Borough } from "./metropolis";

type Stamp = { generation: number; cycle: number };
type Sample = Stamp & { revenue: number; population: number; prosperity: number; index: number; printed: number };
type Milestone =
  | { kind: "landmark"; area: Borough; stage: number }
  | { kind: "wonder"; wonder: Wonder; stage: number }
  | { kind: "gold"; round: number }
  | { kind: "election"; votes: number }
  | { kind: "event"; event: (typeof civicKinds)[number]; choice: "a" | "b" }
  | { kind: "generation"; name: string };
export const newChronicle = () => ({ samples: [] as Sample[], milestones: [] as (Stamp & Milestone)[] });
const stamp = (d: DistrictSnapshot) => ({ cycle: d.cycle, generation: d.campaign.generation });
export function headline(d: DistrictSnapshot, entry: Milestone) {
  return { ...d.chronicle, milestones: [{ ...stamp(d), ...entry }, ...d.chronicle.milestones.slice(0, 23)] };
}
export function sampleCity(d: DistrictSnapshot, c: CirculationSnapshot, index: number) {
  const sample = {
    ...stamp(d),
    revenue: d.earned,
    index,
    printed: c.printed,
    population: Object.values(d.metro.population).reduce((total, n) => total + n, 0),
    prosperity: averageProsperity(c),
  };
  return { ...d.chronicle, samples: [...d.chronicle.samples.slice(-47), sample] };
}

const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
export function validChronicle(d: DistrictSnapshot) {
  const { samples, milestones } = d.chronicle;
  const valid = (s: Stamp) =>
    s &&
    count(s.generation) &&
    s.generation > 0 &&
    s.generation <= d.campaign.generation &&
    count(s.cycle) &&
    (s.generation < d.campaign.generation || s.cycle <= d.cycle);
  const ordered = (a: Stamp, b: Stamp) =>
    a.generation < b.generation || (a.generation === b.generation && a.cycle <= b.cycle);
  return (
    Object.keys(d.chronicle).length === 2 &&
    samples.length <= 48 &&
    samples.every(
      (s, i) =>
        valid(s) &&
        Object.keys(s).length === 7 &&
        s.cycle > 0 &&
        s.cycle % 4 === 0 &&
        (!i || ordered({ ...samples[i - 1], cycle: samples[i - 1].cycle + 4 }, s)) &&
        count(s.population) &&
        count(s.printed) &&
        Number.isFinite(s.revenue) &&
        s.revenue >= 0 &&
        Number.isFinite(s.index) &&
        s.index > 0 &&
        Number.isFinite(s.prosperity) &&
        s.prosperity >= 0 &&
        s.prosperity <= 100,
    ) &&
    milestones.length <= 24 &&
    milestones.every((m, i) => {
      if (!valid(m) || (i && !ordered(m, milestones[i - 1]))) return false;
      const keys = Object.keys(m).length;
      switch (m.kind) {
        case "landmark":
          return keys === 5 && boroughs.includes(m.area) && [1, 2, 3].includes(m.stage);
        case "wonder":
          return keys === 5 && wonders.includes(m.wonder) && [1, 2].includes(m.stage);
        case "gold":
          return keys === 4 && count(m.round) && m.round > 0;
        case "election":
          return keys === 4 && count(m.votes) && m.votes <= 100;
        case "event":
          return keys === 5 && civicKinds.includes(m.event) && (m.choice === "a" || m.choice === "b");
        case "generation":
          return keys === 4 && typeof m.name === "string" && m.name.length <= 24 && !!m.name.trim();
        default:
          return false;
      }
    })
  );
}
