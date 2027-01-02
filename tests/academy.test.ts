import { afterEach, expect, test } from "vitest";
import { actor, district, economy, resetProgress, snapshot, restore } from "../src/routes/game/state";
import { saveFormat, validSave, type SaveFile } from "../src/routes/game/saveFormat";
import { shiftStudy } from "../src/economy/jobs";
import { cycleMs } from "../src/economy/district";
import { Resource } from "../src/economy/inventory";
import { program, referencePrice, techs, theories, type Subject } from "../src/economy/knowledge";
import { ProgressionMetric as M, ProgressionNode as N } from "../src/progression/data";

const { academy, learned, planResearch, study, practice, analyze, learn, buyReference } = district;
const { progression, inventory } = actor;
const startResearch = () => {
  district.found("classic", "Ella");
  [N.ResearchPlan, N.Publishing, N.Engineering].forEach(progression.grant);
};
afterEach(resetProgress);

test("an engineering plan waits for an outside paper and survives a save", () => {
  startResearch();
  planResearch("robotics");
  expect(academy().plan).toEqual(["machining", "switchyard", "assembly", "automation", "robotics"]);
  study(900);
  expect(academy().tech).toEqual([]);
  const price = district.learningCost({ tree: "engineering", id: "machining" });
  practice(price - 1);
  expect(academy().tech).toEqual([]);
  practice(1);
  expect(academy().engineering).toBe(0);
  expect(academy().tech).toEqual(["machining"]);
  expect(academy().plan[0]).toBe("switchyard");
  const file = structuredClone(snapshot());
  planResearch(null);
  practice(999);
  expect(learned("switchyard")).toBe(false);
  restore(file);
  practice(2000);
  expect(academy().plan[0]).toBe("assembly");
  inventory.addResource(Resource.Money, 300);
  buyReference({ tree: "science", id: "dynamics" });
  expect(academy().plan[0]).toBe("automation");
  analyze("mathematics");
  expect(academy().plan[0]).toBe("robotics");
  buyReference({ tree: "science", id: "electromagnetism" });
  expect(academy().plan).toEqual([]);
  expect(academy().theories).toEqual(["mathematics"]);
  expect(learned("robotics")).toBe(true);
});

test("both trees can be mastered without buying any source and every technology has a book", () => {
  startResearch();
  study(10000);
  practice(10000);
  for (let pass = 0; pass < 4; pass++) {
    for (const id of theories) analyze(id);
    for (const id of techs) learn(id);
  }
  expect(academy().theories).toHaveLength(theories.length);
  expect(academy().tech).toHaveLength(techs.length);
  const initial = academy().points;
  const balance = academy().engineering;
  for (const tech of techs) {
    expect(program(tech, academy().tech)).toEqual([]);
    learn(tech);
    district.publish(tech);
    district.publish(tech);
  }
  expect(academy().books).toEqual(techs);
  expect(academy().points).toBe(initial - techs.length * 40);
  expect(academy().engineering).toBe(balance);
  expect(shiftStudy("library", district)).toBe(10);
  expect(district.royaltyRate()).toBe(24);
  district.restore({ ...district.state(), academy: { ...academy(), perks: ["endowment"] } });
  expect(district.royaltyRate()).toBe(48);
});

test("planning needs Study plans and save validation rejects incorrect paths and material types", () => {
  district.found("classic", "Ella");
  progression.grant(N.Engineering);
  planResearch("apprentices");
  expect(academy().plan).toEqual([]);
  const data: SaveFile = { ...structuredClone(snapshot()), format: saveFormat };
  const a = data.district.academy;
  expect(validSave(data, snapshot())).toBe(true);
  a.plan = ["automation", "machining"];
  expect(validSave(data, snapshot())).toBe(false);
  a.plan = [];
  a.papers = ["statistics"];
  expect(validSave(data, snapshot())).toBe(false);
  a.papers = [];
  a.references.skill = [N.Honors];
  expect(validSave(data, snapshot())).toBe(false);
  a.references.skill = [N.Engineering];
  a.lessons.skill = [N.Honors];
  expect(validSave(data, snapshot())).toBe(true);
  a.lessons.skill.push(N.Honors);
  expect(validSave(data, snapshot())).toBe(false);
});

