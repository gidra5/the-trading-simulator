import { careerPaths, type CareerPath } from "../progression/data";
import type { DistrictSnapshot } from "./district";
import { boroughs, levelOf } from "./metropolis";
import { techs, type Technology } from "./knowledge";
import { endings, nightLineEnding } from "./story";

export const modes = ["classic", "rush", "builder"] as const;
export type Mode = (typeof modes)[number];
export const railRush = { cycles: 96, target: 20, prize: 2500 };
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
    landmarks: boroughs.filter((b) => levelOf(s, b) === 3).length,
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
    c.finish <= railRush.cycles &&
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
