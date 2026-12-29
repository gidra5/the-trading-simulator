import { batch } from "solid-js";
import { ProgressionNode, careerPaths, type CareerPath } from "../progression/data";
import type { createActor } from "./actor";
import type { createDistrict, DistrictSnapshot, Good } from "./district";
import { Resource } from "./inventory";
import { Need } from "./needs";

export const chapters = ["platform", "carriage", "charter"] as const;
const localJobs = ["papers", "library", "freight"] as const;
const moods = ["relief", "steady", "boom"] as const;
type Mood = (typeof moods)[number];
type Route = "local" | "express";
type Task = CareerPath | (typeof localJobs)[number];
type Briefing = { cycle: number; cash: number; shifts: number; deliveries: number; losses: number; mood: Mood };
type Assignment = {
  task: Task;
  mood: Mood;
  baseline: number;
  due: number;
  secured: boolean;
};

export const newStory = () => ({
  briefing: null as Briefing | null,
  active: null as Assignment | null,
  finished: [] as Route[],
  misses: 0,
  late: false,
  aided: false,
  next: 0,
});
type Story = ReturnType<typeof newStory>;

export const endings = ["commons", "market", "limited", "terminal"] as const;
export function nightLineEnding(s: Story) {
  return s.finished.length === chapters.length
    ? endings[s.finished.filter((route) => route === "express").length]
    : null;
}

// Once a charter is signed, the selected service creates recurring demand
// for groceries or equipment. Both sides of the wholesale market move together.
export function nightLineDemand(s: Story, good: Good) {
  return (s.finished[2] === "local" && good === Resource.Food) ||
    (s.finished[2] === "express" && good === Resource.Tools)
    ? 1.15
    : 1;
}

const count = (v: number) => Number.isSafeInteger(v) && v >= 0;
const express = (task: Task): task is CareerPath => careerPaths.some((path) => path === task);
export function validStory(s: Story, cycle: number) {
  const { active, briefing, finished } = s;
  return (
    finished.length <= 3 &&
    finished.every((r) => r === "local" || r === "express") &&
    count(s.next) &&
    s.next <= cycle + 6 &&
    count(s.misses) &&
    (briefing === null ||
      (moods.includes(briefing.mood) &&
        briefing.cycle <= cycle &&
        [briefing.cycle, briefing.cash, briefing.losses, briefing.shifts, briefing.deliveries].every(count))) &&
    (active === null ||
      (briefing !== null &&
        finished.length < 3 &&
        s.next <= cycle &&
        moods.includes(active.mood) &&
        typeof active.secured === "boolean" &&
        Number.isSafeInteger(active.baseline) &&
        (express(active.task)
          ? count(active.due) && active.due > 0 && active.due <= cycle + 60
          : active.task === localJobs[finished.length] && active.due === 0)))
  );
}

// Targets are changes from the signed contract. Existing accomplishments
// still count toward honors but cannot cash out a freshly accepted project.
const targets: Record<Task, readonly [number, number, number]> = {
  papers: [6, 0, 0],
  library: [0, 8, 0],
  freight: [0, 0, 12],
  Entrepreneur: [2, 3, 5],
  Trading: [1, 2, 3],
  Handwork: [10, 16, 24],
  Engineering: [1, 2, 3],
  Management: [2, 4, 6],
  Investment: [200, 500, 1000],
  Science: [7, 12, 18],
  PersonalDevelopment: [8, 12, 18],
  Government: [1, 2, 3],
};

