import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import {
  practiceGoal,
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
const practice = (p: ReturnType<typeof fresh>, metric: M) => {
  for (let i = 0; i < practiceGoal; i++) p.addMetric(metric, 1);
};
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
  p.tick(299999);
  expect(p.isComplete(other)).toBe(false);
  p.tick(1);
  expect(p.isComplete(other)).toBe(true);
  expect(p.points()).toBe(0);
  expect(p.origin()).toBe(root);
});
test("six actual actions are required each time, idle time can only prepare one point", () => {
  const p = fresh();
  p.advanceFrontier(N.Crafting);
  p.tick(3600000);
  expect(p.progress()).toBe(1);
  expect(p.points()).toBe(0);
  for (let i = 0; i < 100; i++) p.addMetric(M.LeveragedTime, 250);
  expect(p.practice()).toBe(0);
  practice(p, M.Crafts);
  expect(p.points()).toBe(1);
  expect(p.progress()).toBe(0);
  p.tick(300000);
  expect(p.points()).toBe(1);
  practice(p, M.Crafts);
  expect(p.points()).toBe(2);
  p.advanceFrontier(N.Handwork);
  expect(p.interval()).toBe(240000);
  p.advanceFrontier(N.Forestry);
  expect(p.interval()).toBe(360000);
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
      practice(p, M.Actions);
      p.tick(300000);
      expect(p.isComplete(n), n).toBe(true);
    }
    expect(p.scheduler.nodes()).toEqual([]);
    expect(p.frontier()).toEqual([]);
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
  practice(p, M.Crafts);
  p.tick(300000);
  expect(p.points()).toBe(1);
  expect(p.isComplete(N.Forestry)).toBe(false);
  p.scheduler.move(N.Forestry, -1);
  expect(p.isComplete(N.Forestry)).toBe(true);
  expect(p.points()).toBe(0);
  p.tick(300000);
  practice(p, M.Crafts);
  expect(p.isComplete(N.BatchCraft)).toBe(true);
});
test("a saved plan resumes mid-lesson and rejects duplicates and missing parents", () => {
  const g = game();
  const p = g.actor.progression;
  const shape = g.snapshot();
  p.advanceFrontier(N.Handwork);
  p.scheduler.scheduleFirst(N.Futures);
  practice(p, M.Handwork);
  p.tick(123456);
  const file = { ...structuredClone(g.snapshot()), format: "capital-city/5" as const };
  expect(validSave(file, shape)).toBe(true);
  g.resetProgress();
  g.restore(file);
  expect(p.snapshot()).toEqual(file.actor.progression);
  p.tick(300000 - 123456);
  expect(p.isComplete(N.Wholesale)).toBe(true);
  const queue = file.actor.progression.scheduler.nodes;
  queue.push(N.Futures);
  expect(validSave(file, shape)).toBe(false);
  queue.pop();
  queue.shift();
  expect(validSave(file, shape)).toBe(false);
});
test("a timed lesson corrects half the last delay and converges on five minutes", () => {
  const p = fresh();
  p.advanceFrontier(N.Handwork);
  const times: number[] = [];
  for (const n of [
    N.Duty,
    N.Freight,
    N.Library,
    N.PersonalDevelopment,
    N.Habits,
    N.Negotiation,
    N.Story,
    N.Reading,
    N.Science,
    N.Crafting,
  ]) {
    p.scheduler.toggle(n);
    const delay = times.length === 0 ? 90 : 0;
    for (let s = 1; s <= 400; s++) {
      p.tick(1000);
      if ((s === 1 && !delay) || s === 300 + delay) practice(p, M.Handwork);
      if (p.isComplete(n)) {
        times.push(s);
        break;
      }
    }
  }
  expect(times).toHaveLength(10);
  expect(times.slice(0, 3)).toEqual([390, 255, 323]);
  expect(Math.abs(times.at(-1)! - 300)).toBeLessThan(2);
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
  expect(p.practice()).toBe(1);
  d.crew.assign("engineer");
  expect(p.practice()).toBe(1);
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
