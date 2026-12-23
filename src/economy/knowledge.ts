import type { Borough } from "./metropolis";
import type { CareerPath } from "../progression/data";
import { createRng } from "../rng";
export const techs = [
  "coldStorage",
  "apprentices",
  "machining",
  "library",
  "switchyard",
  "assembly",
  "sanitation",
  "dividends",
  "trucking",
  "automation",
  "chemistry",
  "electrics",
  "textiles",
  "metallurgy",
  "glassworks",
  "precision",
  "printing",
  "powerGrid",
  "agronomy",
  "dietary",
  "antibiotics",
  "forestry",
  "containers",
  "zoning",
  "correspondence",
  "syndication",
  "robotics",
] as const;
export type Technology = (typeof techs)[number];
export const research: Record<Technology, { points: number; prior: Technology | null }> = {
  coldStorage: { points: 28, prior: null },
  apprentices: { points: 36, prior: null },
  machining: { points: 48, prior: null },
  library: { points: 80, prior: "apprentices" },
  switchyard: { points: 140, prior: "machining" },
  assembly: { points: 240, prior: "switchyard" },
  sanitation: { points: 110, prior: "coldStorage" },
  dividends: { points: 180, prior: "library" },
  trucking: { points: 100, prior: "machining" },
  automation: { points: 320, prior: "assembly" },
  chemistry: { points: 120, prior: "coldStorage" },
  electrics: { points: 160, prior: "machining" },
  textiles: { points: 72, prior: "apprentices" },
  metallurgy: { points: 132, prior: "machining" },
  glassworks: { points: 165, prior: "chemistry" },
  precision: { points: 255, prior: "metallurgy" },
  printing: { points: 150, prior: "library" },
  powerGrid: { points: 285, prior: "electrics" },
  agronomy: { points: 84, prior: "coldStorage" },
  dietary: { points: 216, prior: "agronomy" },
  antibiotics: { points: 228, prior: "chemistry" },
  forestry: { points: 105, prior: "apprentices" },
  containers: { points: 192, prior: "trucking" },
  zoning: { points: 167, prior: "sanitation" },
  correspondence: { points: 210, prior: "library" },
  syndication: { points: 300, prior: "printing" },
  robotics: { points: 480, prior: "automation" },
};
// Trading a local field manual bypasses the normal course prerequisites,
// just like inheriting a handbook from a parent.
export const fieldGuides = {
  riverside: { offer: "agronomy", take: "antibiotics" },
  foundry: { offer: "forestry", take: "precision" },
  uptown: { offer: "sanitation", take: "correspondence" },
  heights: { offer: "assembly", take: "powerGrid" },
} as const satisfies Record<Borough, { offer: Technology; take: Technology }>;
export const tracks = ["specialist", "mentor"] as const;
export type Mastery = (typeof tracks)[number];
export const masteryCost = 60;

// A focus is an ordered, self-contained program. It can start at any branch
// and skips subjects already learned from a family book or a previous plan.
export function program(tech: Technology, known: Technology[]) {
  const subjects: Technology[] = [];
  let next: Technology | null = tech;
  while (next && !known.includes(next)) {
    subjects.unshift(next);
    next = research[next].prior;
  }
  return subjects;
}
export const opportunities = [
  "patent",
  "union",
  "press",
  "survey",
  "harvest",
  "nightSchool",
  "freight",
  "endowment",
] as const;
export type Perk = (typeof opportunities)[number];
export const thresholds = [250, 2000, 12500, 60000];
export const newAcademy = () => ({
  points: 0,
  mastery: {} as Partial<Record<CareerPath, Mastery>>,
  plan: [] as Technology[],
  tech: [] as Technology[],
  books: [] as Technology[],
  perks: [] as Perk[],
  tutorUntil: 0,
});
export const drawPerks = (seed: number, chosen: Perk[]) => {
  const available = opportunities.filter((p) => !chosen.includes(p));
  const random = createRng(seed + 397 * chosen.length);
  const draw = () => available.splice(Math.floor(random.sample() * available.length), 1)[0];
  return [draw(), draw(), draw()];
};
