import { careerPaths, type CareerPath } from "../progression/data";
import type { DistrictSnapshot } from "./district";
import { completedLandmarks } from "./metropolis";
import { techs, type Technology } from "./knowledge";
import { endings, nightLineEnding } from "./story";

export const modes = ["classic", "rush", "winter", "freeport", "commons", "builder"] as const;
export type Mode = (typeof modes)[number];
export const challenges = {
  classic: null,
  rush: { cycles: 96, target: 20, prize: 2500 },
  winter: { cycles: 72, target: 2, prize: 2000, snow: 36 },
  freeport: { cycles: 60, target: 1500, prize: 1500 },
  commons: { cycles: 120, target: 2, prosperity: 70, prize: 1800 },
  builder: null,
} as const;
type Founder = {
  name: string;
  generation: number;
  seed: number;
  revenue: number;
  deliveries: number;
  landmarks: number;
  medals: number;
  honors: CareerPath[];
  wages: number;
  ending: ReturnType<typeof nightLineEnding>;
};

export const crests = ["patron", "scholar", "champion", "magnate"] as const;
export function dynastyCrests(ancestors: readonly Founder[]) {
  const totals = { patron: 0, scholar: 0, champion: 0, magnate: 0 };
  for (const founder of ancestors) {
    totals.patron += founder.landmarks;
    totals.scholar += founder.honors.length;
    totals.champion += founder.medals;
    totals.magnate += founder.deliveries;
  }
  const targets = { patron: 2, scholar: 2, champion: 1, magnate: 40 };
  return crests.filter((id) => totals[id] >= targets[id]);
}

export const studyGain = (d: DistrictSnapshot, amount: number) =>
  amount *
  (1 + 0.5 * d.metro.wonders.observatory) *
  (dynastyCrests(d.campaign.ancestors).includes("scholar") ? 1.25 : 1);

export const newCampaign = () => ({
  started: false,
  mode: "classic" as Mode,
  name: "",
  generation: 1,
  inherited: null as Technology | null,
  ancestors: [] as Founder[],
  finish: 0,
});

export function foundingRecord(s: DistrictSnapshot, seed: number): Founder {
  return {
    name: s.campaign.name,
    generation: s.campaign.generation,
    seed,
    revenue: Math.floor(s.earned),
    deliveries: s.deliveries,
    landmarks: completedLandmarks(s),
    medals: s.league.round,
    honors: s.work.honors,
    ending: nightLineEnding(s.work.story),
    wages: Math.round(s.work.income * 100) / 100,
  };
}

export function validCampaign(c: ReturnType<typeof newCampaign>) {
  return (
    modes.includes(c.mode) &&
    Number.isInteger(c.generation) &&
    c.generation > 0 &&
    c.name.length <= 24 &&
    Number.isInteger(c.finish) &&
    c.finish >= 0 &&
    c.finish <= (challenges[c.mode]?.cycles ?? 0) &&
    (c.inherited === null || techs.includes(c.inherited)) &&
    c.ancestors.length <= 20 &&
    c.ancestors.every(
      (a) =>
        typeof a.name === "string" &&
        a.name.length <= 24 &&
        Array.isArray(a.honors) &&
        a.honors.every((id) => careerPaths.includes(id)) &&
        (a.ending == null || endings.includes(a.ending)) &&
        Number.isFinite(a.wages) &&
        a.wages >= 0 &&
        [a.generation, a.seed, a.revenue, a.deliveries, a.landmarks, a.medals].every(
          (n) => Number.isSafeInteger(n) && n >= 0,
        ),
    )
  );
}
