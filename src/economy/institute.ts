import { batch, createComputed, createMemo } from "solid-js";
import { ProgressionNode as N } from "../progression/data";
import { sameItems } from "../utils";
import type { DistrictSnapshot } from "./district";
import { studyGain } from "./campaign";
import { expertise as evaluate } from "./expertise";
import {
  addSubject,
  bookCost,
  foundations,
  hasSubject,
  program,
  referencePrice,
  research,
  skillStudies,
  theory,
  validSubject,
  type Subject,
  type Technology,
  type Theory,
} from "./knowledge";

type School = DistrictSnapshot["academy"];
export function createInstitute(
  state: () => DistrictSnapshot,
  update: (patch: Partial<School>) => void,
  trained: (node: N) => boolean,
  pay: (amount: number) => boolean,
  solo: () => boolean,
) {
  const academy = createMemo(() => state().academy);
  const completed = createMemo(() => new Set(Object.values(N).filter(trained)));
  const technologies = createMemo(() => academy().tech);
  const theories = createMemo(() => academy().theories);
  const expertise = createMemo(() => evaluate(completed(), technologies(), theories()));
  const learned = (id: Technology) => technologies().includes(id);
  const knows = (s: Subject) =>
    s.tree === "skill" ? trained(s.id) : s.tree === "engineering" ? learned(s.id) : theories().includes(s.id);
  const access = (s: Subject) => knows(s) || hasSubject(academy().references, s);
  const canUse = (id: N) => access({ tree: "skill", id });
  const applies = (id: Technology) => access({ tree: "engineering", id });
  const instituteOpen = () =>
    trained(N.Reading) || trained(N.Smithing) || trained(N.Neighbors) || canUse(N.Engineering) || canUse(N.Science);

  // A reference supplies an outside input. Mastering a subject still takes
  // its own line of fundamentals, even when a borrowed recipe is usable.
  const requirements = (s: Subject) => {
    const missing: Subject[] = [];
    const need = (input: Subject) => {
      if (!access(input)) missing.push(input);
    };
    if (s.tree === "skill") {
      const input = skillStudies[s.id];
      if (input) need(input);
    } else if (s.tree === "engineering") {
      need({ tree: "skill", id: N.Engineering });
      const { prior } = research[s.id];
      if (prior && !learned(prior)) missing.push({ tree: "engineering", id: prior });
      const id = foundations[s.id];
      if (id) need({ tree: "science", id });
    } else {
      need({ tree: "skill", id: N.Science });
      const { prior, tech } = theory[s.id];
      if (prior && !theories().includes(prior)) missing.push({ tree: "science", id: prior });
      if (tech) need({ tree: "engineering", id: tech });
    }
    return missing;
  };
  const learningFactor = (s: Subject) =>
    (1 - expertise().effects(s).learning) *
    (hasSubject(academy().references, s) ? 0.75 : 1) *
    (hasSubject(academy().lessons, s) ? 0.6 : 1);
  const cost = (s: Subject) => {
    const informed = s.tree === "engineering" && theories().some((id) => id === foundations[s.id]);
    return Math.ceil(referencePrice(s) * learningFactor(s) * (informed ? 0.9 : 1));
  };
  const gain = (amount: number) => Math.round(8 * studyGain(state(), amount)) / 8;
  const study = (amount: number) => {
    if (amount > 0) update({ points: academy().points + gain(amount) });
  };
  const practice = (amount: number) => update({ engineering: academy().engineering + amount });
  const learn = (id: Technology) => {
    const subject = { tree: "engineering", id } as const;
    const points = cost(subject);
    if (learned(id) || requirements(subject).length || academy().engineering < points) return;
    update({
      engineering: academy().engineering - points,
      tech: [...technologies(), id],
      plan: academy().plan.filter((k) => k !== id),
    });
  };
  const analyze = (id: Theory) => {
    const subject = { tree: "science", id } as const;
    const points = cost(subject);
    if (knows(subject) || requirements(subject).length || academy().points < points) return;
    update({ points: academy().points - points, theories: [...theories(), id] });
  };
  const planResearch = (goal: Technology | null) => {
    if (!canUse(N.Engineering)) return;
    const next = goal ? program(goal, technologies()) : [];
    if (!sameItems(next, academy().plan)) update({ plan: next });
  };
  // The head can become affordable or eligible after practice, a lesson,
  // a newly published paper or a change in specialization.
  createComputed(() => {
    const first = academy().plan[0];
    if (first && trained(N.ResearchPlan)) learn(first);
  });

  const deskYield = (s: Subject) => {
    const speed = 1 + expertise().effects(s).speed;
    return s.tree === "science" ? gain(10 * speed) : Math.round(8 * 12 * speed) / 8;
  };
  const desk = (s: Subject) =>
    batch(() => {
      const science = s.tree === "science";
      if (!canUse(science ? N.Science : N.Engineering) || state().cycle < academy().deskUntil || !pay(science ? 4 : 6))
        return;
      update({ deskUntil: state().cycle + 1 });
      if (science) update({ points: academy().points + deskYield(s) });
      else practice(deskYield(s));
    });
  const buyReference = (s: Subject) =>
    batch(() => {
      if (!solo() || !instituteOpen() || !validSubject(s) || access(s) || !pay(referencePrice(s))) return;
      update({ references: addSubject(academy().references, s) });
    });
  const write = (s: Subject) => {
    if (!validSubject(s) || !knows(s) || academy().points < bookCost) return;
    const points = academy().points - bookCost;
    if (s.tree === "skill") {
      if (!academy().manuals.includes(s.id)) update({ points, manuals: [...academy().manuals, s.id] });
    } else if (s.tree === "science") {
      if (!academy().papers.includes(s.id)) update({ points, papers: [...academy().papers, s.id] });
    } else if (applies("library") && !academy().books.includes(s.id)) {
      update({ points, books: [...academy().books, s.id] });
    }
  };
  return {
    academy,
    expertise,
    knows,
    learned,
    access,
    canUse,
    applies,
    instituteOpen,
    requirements,
    learningFactor,
    learningCost: cost,
    practice,
    study,
    learn,
    analyze,
    planResearch,
    deskYield,
    solo,
    buyReference,
    write,
    publish: (id: Technology) => write({ tree: "engineering", id }),
    calculate: (id: Technology) => desk({ tree: "engineering", id }),
    derive: (id: Theory) => desk({ tree: "science", id }),
  };
}
