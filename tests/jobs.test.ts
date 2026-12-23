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
  expect(actor.inventory.resources().Money).toBeCloseTo(0.5);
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
