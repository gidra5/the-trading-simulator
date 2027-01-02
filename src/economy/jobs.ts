import { batch } from "solid-js";
import { type CareerPath, ProgressionMetric, ProgressionNode } from "../progression/data";
import type { createActor } from "./actor";
import { tradingTarget } from "./account";
import { investmentTarget } from "./finance";
import type { createDistrict } from "./district";
import { Resource } from "./inventory";
import { Need } from "./needs";
import { createHousehold, equipped, newHousehold } from "./household";
import { createStory, newStory } from "./story";

export const jobs = ["papers", "freight", "library"] as const;
export type Job = (typeof jobs)[number];
export const jobSkills: Record<Job, ProgressionNode> = {
  papers: ProgressionNode.Handwork,
  freight: ProgressionNode.Freight,
  library: ProgressionNode.Library,
};
export const shiftStudy = (job: Job, district: ReturnType<typeof createDistrict>) => {
  const trained = district.applies("apprentices");
  const bonus = equipped(district.state().work.household) === "vest" ? 2 : 0;
  if (job !== "library") return bonus + (trained ? 2 : 0);
  const base = district.state().work.deals.Science === "partner" ? 8 : 4;
  return (
    base * (trained ? 2 : 1) +
    bonus +
    (district.applies("correspondence") ? 2 : 0) +
    (district.council.program() === "mainStreet" ? 2 : 0) +
    (district.state().work.story.finished[1] === "local" ? 2 : 0)
  );
};
// A branch sends its one-time invitation after the player has used its central mechanic.
export const invitations = {
  Government: { threshold: 1, check: 40 },
  Entrepreneur: { threshold: 1, check: 180 },
  Handwork: { threshold: 30, check: 25 },
  Trading: { threshold: 4, check: 32 },
  Science: { threshold: 1, check: 75 },
  Management: { threshold: 4, check: 55 },
  Investment: { threshold: 1, check: 30 },
  Engineering: { threshold: 1, check: 150 },
  PersonalDevelopment: { threshold: 16, check: 35 },
} satisfies Record<CareerPath, { threshold: number; check: number }>;
type Decision = "cash" | "partner";
export const newWork = () => ({
  story: newStory(),
  household: newHousehold(),
  deals: {} as Partial<Record<CareerPath, Decision>>,
  duty: null as Job | null,
  shifts: { papers: 0, freight: 0, library: 0 },
  income: 0,
  healthyCycles: 0,
  honors: [] as CareerPath[],
});

export const exchangeFeeRate = (work: ReturnType<typeof newWork>) =>
  work.deals.Trading === "partner" ? 0.00005 : 0.0001;