export function createStory(actor: ReturnType<typeof createActor>, district: ReturnType<typeof createDistrict>) {
  const { inventory, progression, needs } = actor;
  const read = district.state;
  const story = () => read().work.story;
  const write = (change: Partial<Story>) => district.setWork({ ...read().work, story: { ...story(), ...change } });
  const parts = () => story().finished.length;
  const chapter = () => chapters[parts()];
  const paths = () => careerPaths.filter(progression.isComplete);
  const local = () => localJobs[parts()];
  const canOpen = () =>
    progression.isComplete(ProgressionNode.Story) &&
    read().campaign.started &&
    read().campaign.mode === "classic" &&
    !district.settling() &&
    paths().length > 0;
  const scores = {
    Entrepreneur: () => read().deliveries,
    Trading: actor.account.profitablePositions,
    Handwork: () => progression.metrics().Handwork,
    Engineering: () => Object.values(read().auction.sold).reduce((a, b) => a + b, 0),
    Management: district.crew.completed,
    Investment: () => Math.round(read().finance.income * 100),
    Science: () => read().work.shifts.library,
    PersonalDevelopment: () => read().work.healthyCycles,
    Government: () => read().council.bills,
    papers: () => read().work.shifts.papers,
    library: () => read().work.shifts.library,
    freight: () => read().work.shifts.freight,
  } satisfies Record<Task, () => number>;
  const pressure = (s: DistrictSnapshot) =>
    s.expired + s.company.failed + s.company.strikes + s.league.misses + s.council.defeats;
  const observe = (): Briefing => {
    const s = read();
    const before = story().briefing;
    const cash = Math.floor(inventory.resources().Money);
    const shifts = scores.Handwork();
    const losses = pressure(s);
    const strained =
      Math.min(...Object.values(needs.needs())) < 40 ||
      (cash < 2 && inventory.resources().Food < 1) ||
      (before && (losses > before.losses || (before.cash >= 20 && cash < before.cash * 0.6)));
    const thriving =
      s.work.honors.length ||
      (before && (s.deliveries - before.deliveries >= 3 || cash - before.cash >= 40 || shifts - before.shifts >= 20));
    return {
      cycle: s.cycle,
      shifts,
      cash,
      deliveries: s.deliveries,
      losses,
      mood: strained ? "relief" : thriving ? "boom" : "steady",
    };
  };
  const visible = () => !!story().briefing;
  const mood = () => story().active?.mood ?? (story().late ? "relief" : (story().briefing?.mood ?? "steady"));
  const terms = (task: Task) => {
    const timed = express(task);
    const factor = { relief: 0.65, steady: 1, boom: 1.5 }[mood()];
    const target = Math.ceil(targets[task][parts()] * factor);
    const cycles = timed ? (mood() === "relief" ? 60 : 40) : 0;
    const prize = (timed ? 15 : 6) * (parts() + 1) * (mood() === "boom" ? 2 : 1);
    const route: Route = timed ? "express" : "local";
    return { target, cycles, prize, route };
  };
  const value = (a: Assignment) => {
    const { target } = terms(a.task);
    return a.secured ? target : Math.max(0, Math.min(target, scores[a.task]() - a.baseline));
  };
  const fulfilled = (a: Assignment) => a.secured || value(a) === terms(a.task).target;
  const available = () => visible() && parts() < chapters.length && read().cycle >= story().next;
  const accept = (task: Task) => {
    if (!available() || story().active || (task !== local() && !(express(task) && progression.isComplete(task))))
      return;
    const { cycles } = terms(task);
    write({
      active: { task, mood: mood(), baseline: scores[task](), due: cycles ? read().cycle + cycles : 0, secured: false },
    });
  };
  const canAid = () =>
    available() && !story().aided && mood() === "relief" && inventory.circulation.balance("bank") >= 5;
  const aid = () =>
    batch(() => {
      if (!canAid() || !inventory.addResource(Resource.Money, 5)) return;
      write({ aided: true });
      needs.fulfillNeed(Need.Food, 25);
      needs.fulfillNeed(Need.Stress, 15);
    });
  const canSignOff = () => {
    const a = story().active;
    return !!a && fulfilled(a) && inventory.circulation.balance("bank") >= terms(a.task).prize;
  };
  const signOff = () =>
    batch(() => {
      const a = story().active;
      if (!a || !canSignOff()) return;
      const { prize, route } = terms(a.task);
      if (!inventory.addResource(Resource.Money, prize)) return;
      write({
        active: null,
        finished: [...story().finished, route],
        late: false,
        aided: false,
        next: read().cycle + 6,
      });
    });
  const tick = () => {
    if (!canOpen() || parts() === chapters.length) return;
    const { active, briefing, next } = story();
    const now = read().cycle;
    if (active) {
      if (active.secured) return;
      if (fulfilled(active)) write({ active: { ...active, secured: true } });
      else if (active.due && now >= active.due)
        write({ active: null, late: true, misses: story().misses + 1, briefing: observe() });
      return;
    }
    if (!briefing || now === next || now >= briefing.cycle + 12) write({ briefing: observe() });
  };
  return {
    story,
    visible,
    available,
    chapter,
    local,
    paths,
    mood,
    terms,
    value,
    fulfilled,
    canAid,
    aid,
    accept,
    canSignOff,
    signOff,
    tick,
  };
}
