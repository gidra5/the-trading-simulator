import { afterEach, expect, test } from "vitest";
import { actor, district, resetProgress, snapshot, restore } from "../src/routes/game/state";
import { validSave, type SaveFile } from "../src/routes/game/saveFormat";
import { createJobs, shiftStudy } from "../src/economy/jobs";
import { masteryCost, program, research, techs, tracks } from "../src/economy/knowledge";
import { Need } from "../src/economy/needs";
import { Resource } from "../src/economy/inventory";
import { careerPaths, ProgressionNode } from "../src/progression/data";
import { cycleMs } from "../src/economy/district";

const office = createJobs(actor, district, () => 1);
const start = (node: ProgressionNode) => {
  district.found("classic", "Ella");
  actor.progression.grant(Handwork);
  actor.progression.grant(ProgressionNode.Duty);
  actor.progression.grant(ProgressionNode.Mentoring);
  if (node === Science) [ProgressionNode.ResearchPlan, ProgressionNode.Publishing].forEach(actor.progression.grant);
  for (let i = 0; i < 10; i++) office.shift("papers");
  actor.progression.grant(node);
};
const { academy, learned, planResearch, study, specialize } = district;
const { Science, Handwork, Government, Investment, Management, Entrepreneur } = ProgressionNode;
afterEach(resetProgress);

test("a full research path spends only earned points and survives a save", () => {
  start(Science);
  planResearch("robotics");
  expect(academy().plan).toEqual(["machining", "switchyard", "assembly", "automation", "robotics"]);
  study(47);
  expect(academy().tech).toEqual([]);
  study(1);
  expect(academy().tech).toEqual(["machining"]);
  expect(academy().plan[0]).toBe("switchyard");
  const file = structuredClone(snapshot());
  planResearch(null);
  study(999);
  expect(learned("switchyard")).toBe(false);
  restore(file);
  study(140 + 240 + 320 + 480 + 1);
  expect(academy().plan).toEqual([]);
  expect(academy().points).toBe(1);
  expect(learned("robotics")).toBe(true);
});

test("every subject has a reachable path and a book, and known subjects are paid for only once", () => {
  start(Science);
  study(10000);
  const initial = academy().points;
  for (const tech of techs) {
    planResearch(tech);
    expect(learned(tech)).toBe(true);
    expect(program(tech, academy().tech)).toEqual([]);
  }
  for (const tech of techs) {
    district.publish(tech);
    district.publish(tech);
  }
  expect(academy().tech.length).toBe(27);
  expect(academy().books).toEqual(techs);
  expect(academy().points).toBe(initial - techs.reduce((sum, k) => sum + research[k].points + 40, 0));
  expect(shiftStudy("library", district)).toBe(10);
  expect(district.royaltyRate()).toBe(24);
  district.restore({ ...district.state(), academy: { ...academy(), perks: ["endowment"] } });
  expect(district.royaltyRate()).toBe(48);
});
test("planning needs the Institute and save validation rejects incorrect paths and unearned specialties", () => {
  start(Handwork);
  planResearch("apprentices");
  expect(academy().plan).toEqual([]);
  const data: SaveFile = { ...structuredClone(snapshot()), format: "capital-city/5" };
  const a = data.district.academy;
  expect(validSave(data, snapshot())).toBe(true);
  a.plan = ["automation", "machining"];
  expect(validSave(data, snapshot())).toBe(false);
  a.plan = [];
  a.mastery.Handwork = "specialist";
  expect(validSave(data, snapshot())).toBe(false);
});

test.each(careerPaths)(
  "%s offers two mutually exclusive, lifetime specialties after replying to its letter",
  (path) => {
    start(path);
    const saved = structuredClone(snapshot());
    for (const track of tracks) {
      restore(saved);
      specialize(path, track);
      expect(academy().mastery[path]).toBeUndefined();
      district.setWork({ ...district.state().work, deals: { [path]: "cash" } });
      specialize(path, track);
      expect(academy().mastery[path]).toBeUndefined();
      study(masteryCost * 2);
      specialize(path, track);
      specialize(path, track === "specialist" ? "mentor" : "specialist");
      expect(academy().mastery[path]).toBe(track);
      expect(academy().points).toBe(masteryCost);
      expect(validSave({ ...structuredClone(snapshot()), format: "capital-city/5" }, snapshot())).toBe(true);
    }
  },
);

