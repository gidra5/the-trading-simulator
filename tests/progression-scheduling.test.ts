import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import {
  practiceGoal,
  practiceCredit,
  progressionGraph as graph,
  ProgressionMetric as M,
  ProgressionNode as N,
} from "../src/progression/data";
import { createProgression } from "../src/progression/interface";
import { createGame } from "../src/routes/game/createGame";
import { validSave } from "../src/routes/game/saveFormat";
import { Resource } from "../src/economy/inventory";
import { applyCommand } from "../src/partners/commands";

const fresh = () => createRoot(() => createProgression(graph));
const game = () => createRoot(() => createGame());
test.each([N.Handwork, N.Crafting])("%s is an exclusive first choice, not a permanent lock", (root) => {
  const {
    actor: { progression: p, inventory },
    economy,
    district,
  } = game();
  district.found("classic", "Jo");
  const shift = () => economy.office.shift("papers");
  const craft = () => economy.makeResource(Resource.Food);
  const other = root === N.Handwork ? N.Crafting : N.Handwork;
  shift();
  craft();
  expect(p.metrics().Actions).toBe(0);
  expect(inventory.resources().Food).toBe(0);
  expect(district.waiting()).toBe(true);
  p.scheduler.toggle(N.Futures);
  expect(p.scheduler.nodes()).toEqual([]);
  expect(p.frontier()).toEqual([N.Handwork, N.Crafting]);
  p.advanceFrontier(root);
  expect(district.waiting()).toBe(false);
  p.advanceFrontier(other);
  expect([...p.completed()]).toEqual([root]);
  Array.from({ length: 6 }, () => {
    shift();
    craft();
  });
  expect(p.metrics().Actions).toBe(6);
  expect(p.metrics().Crafts).toBe(root === N.Handwork ? 0 : 6);
  expect(p.metrics().Handwork).toBe(root === N.Handwork ? 6 : 0);
  expect(inventory.resources().Food).toBeGreaterThanOrEqual(1);
  p.scheduler.toggle(other);
  const metric = root === N.Handwork ? M.Handwork : M.Crafts;
  p.addMetric(metric, practiceGoal / practiceCredit[metric] - 7);
  expect(p.isComplete(other)).toBe(false);
  p.addMetric(metric, 1);
  expect(p.isComplete(other)).toBe(true);
  expect(p.points()).toBe(0);
  expect(p.origin()).toBe(root);
});
test("banked points and partial credit survive spending and passive exposure never trains", () => {
  const p = fresh();
  p.advanceFrontier(N.Crafting);
  p.addMetric(M.LeveragedTime, 3600000);
  expect(p.metrics().Actions).toBe(0);
  expect(p.practice()).toBe(0);
  expect(p.points()).toBe(0);
  p.addMetric(M.Crafts, (2 * practiceGoal) / practiceCredit.Crafts + 1);
  expect(p.points()).toBe(2);
  expect(p.practice()).toBe(practiceCredit.Crafts);
  p.advanceFrontier(N.Handwork);
  p.advanceFrontier(N.Forestry);
  expect(p.points()).toBe(0);
  expect(p.practice()).toBe(practiceCredit.Crafts);
});
test("every goal expands to a topologically sorted plan, all branches are attainable", () => {
  for (const root of [N.Handwork, N.Crafting]) {
    const p = fresh();
    p.advanceFrontier(root);
    for (const n of Object.values(N)) p.scheduler.toggle(n);
    for (const n of Object.values(N)) p.scheduler.scheduleLast(n);
    const plan = p.scheduler.nodes();
    expect(new Set(plan).size).toBe(Object.keys(graph).length - 1);
    const seen = new Set([root]);
    for (const node of plan) {
      for (const required of graph[node].requirements) expect(seen.has(required), node).toBe(true);
      seen.add(node);
    }
    for (const m of Object.values(M)) p.addMetric(m, 50000);
    for (const n of plan) {
      expect(p.isComplete(n), n).toBe(true);
    }
    expect(p.scheduler.nodes()).toEqual([]);
    expect(p.frontier()).toEqual([]);
    expect(p.points()).toBe(0);
    expect(p.practice()).toBe(0);
  }
});
test("a shared prerequisite appears once and removal also removes dependent skills", () => {
  const p = fresh();
  p.advanceFrontier(N.Handwork);
  const q = p.scheduler;
  q.toggle(N.Futures);
  q.toggle(N.Duty);
  expect(q.nodes().filter((n) => n === N.Wholesale)).toHaveLength(1);
  expect(q.additions(N.TradingAdvanced)).toBe(0);
  const path = q.path(N.Futures);
  expect(path).toEqual(q.nodes().slice(0, -1));
  expect(path.filter((node) => node === N.Wholesale)).toHaveLength(1);
  q.scheduleFirst(N.Duty);
  expect(q.getNodeOrder(N.Duty)).toBe(1);
  q.scheduleLast(N.Duty);
  expect(q.nodes().at(-1)).toBe(N.Duty);
  q.move(N.Duty, -1);
  expect(q.nodes().at(-2)).toBe(N.Duty);
  q.reorder(q.nodes().indexOf(N.Futures), 0);
  expect(q.nodes().indexOf(N.Futures)).toBeGreaterThan(q.nodes().indexOf(N.Options));
  q.toggle(N.Wholesale);
  expect(q.nodes()).toEqual([N.Duty]);
  q.toggle(N.Handwork);
  expect(q.nodes()).toEqual([N.Duty]);
});
test("a missing milestone holds the queue until it is met or reordered", () => {
  const p = fresh();
  p.advanceFrontier(N.Crafting);
  p.scheduler.toggle(N.BatchCraft);
  p.scheduler.toggle(N.Forestry);
  p.addMetric(M.Crafts, 4);
  p.addMetric(M.Sales, (practiceGoal - p.practice()) / practiceCredit.Sales);
  expect(p.points()).toBe(1);
  expect(p.isComplete(N.Forestry)).toBe(false);
  p.scheduler.move(N.Forestry, -1);
  expect(p.isComplete(N.Forestry)).toBe(true);
  expect(p.points()).toBe(0);
  p.addMetric(M.Crafts, practiceGoal / practiceCredit.Crafts);
  expect(p.isComplete(N.BatchCraft)).toBe(true);
});
test("a saved plan resumes mid-lesson and rejects duplicates and missing parents", () => {
  const g = game();
  const p = g.actor.progression;
  const shape = g.snapshot();
  p.advanceFrontier(N.Handwork);
  p.scheduler.scheduleFirst(N.Futures);
  for (let i = 0; i < 10; i++) p.addMetric(M.Handwork, 1);
  const file = { ...structuredClone(g.snapshot()), format: "capital-city/5" as const };
  expect(validSave(file, shape)).toBe(true);
  g.resetProgress();
  g.restore(file);
  expect(p.snapshot()).toEqual(file.actor.progression);
  p.addMetric(M.Handwork, practiceGoal - p.practice());
  expect(p.isComplete(N.Wholesale)).toBe(true);
  const queue = file.actor.progression.scheduler.nodes;
  queue.push(N.Futures);
  expect(validSave(file, shape)).toBe(false);
  queue.pop();
  queue.shift();
  expect(validSave(file, shape)).toBe(false);
});
test("a save must contain a practice remainder and cannot fund more skills than remain", () => {
  const g = game();
  const shape = g.snapshot();
  g.actor.progression.advanceFrontier(N.Handwork);
  const file = { ...structuredClone(g.snapshot()), format: "capital-city/5" as const };
  const p = file.actor.progression;
  p.practice = practiceGoal;
  expect(validSave(file, shape)).toBe(false);
  p.practice--;
  expect(validSave(file, shape)).toBe(true);
  p.points = Object.keys(graph).length;
  expect(validSave(file, shape)).toBe(false);
});

