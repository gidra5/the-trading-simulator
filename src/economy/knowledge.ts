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
};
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
