import { afterEach, expect, test } from "vitest";
import { actor, district, economy, resetProgress, snapshot, restore } from "../src/routes/game/state";
import { saveFormat, validSave, type SaveFile } from "../src/routes/game/saveFormat";
import { shiftStudy } from "../src/economy/jobs";
import { program, research, techs } from "../src/economy/knowledge";
import { ProgressionNode } from "../src/progression/data";

const { academy, learned, planResearch, study } = district;
const startResearch = () => {
  district.found("classic", "Ella");
  actor.progression.grant(ProgressionNode.ResearchPlan);
  actor.progression.grant(ProgressionNode.Publishing);
};
afterEach(resetProgress);

test("a full research path spends only earned points and survives a save", () => {
  startResearch();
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
  startResearch();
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

test("planning needs Study plans and save validation rejects incorrect paths", () => {
  district.found("classic", "Ella");
  actor.progression.grant(ProgressionNode.Science);
  planResearch("apprentices");
  expect(academy().plan).toEqual([]);
  const data: SaveFile = { ...structuredClone(snapshot()), format: saveFormat };
  const a = data.district.academy;
  expect(validSave(data, snapshot())).toBe(true);
  a.plan = ["automation", "machining"];
  expect(validSave(data, snapshot())).toBe(false);
});

test("a Science partnership improves library shifts while publishing still costs 40 points", () => {
  startResearch();
  actor.progression.grant(ProgressionNode.Negotiation);
  study(300);
  planResearch("library");
  district.publish("apprentices");
  expect(shiftStudy("library", district)).toBe(8);
  economy.office.reply(ProgressionNode.Science, "partner");
  expect(shiftStudy("library", district)).toBe(16);
  const before = academy().points;
  district.publish("library");
  expect(before - academy().points).toBe(40);
});

test("neighborhood book exchanges transfer knowledge once and update the remaining automatic study plan", () => {
  startResearch();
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