test("a blocked head spends banked points as soon as its last objective is met", () => {
  const p = fresh();
  p.advanceFrontier(N.Handwork);
  p.scheduler.toggle(N.Entrepreneur);
  p.scheduler.toggle(N.Duty);
  for (let i = 0; i < practiceGoal * 3; i++) p.addMetric(M.Handwork, 1);
  expect(p.scheduler.nodes()).toEqual([N.Entrepreneur, N.Duty]);
  expect(p.points()).toBe(2);
  p.addMetric(M.Sales, 1);
  expect(p.scheduler.nodes()).toEqual([]);
  expect(p.points()).toBe(0);
  expect(p.practice()).toBe(practiceCredit.Sales);
});
test("a city permit cannot bypass either the skill or the cross-branch requirement", () => {
  const g = game();
  const {
    district: d,
    actor: { progression: p, inventory },
  } = g;
  d.found("classic", "Jo");
  p.grant(N.Entrepreneur);
  inventory.addResource(Resource.Money, 10000);
  d.restore({ ...d.state(), deliveries: 12 });
  d.build(274, "farm");
  d.build(275, "clinic");
  expect(d.state().plots[275]).toBeUndefined();
  expect(applyCommand(g, { group: "district", method: "build", args: [275, "clinic"] })).toBe(false);
  expect(p.metrics().Builds).toBe(1);
  p.grant(N.Blueprints);
  d.sketch(275, "clinic");
  expect(d.draft()).toEqual([]);
  p.grant(N.Clinics);
  expect(p.isComplete(N.Apothecary)).toBe(true);
  const before = p.metrics().Builds;
  expect(applyCommand(g, { group: "district", method: "build", args: [275, "clinic"] })).toBe(true);
  expect(p.metrics().Builds).toBe(before + 1);
});
test("reversible staffing and setup preferences never substitute for practice", () => {
  const g = game();
  const {
    district: d,
    actor: { progression: p, inventory },
  } = g;
  d.found("classic", "Jo");
  p.grant(N.Staffing);
  p.grant(N.Hiring);
  inventory.addResource(Resource.Money, 10000);
  d.register("Civic Works");
  for (let i = 0; i < 6; i++) {
    d.logistics.recruit();
    d.hire("engineer");
  }
  expect(p.practice()).toBe(0);
  d.crew.assign("engineer");
  expect(p.practice()).toBe(practiceCredit.Assignments);
  d.crew.assign("engineer");
  expect(p.practice()).toBe(practiceCredit.Assignments);
});
test("an apprentice must know how to make every intermediate component", () => {
  const g = game();
  const {
    district: d,
    actor: { progression: p },
  } = g;
  d.found("classic", "Jo");
  [N.Apprentices, N.Laboratory, N.ResearchPlan].forEach(p.grant);
  d.study(10000);
  for (const tech of ["sanitation", "textiles", "automation"] as const) d.planResearch(tech);
  d.fabrication.assign("dressing");
  expect(d.fabrication.bench().line).toBeNull();
  expect(g.blockedSkill()).toBe(N.Textiles);
  p.grant(N.Textiles);
  d.fabrication.assign("dressing");
  expect(d.fabrication.bench().line).toBe("dressing");
});
