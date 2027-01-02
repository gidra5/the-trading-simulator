import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import {
  seedKitPrice,
  lunchOrderSize,
  progressionGraph as graph,
  ProgressionMetric as M,
  ProgressionNode as N,
} from "../src/progression/data";
import { canProduce } from "../src/progression/actions";
import { createProgression } from "../src/progression/interface";
import { createGame } from "../src/routes/game/createGame";
import { saveFormat, validSave } from "../src/routes/game/saveFormat";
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
  expect(Object.values(p.metrics()).every((n) => n === 0)).toBe(true);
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
  expect(district.academy().points).toBe(0);
  expect(p.metrics().Crafts).toBe(root === N.Handwork ? 0 : 6);
  expect(p.metrics().Handwork).toBe(root === N.Handwork ? 6 : 0);
  expect(inventory.resources().Food).toBeGreaterThanOrEqual(1);
  p.scheduler.toggle(other);
  const resource = root === N.Handwork ? Resource.Money : Resource.Food;
  const price = root === N.Handwork ? seedKitPrice : lunchOrderSize;
  economy.apprentice();
  expect(p.isComplete(other)).toBe(false);
  inventory.addResource(resource, price);
  const balance = inventory.resources()[resource];
  expect(p.isComplete(other)).toBe(false);
  expect(economy.canApprentice()).toBe(true);
  economy.apprentice();
  economy.apprentice();
  expect(economy.canApprentice()).toBe(false);
  expect(p.isComplete(other)).toBe(true);
  expect(inventory.resources()[resource]).toBeCloseTo(balance - price);
  expect(p.origin()).toBe(root);
});
test("large totals in one discipline never buy unrelated skills", () => {
  for (const [origin, metric, available] of [
    [N.Handwork, M.Handwork, [N.Freight, N.Duty, N.Library]],
    [N.Crafting, M.Crafts, [N.Forestry, N.Quarrying, N.Apothecary, N.BatchCraft]],
  ] as const) {
    const p = fresh();
    p.advanceFrontier(origin);
    p.addMetric(metric, 10_000);
    p.addMetric(M.LeveragedTime, 3600000);
    expect(p.frontier().filter((n) => p.getStatus(n) === "available")).toEqual(available);
    for (const n of available) p.advanceFrontier(n);
    expect(p.metrics()[metric]).toBe(10_000);
    expect(p.frontier().some((n) => p.getStatus(n) === "available")).toBe(false);
  }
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
      expect(Object.keys(graph[node].milestones).length, node).toBeGreaterThan(0);
      for (const required of graph[node].requirements) expect(seen.has(required), node).toBe(true);
      seen.add(node);
    }
    for (const m of Object.values(M)) p.addMetric(m, 50000);
    for (const n of plan) {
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
  p.addMetric(M.Crafts, 40);
  p.addMetric(M.Sales, 1000);
  expect(p.isComplete(N.Forestry)).toBe(false);
  p.scheduler.move(N.Forestry, -1);
  expect(p.isComplete(N.Forestry)).toBe(true);
  p.addMetric(M.Crafts, 70);
  expect(p.isComplete(N.BatchCraft)).toBe(true);
});
test("a saved plan resumes mid-lesson and rejects duplicates and missing parents", () => {
  const g = game();
  const p = g.actor.progression;
  const shape = g.snapshot();
  p.advanceFrontier(N.Handwork);
  p.scheduler.scheduleFirst(N.Futures);
  p.addMetric(M.FoodSales, 10);
  const file = { ...structuredClone(g.snapshot()), format: saveFormat };
  expect(validSave(file, shape)).toBe(true);
  g.resetProgress();
  g.restore(file);
  expect(p.snapshot()).toEqual(file.actor.progression);
  p.addMetric(M.FoodSales, 20);
  expect(p.isComplete(N.Wholesale)).toBe(true);
  const queue = file.actor.progression.scheduler.nodes;
  queue.push(N.Futures);
  expect(validSave(file, shape)).toBe(false);
  queue.pop();
  queue.shift();
  expect(validSave(file, shape)).toBe(false);
});
test("saves reject missing or negative milestone counters", () => {
  const g = game();
  const shape = g.snapshot();
  g.actor.progression.advanceFrontier(N.Handwork);
  const file = { ...structuredClone(g.snapshot()), format: saveFormat };
  const metrics = file.actor.progression.metrics;
  metrics.FoodSales = -1;
  expect(validSave(file, shape)).toBe(false);
  metrics.FoodSales = 1;
  expect(validSave(file, shape)).toBe(true);
  Reflect.deleteProperty(metrics, "Turnover");
  expect(validSave(file, shape)).toBe(false);
});

