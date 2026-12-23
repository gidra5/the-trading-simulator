import { actor, district, resetProgress, snapshot, restore } from "../src/routes/game/state";
import { createJobs } from "../src/economy/jobs";
import { ProgressionNode } from "../src/progression/data";
import { afterEach, expect, test } from "vitest";

const office = createJobs(actor, district, () => 0.55);
afterEach(resetProgress);
test("from empty pockets to a job and a license, without a property or an order", () => {
  district.found("classic", "Jo");
  expect(actor.inventory.resources().Money).toBe(0);
  office.shift("freight");
  expect(office.progress()).toBe(0);
  for (let i = 0; i < 3; i++) office.shift("papers");
  office.clock("papers");
  for (let i = 0; i < 6; i++) office.tick();
  expect(actor.progression.getStatus(ProgressionNode.Entrepreneur)).toBe("accessible");
  office.tick();
  expect(actor.inventory.resources().Food).toBe(2);
  expect(actor.progression.getStatus(ProgressionNode.Entrepreneur)).toBe("available");
  actor.progression.advanceFrontier(ProgressionNode.Trading);
  expect(actor.progression.isComplete(ProgressionNode.Entrepreneur)).toBe(false);
  expect(district.state().contracts).toEqual([]);
  expect(actor.inventory.resources().Money).toBe(0.5);
  const saved = structuredClone(snapshot());
  resetProgress();
  restore(saved);
  office.tick();
  expect(actor.inventory.resources().Money).toBeCloseTo(1.05);
  expect(district.state().work.shifts.papers).toBe(11);
});
test("manual job choices exchange effort for production or accelerated research", () => {
  for (let i = 0; i < 3; i++) office.shift("papers");
  for (let i = 0; i < 4; i++) office.shift("freight");
  expect(actor.inventory.resources().Commodities).toBe(1);
  expect(actor.needs.needs().Stress).toBe(96);
  office.shift("library");
  expect(district.academy().points).toBe(11);
});

test("a scientist can pass on an illustrated family record and a handbook without buying land", () => {
  district.found("classic", "Jo");
  const science = ProgressionNode.Science;
  for (let i = 0; i < 10; i++) office.shift("papers");
  actor.progression.advanceFrontier(science);
  office.award(science);
  expect(district.state().work.honors).toEqual([]);
  for (let i = 0; i < 123; i++) office.shift("library");
  district.learn("apprentices");
  district.learn("library");
  for (const id of ["apprentices", "library", "coldStorage", "machining", "sanitation"] as const) {
    district.learn(id);
    district.publish(id);
  }
  expect(office.earned.Science()).toBe(5);
  office.award(science);
  office.award(science);
  expect(district.state().work.honors).toEqual([science]);
  expect(district.state().contracts).toEqual([]);
  const transfer = district.succession("Finn", "library");
  resetProgress();
  transfer();
  expect(district.state().campaign.ancestors[0]).toMatchObject({ name: "Jo", honors: [science], landmarks: 0 });
  expect(district.learned("library")).toBe(true);
  expect(actor.inventory.resources().Money).toBe(50);
});

test("qualified careers contribute once to the same grant, including the tower", () => {
  for (let i = 0; i < 200; i++) office.shift("papers");
  office.award(ProgressionNode.Handwork);
  expect(district.state().work.honors).toHaveLength(0);
  actor.progression.advanceFrontier(ProgressionNode.Handwork);
  office.award(ProgressionNode.Handwork);
  actor.progression.advanceFrontier(ProgressionNode.Management);
  district.register("Capital Post");
  for (let i = 0; i < 24; i++) {
    district.crew.assign("dispatcher");
    district.advance((district.state().cycle + 2) * 6000);
  }
  office.award(ProgressionNode.Management);
  expect(district.nextLegacy()).toBe(2);
  actor.progression.advanceFrontier(ProgressionNode.Entrepreneur);
  district.restore({ ...district.state(), stage: 3 });
  expect(district.nextLegacy()).toBe(3);
  office.award(ProgressionNode.Entrepreneur);
  expect(district.nextLegacy()).toBe(3);
});

test("only healthy waking cycles after taking up personal development qualify", () => {
  for (let i = 0; i < 10; i++) office.shift("papers");
  office.tick();
  actor.progression.advanceFrontier(ProgressionNode.PersonalDevelopment);
  actor.needs.restore({ needs: { Stress: 79, Food: 99, Sleep: 91, Health: 100 } });
  office.tick();
  expect(office.earned.PersonalDevelopment()).toBe(0);
  actor.needs.restore({ needs: { Stress: 80, Food: 99, Sleep: 91, Health: 100 } });
  for (let i = 0; i < 96; i++) office.tick();
  office.award(ProgressionNode.PersonalDevelopment);
  expect(district.state().work.honors).toEqual([ProgressionNode.PersonalDevelopment]);
});

test("the union's one-time offer follows real shifts, preserves the decision and changes future pay", () => {
  const skill = ProgressionNode.Handwork;
  for (let i = 0; i < 29; i++) office.shift("papers");
  actor.progression.advanceFrontier(skill);
  office.reply(skill, "cash");
  expect(district.state().work.deals).toEqual({});
  office.shift("papers");
  expect(office.invited(skill)).toBe(true);
  const point = structuredClone(snapshot());
  const cash = () => actor.inventory.resources().Money;
  const before = cash();
  office.reply(skill, "cash");
  office.reply(skill, "cash");
  office.reply(skill, "partner");
  expect(cash()).toBe(before + 25);
  expect(office.pay("papers")).toBe(0.55);
  restore(point);
  office.reply(skill, "partner");
  expect(office.pay("papers")).toBe(0.69);
  expect(cash()).toBe(before);
  const partnered = structuredClone(snapshot());
  resetProgress();
  restore(partnered);
  expect(office.invited(skill)).toBe(false);
  expect(office.pay("papers")).toBe(0.69);
});

test("Ruby's kitchen uses real food and never eats through a full pantry", () => {
  const skill = ProgressionNode.PersonalDevelopment;
  for (let i = 0; i < 10; i++) office.shift("papers");
  actor.progression.advanceFrontier(skill);
  for (let i = 0; i < 16; i++) office.tick();
  office.reply(skill, "partner");
  office.tick();
  expect(actor.inventory.resources().Food).toBe(2);
  actor.needs.restore({ needs: { Stress: 50, Food: 55, Sleep: 60, Health: 80 } });
  office.tick();
  office.tick();
  expect(actor.inventory.resources().Food).toBe(1);
  expect(actor.needs.needs()).toMatchObject({ Stress: 56, Food: 95, Health: 83 });
});
