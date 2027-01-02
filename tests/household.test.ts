import { afterEach, expect, test } from "vitest";
import { actor, district, resetProgress, snapshot, restore } from "../src/routes/game/state";
import { saveFormat, validSave, type SaveFile } from "../src/routes/game/saveFormat";
import { createJobs, shiftStudy } from "../src/economy/jobs";
import { cycleMs } from "../src/economy/district";
import { newHousehold, validHousehold } from "../src/economy/household";
import { Need } from "../src/economy/needs";
import { Resource } from "../src/economy/inventory";
import { ProgressionNode } from "../src/progression/data";
const jobs = createJobs(actor, district, () => 1);
const home = jobs.household;
const { resources, addResource } = actor.inventory;
const shifts = (count: number) => {
  for (let i = 0; i < count; i++) jobs.shift("papers");
};
const start = () => {
  district.found("classic", "Cam");
  actor.progression.grant(ProgressionNode.Handwork);
  shifts(30);
  actor.progression.grant(ProgressionNode.Handwork);
};
const ready = () => {
  start();
  [ProgressionNode.Housing, ProgressionNode.Duty, ProgressionNode.Library].forEach(actor.progression.grant);
  district.advance(20 * cycleMs);
  addResource(Resource.Money, 100);
};
afterEach(resetProgress);

test("housing requires its own skill even after 30 shifts", () => {
  start();
  expect(home.visible()).toBe(false);
  home.move("room");
  expect(home.read()).toEqual(newHousehold());
  district.advance(20 * cycleMs);
  actor.progression.grant(ProgressionNode.Housing);
  expect(home.visible()).toBe(true);
  const before = resources().Money;
  district.advance(80 * cycleMs);
  expect(resources().Money).toBe(before);
  expect(home.read()).toEqual(newHousehold());
});

test("water and clothing are used on shifts only, without penalties or automatic charges", () => {
  ready();
  const base = jobs.pay("papers");
  const deposit = resources().Money;
  home.move("room");
  home.move("room");
  expect(resources().Money).toBe(deposit - 7);
  expect(jobs.pay("papers")).toBe(base + 0.35);
  home.enable(false);
  shifts(4);
  expect(home.remaining()).toBe(8);
  expect(jobs.pay("papers")).toBe(base);
  home.enable(true);
  jobs.clock("papers");
  for (let i = 0; i < 8; i++) jobs.tick();
  expect(home.read()).toMatchObject({ water: 0, wear: 8, shifts: 8 });
  expect(jobs.pay("papers")).toBe(base);
  home.refill(false);
  home.refill(false);
  shifts(8);
  expect(home.read()).toMatchObject({ water: 0, wear: 0, shifts: 16 });
  const plain = resources().Money;
  shifts(5);
  expect(resources().Money).toBeCloseTo(plain + 5 * base);
  expect(home.read().shifts).toBe(16);
});

test("sewing, study clothes and a glass of water have visible effects", () => {
  ready();
  home.move("flat");
  const base = shiftStudy("library", district);
  home.tailor("vest");
  expect(shiftStudy("library", district)).toBe(base + 2);
  home.drink();
  expect(home.read().water).toBe(16);
  actor.needs.consumeNeed(Need.Stress, 25);
  actor.needs.consumeNeed(Need.Health, 20);
  home.drink();
  expect(home.read().water).toBe(15);
  expect(actor.needs.needs()).toMatchObject({ Health: 82, Stress: 81 });
  home.tailor("boots");
  jobs.shift("library");
  expect(actor.needs.needs()).toMatchObject({ Health: 84, Stress: 82 });
  const stock = resources().Money;
  home.tailor("boots");
  home.tailor("boots");
  expect(resources().Money).toBe(stock - 2);
  expect(home.read().wear).toBe(16);
});

test("build a home using local goods, select one permanent project and carry supplies through a reload", () => {
  ready();
  home.move("cottage");
  expect(home.read().house).toBeNull();
  addResource(Resource.Commodities, 11);
  addResource(Resource.Tools, 2);
  home.move("cottage");
  expect(resources()).toMatchObject({ Commodities: 1, Tools: 0 });
  actor.needs.consumeNeed(Need.Sleep, 30);
  shifts(16);
  expect(actor.needs.needs().Sleep).toBe(86);
  home.improve("garden");
  expect(home.read().improvement).toBeNull();
  home.tailor("coat");
  shifts(8);
  home.refill(true);
  expect(resources().Commodities).toBe(0);
  const data = structuredClone(snapshot());
  data.time.time = data.district.cycle * cycleMs;
  expect(validSave({ ...data, format: saveFormat }, snapshot())).toBe(true);
  home.improve("garden");
  home.improve("well");
  const stock = resources().Food;
  shifts(4);
  expect(resources().Food - stock).toBe(2);
  restore(data);
  home.improve("well");
  shifts(7);
  expect(home.read()).toMatchObject({ water: 21, wear: 1, improvement: "well" });
  const corrupt: SaveFile = { ...data, format: saveFormat };
  corrupt.district.work.household.water = 200;
  expect(validSave(corrupt, snapshot())).toBe(false);
  expect(validHousehold({ ...newHousehold(), improvement: "well" })).toBe(false);
});

test("textiles and sanitation improve services without charging for the upgrade", () => {
  ready();
  actor.progression.grant(ProgressionNode.ResearchPlan);
  home.move("flat");
  shifts(16);
  const balance = resources().Money;
  actor.progression.grant(ProgressionNode.Engineering);
  district.practice(500);
  district.planResearch("textiles");
  district.planResearch("sanitation");
  expect(resources().Money).toBe(balance);
  expect(home.read().water).toBe(0);
  expect(home.read().wear).toBe(0);
  home.refill(false);
  home.tailor("coat");
  expect(resources().Money).toBe(balance - 3);
  expect(home.read()).toMatchObject({ water: 16, wear: 32 });
});

test("housing stays hidden for founders with a license but only ten shifts", () => {
  district.found("classic", "Yuri");
  shifts(10);
  actor.progression.grant(ProgressionNode.Science);
  district.advance(20 * cycleMs);
  expect(home.visible()).toBe(false);
  addResource(Resource.Money, 100);
  home.move("flat");
  expect(home.read().house).toBeNull();
});