test("a Science partnership improves library shifts while publishing still costs 40 points", () => {
  startResearch();
  progression.grant(N.Negotiation);
  study(300);
  practice(300);
  planResearch("library");
  district.publish("apprentices");
  expect(shiftStudy("library", district)).toBe(8);
  economy.office.reply(N.Science, "partner");
  expect(shiftStudy("library", district)).toBe(16);
  const before = academy().points;
  district.publish("library");
  expect(before - academy().points).toBe(40);
});

test("neighborhood book exchanges transfer a copy once without granting mastery", () => {
  startResearch();
  progression.grant(N.Teaching);
  study(268);
  practice(400);
  planResearch("library");
  planResearch("agronomy");
  planResearch("antibiotics");
  expect(district.seminar("riverside")).toBeNull();
  const neighbors = structuredClone(district.state().neighbors);
  Object.assign(neighbors.firms.riverside, { active: true, made: 3, sold: 3 });
  district.restore({ ...district.state(), neighbors });
  district.teach("riverside");
  expect(district.applies("antibiotics")).toBe(false);
  district.publish("agronomy");
  district.teach("riverside");
  district.teach("riverside");
  expect(district.state().neighbors.firms.riverside.level).toBe(2);
  expect(district.applies("antibiotics")).toBe(true);
  expect(learned("antibiotics")).toBe(false);
  expect(learned("chemistry")).toBe(false);
  expect(academy().plan).toEqual(["chemistry", "antibiotics"]);
  expect(academy().books).toEqual(["agronomy"]);
});

test("a craftsman needs the manual or the skill, and using a copy never confers teaching rights", () => {
  district.found("classic", "Jo");
  progression.grant(N.Engineering);
  progression.grant(N.Publishing);
  inventory.addResource(Resource.Food, 12);
  inventory.addResource(Resource.Money, 500);
  const manual = { tree: "skill", id: N.Laboratory } as const;
  const initial = progression.target(N.Laboratory, M.Medicine);
  district.fabrication.craft("herbs");
  expect(district.fabrication.lot("herbs").units).toBe(0);
  buyReference(manual);
  buyReference(manual);
  expect(inventory.resources().Money).toBe(500 - referencePrice(manual));
  expect(progression.target(N.Laboratory, M.Medicine)).toBeLessThan(initial);
  district.fabrication.craft("herbs");
  expect(district.fabrication.lot("herbs").units).toBe(3);
  expect(academy().engineering).toBe(6);
  study(100);
  district.write(manual);
  expect(academy().manuals).toEqual([]);
  expect(progression.isComplete(N.Laboratory)).toBe(false);
  expect(progression.getStatus(N.Laboratory)).toBe("inaccessible");
  progression.grant(N.Laboratory);
  district.write(manual);
  expect(academy().manuals).toEqual([N.Laboratory]);
  expect(academy().points).toBe(60);
});

test("a book supplies working recipes and related science, but mastery still needs fundamentals", () => {
  startResearch();
  const subject = { tree: "engineering", id: "electrics" } as const;
  inventory.addResource(Resource.Money, 300);
  practice(500);
  study(500);
  expect(district.fabrication.known("coil")).toBe(false);
  analyze("physics");
  analyze("electromagnetism");
  expect(academy().theories).toEqual(["physics"]);
  const cost = district.learningCost(subject);
  buyReference(subject);
  expect(district.learningCost(subject)).toBeLessThan(cost);
  expect(district.fabrication.known("coil")).toBe(true);
  analyze("electromagnetism");
  expect(academy().theories).toContain("electromagnetism");
  learn("electrics");
  expect(learned("electrics")).toBe(false);
  learn("machining");
  learn("electrics");
  expect(learned("electrics")).toBe(true);
});