test("jobs do not substitute for sales, and both deal count and turnover matter", () => {
  const p = fresh();
  p.advanceFrontier(N.Handwork);
  p.scheduler.toggle(N.Entrepreneur);
  p.scheduler.toggle(N.Duty);
  p.addMetric(M.Handwork, 1000);
  expect(p.scheduler.nodes()).toEqual([N.Wholesale, N.Entrepreneur, N.Duty]);
  p.addMetric(M.FoodSales, 30);
  p.addMetric(M.Sales, 8);
  p.addMetric(M.Turnover, 99.99);
  expect(p.scheduler.nodes()).toEqual([N.Entrepreneur, N.Duty]);
  p.addMetric(M.Turnover, 0.01);
  expect(p.scheduler.nodes()).toEqual([]);
  expect(p.metrics().Turnover).toBe(100);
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
test("reversible staffing and setup preferences never count as assignments", () => {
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
  expect(p.metrics().Assignments).toBe(0);
  d.crew.assign("engineer");
  expect(p.metrics().Assignments).toBe(1);
  d.crew.assign("engineer");
  expect(p.metrics().Assignments).toBe(1);
});
test("workshop plans unlock after four and twelve successful batches", () => {
  const {
    district: d,
    actor: { progression: p, inventory },
  } = game();
  d.found("classic", "Jo");
  p.grant(N.Engineering);
  p.scheduler.toggle(N.BatchPlanning);
  expect(p.scheduler.nodes()).toEqual([N.RecipePlanning, N.BatchPlanning]);
  expect(p.scheduler.path(N.Artisan)).toEqual([N.Artisan]);
  inventory.addResource(Resource.Food, 20);
  const f = d.fabrication;
  f.craft("bread");
  expect(p.metrics().Batches).toBe(0);
  // A milling batch supplies two bread batches.
  for (let count = 1; count <= 12; count++) {
    f.craft(count % 3 === 1 ? "flour" : "bread");
    expect(p.metrics().Batches).toBe(count);
    expect(p.isComplete(N.RecipePlanning)).toBe(count >= 4);
    expect(p.isComplete(N.BatchPlanning)).toBe(count === 12);
  }
  expect(p.scheduler.nodes()).toEqual([]);
});
test("an apprentice must know how to make every intermediate component", () => {
  const g = game();
  const {
    district: d,
    actor: { progression: p },
  } = g;
  d.found("classic", "Jo");
  [N.Apprentices, N.Laboratory, N.ResearchPlan].forEach(p.grant);
  d.study(500);
  d.practice(1500);
  d.learn("machining");
  d.analyze("mathematics");
  d.analyze("physics");
  d.analyze("dynamics");
  for (const tech of ["sanitation", "textiles", "automation"] as const) d.planResearch(tech);
  d.fabrication.assign("dressing");
  expect(d.fabrication.bench().line).toBeNull();
  expect(canProduce("dressing", p.isComplete)).toBe(false);
  p.grant(N.Textiles);
  expect(canProduce("dressing", p.isComplete)).toBe(true);
  d.fabrication.assign("dressing");
  expect(d.fabrication.bench().line).toBe("dressing");
});