test("a first publication opens two distinct routes to scientific mastery", () => {
  start(Science);
  study(300);
  planResearch("library");
  district.publish("apprentices");
  office.reply(Science, "cash");
  const saved = structuredClone(snapshot());
  specialize(Science, "mentor");
  expect(shiftStudy("library", district)).toBe(16);
  expect(district.bookCost()).toBe(40);
  restore(saved);
  specialize(Science, "specialist");
  expect(shiftStudy("library", district)).toBe(8);
  expect(district.bookCost()).toBe(20);
  const before = academy().points;
  district.publish("library");
  expect(before - academy().points).toBe(20);
});

test("a laborer's premium applies to automatic shifts", () => {
  start(Handwork);
  for (let i = 0; i < 50; i++) office.shift("papers");
  office.reply(Handwork, "cash");
  study(masteryCost);
  specialize(Handwork, "specialist");
  office.clock("papers");
  const before = actor.inventory.resources().Money;
  office.tick();
  expect(actor.inventory.resources().Money - before).toBeCloseTo(1.5);
});
test("mindful workers recover three calm per shift and personnel directors cut the actual payroll", () => {
  const personal = ProgressionNode.PersonalDevelopment;
  start(personal);
  actor.inventory.addResource(Resource.Money, 100);
  actor.progression.grant(ProgressionNode.Hiring);
  district.setWork({ ...district.state().work, deals: { PersonalDevelopment: "cash", Management: "cash" } });
  study(2 * masteryCost);
  specialize(personal, "specialist");
  actor.needs.consumeNeed(Need.Stress, 10);
  office.shift("papers");
  expect(actor.needs.needs().Stress).toBe(93);

  district.register("Evergreen");
  district.hire("engineer");
  const regular = district.payroll();
  specialize(Management, "specialist");
  expect(district.payroll()).toBeCloseTo(regular * 0.7);
  const wallet = actor.inventory.resources().Money;
  district.advance(cycleMs);
  expect(wallet - actor.inventory.resources().Money).toBeCloseTo(regular * 0.7);
});

test("career benefits apply to both previews and the actual simulation", () => {
  start(Management);
  actor.inventory.addResource(Resource.Money, 2000);
  for (const path of [Government, Entrepreneur, Investment]) actor.progression.grant(path);
  district.setWork({
    ...district.state().work,
    deals: { Government: "cash", Entrepreneur: "cash", Investment: "cash", Management: "cash" },
  });
  study(500);
  const revenue = () => district.council.budget(district.state().council.code).revenue;
  const before = revenue();
  specialize(Government, "specialist");
  expect(revenue()).toBe(before + 8);
  specialize(Investment, "specialist");
  expect(district.bank.savingsRate()).toBe(30);
  specialize(Management, "mentor");
  district.register("Evergreen");
  district.crew.assign("dispatcher");
  expect(district.crew.quote("dispatcher").due).toBe(1);
  district.advance(cycleMs);
  expect(district.crew.completed()).toBe(1);
  specialize(Entrepreneur, "specialist");
  district.build(274, "farm");
  actor.progression.grant(ProgressionNode.Blueprints);
  district.sketch(299, "mill");
  expect(district.cost("mill", "riverside")).toBe(29);
  expect(district.pricePlan()).toBe(29);
});

test("neighborhood book exchanges transfer knowledge once and update the remaining automatic study plan", () => {
  start(Science);
  actor.progression.grant(ProgressionNode.Teaching);
  study(268);
  planResearch("library");
  planResearch("agronomy");
  planResearch("antibiotics");
  expect(district.seminar("riverside")).toBeNull();
  const neighbors = structuredClone(district.state().neighbors);
  Object.assign(neighbors.firms.riverside, { active: true, made: 3, sold: 3 });
  district.restore({ ...district.state(), neighbors });
  district.teach("riverside");
  expect(learned("antibiotics")).toBe(false);
  district.publish("agronomy");
  district.teach("riverside");
  district.teach("riverside");
  expect(district.state().neighbors.firms.riverside.level).toBe(2);
  expect(learned("antibiotics")).toBe(true);
  expect(learned("chemistry")).toBe(false);
  expect(academy().plan).toEqual([]);
  expect(academy().books).toEqual(["agronomy"]);
});