test("a skill queue waits for its engineering requirement and a bought book can satisfy it", () => {
  startResearch();
  progression.grant(N.Metalwork);
  progression.grant(N.Machining);
  progression.addMetric(M.Tools, 50);
  progression.addMetric(M.Batches, 50);
  progression.scheduler.scheduleLast(N.Railshop);
  expect(progression.getStatus(N.Railshop)).toBe("accessible");
  inventory.addResource(Resource.Money, 100);
  buyReference({ tree: "engineering", id: "machining" });
  expect(progression.isComplete(N.Railshop)).toBe(true);
  expect(learned("machining")).toBe(false);
});

test("calculations and derivations spend real tuition and share one desk per cycle", () => {
  startResearch();
  const physics: Subject = { tree: "science", id: "physics" };
  const mechanics: Subject = { tree: "engineering", id: "machining" };
  district.derive("physics");
  expect(academy().points).toBe(0);
  inventory.addResource(Resource.Money, 10);
  district.derive("physics");
  district.calculate("machining");
  expect(academy().points).toBe(district.deskYield(physics));
  expect(academy().engineering).toBe(0);
  district.advance(cycleMs);
  district.calculate("machining");
  expect(academy().engineering).toBe(district.deskYield(mechanics));
  expect(inventory.resources().Money).toBe(0);
});

test("frontier changes affect the actual workshop, desk, skill targets and Calm debit", () => {
  district.found("builder", "Jo");
  const { fabrication } = district;
  const coil = { tree: "engineering", id: "electrics" } as const;
  const baseQuality = fabrication.grade("coil", false);
  const baseCalm = economy.craftCost(Resource.Medicine);
  const baseRate = district.deskYield(coil);
  const target = progression.target(N.Power, M.Construction);
  const broad = structuredClone(snapshot());
  district.restore({
    ...district.state(),
    academy: { ...academy(), tech: ["machining", "electrics", "powerGrid", "metallurgy", "precision"] },
  });
  expect(fabrication.grade("coil", false)).toBeGreaterThan(baseQuality);
  expect(fabrication.grade("herbs", false)).toBeLessThan(baseQuality);
  expect(district.deskYield(coil)).toBeGreaterThan(baseRate);
  expect(progression.target(N.Power, M.Construction)).toBeLessThan(target);
  const cost = economy.craftCost(Resource.Medicine);
  expect(cost).toBeGreaterThan(baseCalm);
  inventory.addResource(Resource.Food, 3);
  const before = actor.needs.needs().Stress;
  economy.makeResource(Resource.Medicine);
  expect(actor.needs.needs().Stress).toBeCloseTo(before - cost);
  expect(academy().engineering).toBe(3);
  restore(broad);
  expect(district.expertise().lead).toBeNull();
  expect(fabrication.grade("coil", false)).toBe(baseQuality);
  expect(economy.craftCost(Resource.Medicine)).toBe(baseCalm);
});

test("instruction and a copy stack without counting toward a specialization", () => {
  district.found("classic", "Jo");
  progression.grant(N.Science);
  const math = { tree: "science", id: "mathematics" } as const;
  const before = district.learningCost(math);
  const a = academy();
  district.restore({
    ...district.state(),
    academy: {
      ...a,
      references: { ...a.references, science: ["mathematics"] },
      lessons: { ...a.lessons, science: ["mathematics"] },
    },
  });
  expect(district.learningCost(math)).toBe(Math.ceil(before * 0.45));
  expect(academy().theories).toEqual([]);
  expect(district.expertise().lead).toBeNull();
  study(11);
  analyze("mathematics");
  expect(academy().theories).toEqual(["mathematics"]);
  expect(academy().points).toBe(0);
});