export function createJobs(
  actor: ReturnType<typeof createActor>,
  district: ReturnType<typeof createDistrict>,
  wage: () => number,
) {
  const { inventory, progression, needs } = actor;
  const progress = () => progression.metrics().Handwork;
  const work = () => district.state().work;
  const story = createStory(actor, district);
  const household = createHousehold(actor, district);
  const premium = () => jobs[(Math.floor(district.state().cycle / 12) + 1) % jobs.length];
  const pay = (job: Job) =>
    Math.round(
      (work().deals.Handwork === "partner" ? 125 : 100) *
        wage() *
        (work().story.finished[0] === "express" ? 1.2 : 1) *
        district.council.wageFactor() *
        (district.residents.negotiated() ? 1.15 : 1) *
        { papers: 1, freight: 1.55, library: 0.85 }[job] *
        (premium() === job ? 1.2 : 1) +
        (household.active() === "coat" ? 35 : 0),
    ) / 100;
  const canWork = (job: Job) =>
    progression.isComplete(jobSkills[job]) &&
    !district.employed() &&
    inventory.circulation.balance("employers") >= pay(job) &&
    (job !== "freight" || needs.needs().Stress >= 5);
  const clock = (job: Job | null) => {
    if (work().duty === job) return;
    if (job && (!progression.isComplete(ProgressionNode.Duty) || !canWork(job))) return;
    district.setWork({ ...work(), duty: job });
  };
  const shift = (job: Job) =>
    batch(() => {
      if (!canWork(job)) return;
      const earned = pay(job);
      const count = work().shifts[job] + 1;
      inventory.transferCash("employers", earned);
      progression.addMetric(ProgressionMetric.Handwork, 1);
      if (job === "freight") progression.addMetric(ProgressionMetric.FreightShifts, 1);
      if (job === "library") progression.addMetric(ProgressionMetric.LibraryShifts, 1);
      district.study(shiftStudy(job, district));
      if (job === "freight")
        needs.consumeNeed(
          Need.Stress,
          (progression.isComplete(ProgressionNode.PersonalDevelopment) ? 0.5 : 1) *
            (1 - district.expertise().effects({ tree: "skill", id: jobSkills[job] }).stamina),
        );
      const item = job === "freight" ? Resource.Commodities : Resource.Food;
      if (job !== "library" && count % 4 === 0) {
        const units = job === "freight" && work().story.finished[1] === "express" ? 2 : 1;
        const amount = Math.max(
          0,
          Math.min(units, district.capacity() - inventory.resources()[item], inventory.circulation.available(item)),
        );
        if (inventory.circulation.move(item, -amount, "wallet")) inventory.addResource(item, amount);
      }
      if (work().story.finished[0] === "local" && progress() % 4 === 0) needs.fulfillNeed(Need.Food, 6);
      household.afterShift();
      district.setWork({ ...work(), income: work().income + earned, shifts: { ...work().shifts, [job]: count } });
    });
  const targets = {
    Government: 3,
    Entrepreneur: 3,
    Handwork: 200,
    Trading: tradingTarget,
    PersonalDevelopment: 96,
    Science: 5,
    Engineering: 12,
    Investment: investmentTarget,
    Management: 24,
  };
  const earned = {
    Government: () => district.state().council.wins,
    Entrepreneur: () => district.state().stage,
    Handwork: progress,
    Trading: actor.account.profitablePositions,
    PersonalDevelopment: () => work().healthyCycles,
    Science: () =>
      district.academy().books.length + district.academy().papers.length + district.academy().manuals.length,
    Engineering: () => Object.values(district.state().auction.sold).reduce((a, b) => a + b, 0),
    Investment: () => Math.max(0, Math.floor(district.state().finance.income)),
    Management: district.crew.completed,
  };
  const invited = (path: CareerPath) =>
    progression.isComplete(path) &&
    !work().deals[path] &&
    (path === ProgressionNode.Trading ? progression.metrics().Trades : earned[path]()) >= invitations[path].threshold;
  const reply = (path: CareerPath, choice: Decision) =>
    batch(() => {
      if (!progression.isComplete(ProgressionNode.Negotiation) || !invited(path)) return;
      const bonus = choice === "cash" ? invitations[path].check : 0;
      if (bonus > inventory.circulation.balance("employers")) return;
      district.setWork({ ...work(), income: work().income + bonus, deals: { ...work().deals, [path]: choice } });
      if (bonus) inventory.transferCash("employers", bonus);
      progression.addMetric(ProgressionMetric.Letters, 1);
    });
  const award = (path: CareerPath) => {
    if (
      !progression.isComplete(ProgressionNode.Honors) ||
      !progression.isComplete(path) ||
      work().honors.includes(path) ||
      earned[path]() < targets[path]
    )
      return;
    district.setWork({ ...work(), honors: [...work().honors, path] });
  };
  const tick = () => {
    const { code, due, grant } = district.state().council;
    const charter = work().story.finished[2];
    if (charter && district.state().cycle % 8 === 0) {
      if (charter === "express") inventory.transferCash("employers", 8);
      else {
        needs.fulfillNeed(Need.Stress, 6);
        needs.fulfillNeed(Need.Health, 2);
      }
    }
    if (due && inventory.transferCash("employers", 2)) {
      district.setWork({ ...work(), income: work().income + 2 });
    }
    // The last meal is paid when the final funded cycle closes.
    if (grant?.recipient === "labor" && grant.until >= district.state().cycle) needs.fulfillNeed(Need.Food, 1);
    if (code.services && district.council.clinicsFunded()) {
      needs.fulfillNeed(Need.Health, code.services * 0.5);
      needs.fulfillNeed(Need.Stress, code.services);
    }
    if (work().deals.PersonalDevelopment === "partner" && needs.needs().Food < 65 && inventory.resources().Food >= 1) {
      inventory.removeResource(Resource.Food, 1);
      needs.fulfillNeed(Need.Food, 40);
      needs.fulfillNeed(Need.Stress, 6);
      needs.fulfillNeed(Need.Health, 3);
    }
    if (
      progression.isComplete(ProgressionNode.PersonalDevelopment) &&
      Object.values(needs.needs()).every((n) => n >= 80)
    ) {
      district.setWork({ ...work(), healthyCycles: work().healthyCycles + 1 });
    }
    const job = work().duty;
    if (!job) return;
    if (!canWork(job)) clock(null);
    else shift(job);
  };
  return {
    story,
    household,
    pay,
    clock,
    shift,
    tick,
    canWork,
    progress,
    premium,
    targets,
    earned,
    award,
    invited,
    reply,
  };
}
