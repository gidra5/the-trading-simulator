import { afterEach, expect, test } from "vitest";
import { actor, district, resetProgress, restore, snapshot } from "../src/routes/game/state";
import { createJobs, shiftStudy, type Job } from "../src/economy/jobs";
import { cycleMs } from "../src/economy/district";
import { nightLineEnding, validStory } from "../src/economy/story";
import { Resource } from "../src/economy/inventory";
import { Need } from "../src/economy/needs";
import { careerPaths, ProgressionNode } from "../src/progression/data";

const office = createJobs(actor, district, () => 0.55);
const guide = office.story;
const { story } = guide;
const shift = (job: Job, count: number) => {
  for (let i = 0; i < count; i++) office.shift(job);
};
const run = (cycles: number, awake = true) => {
  for (let i = 0; i < cycles; i++) {
    district.advance((district.state().cycle + 1) * cycleMs);
    if (awake) office.tick();
    guide.tick();
  }
};
const start = () => {
  district.found("classic", "Alma");
  [
    ProgressionNode.Handwork,
    ProgressionNode.Duty,
    ProgressionNode.Library,
    ProgressionNode.Freight,
    ProgressionNode.Story,
  ].forEach(actor.progression.grant);
  shift("papers", 10);
  actor.progression.grant(ProgressionNode.Handwork);
};
const cash = () => actor.inventory.resources().Money;
afterEach(resetProgress);

test("the Night Line waits for a license and the end of orientation", () => {
  start();
  run(19);
  expect(guide.visible()).toBe(false);
  guide.accept("papers");
  expect(story().active).toBeNull();
  run(1);
  expect(guide.visible()).toBe(true);
  expect(guide.mood()).toBe("steady");
  guide.accept(ProgressionNode.Science);
  guide.accept("freight");
  expect(story().active).toBeNull();
  guide.accept("papers");
  expect(guide.value(story().active!)).toBe(0);
  run(80);
  expect(story().misses).toBe(0);
  expect(story().active!.task).toBe("papers");
});

test.each(["builder", "rush"] as const)("the %s scenario never gets career assignments", (mode) => {
  district.found(mode, "Alma");
  shift("papers", 10);
  actor.progression.grant(ProgressionNode.Handwork);
  run(60);
  expect(guide.visible()).toBe(false);
});

test("demand, cash and living costs affect the next offer but do not change signed terms", () => {
  start();
  run(20);
  shift("papers", 20);
  run(12);
  expect(guide.mood()).toBe("boom");
  const offer = guide.terms(ProgressionNode.Handwork);
  expect(offer.target).toBe(15);
  guide.accept(ProgressionNode.Handwork);
  actor.inventory.removeResource(Resource.Money, cash());
  run(12);
  expect(guide.terms(ProgressionNode.Handwork)).toEqual(offer);
  const checkpoint = structuredClone(snapshot());
  shift("papers", offer.target);
  run(1);
  expect(story().active!.secured).toBe(true);
  run(45);
  expect(story().misses).toBe(0);
  const before = cash();
  guide.signOff();
  guide.signOff();
  expect(cash()).toBe(before + offer.prize);
  restore(checkpoint);
  run(28, false);
  expect(story().misses).toBe(1);
  expect(guide.mood()).toBe("relief");
  expect(guide.terms(ProgressionNode.Handwork).cycles).toBe(60);
  expect(guide.terms(ProgressionNode.Handwork).target).toBe(7);
  actor.needs.consumeNeed(Need.Food, 50);
  guide.aid();
  guide.aid();
  expect(cash()).toBe(5);
  expect(actor.needs.needs().Food).toBe(75);
  guide.accept(ProgressionNode.Handwork);
  run(60);
  guide.aid();
  expect(story().misses).toBe(2);
  expect(cash()).toBe(5);
});

test("a struggling founder can accept assistance before committing to a chapter", () => {
  start();
  run(20);
  actor.needs.consumeNeed(Need.Stress, 75);
  run(12);
  expect(guide.canAid()).toBe(true);
  guide.aid();
  expect(actor.needs.needs().Stress).toBe(40);
  expect(guide.canAid()).toBe(false);
});

test.each(careerPaths)("a signed %s assignment starts with no work credited", (path) => {
  district.found("classic", "Alma");
  [
    ProgressionNode.Handwork,
    ProgressionNode.Duty,
    ProgressionNode.Library,
    ProgressionNode.Freight,
    ProgressionNode.Story,
  ].forEach(actor.progression.grant);
  shift("papers", 10);
  actor.progression.grant(path);
  run(20);
  guide.accept(path);
  const assignment = story().active!;
  expect(assignment.task).toBe(path);
  expect(guide.value(assignment)).toBe(0);
  expect(guide.terms(path).target).toBeGreaterThan(0);
  expect(validStory(story(), district.state().cycle)).toBe(true);
});

test("investment chapters measure gains to the cent from the moment of signing", () => {
  district.found("classic", "Alma");
  [
    ProgressionNode.Handwork,
    ProgressionNode.Duty,
    ProgressionNode.Library,
    ProgressionNode.Freight,
    ProgressionNode.Story,
  ].forEach(actor.progression.grant);
  shift("papers", 10);
  actor.progression.grant(ProgressionNode.Investment);
  run(20);
  const mark = (income: number) => {
    const current = district.state();
    district.restore({ ...current, finance: { ...current.finance, income } });
  };
  mark(0.99);
  guide.accept(ProgressionNode.Investment);
  mark(2.98);
  guide.signOff();
  expect(story().finished).toHaveLength(0);
  mark(2.99);
  guide.signOff();
  expect(story().finished).toEqual(["express"]);
});

test("three local chapters unlock meals, night classes, clinic service and higher food demand", () => {
  start();
  run(20);
  const project = (job: Job) => {
    guide.accept(job);
    shift(job, guide.terms(job).target);
    guide.signOff();
  };
  project("papers");
  expect(story().finished).toEqual(["local"]);
  guide.accept("library");
  expect(story().active).toBeNull();
  actor.needs.consumeNeed(Need.Food, 30);
  shift("papers", 4);
  expect(actor.needs.needs().Food).toBe(76);
  run(6);
  project("library");
  expect(shiftStudy("library", district)).toBe(6);
  run(6);
  const price = () => district.quoteTrade(Resource.Food, 1, "sale").price;
  const startPrice = price();
  project("freight");
  expect(story().finished).toEqual(["local", "local", "local"]);
  expect(guide.available()).toBe(false);
  expect(price()).toBeCloseTo(startPrice * 1.15, 1);
  expect(nightLineEnding(story())).toBe("commons");
  actor.needs.consumeNeed(Need.Health, 20);
  run(8);
  expect(actor.needs.needs().Health).toBe(82);
  expect(actor.needs.needs().Stress).toBe(94);
  const handoff = district.succession("Noel", null);
  resetProgress();
  handoff();
  expect(district.state().campaign.ancestors[0].ending).toBe("commons");
  expect(guide.visible()).toBe(false);
  expect(story().finished).toEqual([]);
});

test("a commercial line pays higher wages, adds freight, raises tool prices and returns a dividend", () => {
  start();
  run(20);
  const path = ProgressionNode.Handwork;
  const project = () => {
    guide.accept(path);
    shift("papers", guide.terms(path).target);
    guide.signOff();
  };
  project();
  expect(office.pay("papers")).toBeCloseTo(0.66);
  run(6);
  project();
  shift("freight", 4);
  expect(actor.inventory.resources().Commodities).toBe(2);
  run(6);
  const price = () => district.quoteTrade(Resource.Tools, 1, "sale").price;
  const startPrice = price();
  project();
  expect(price()).toBeCloseTo(startPrice * 1.15, 1);
  expect(nightLineEnding(story())).toBe("terminal");
  const before = cash();
  run(8);
  expect(cash()).toBeCloseTo(before + 8);
});

test("the last permitted shift counts, even when automatic work is finishing the order", () => {
  start();
  run(20);
  guide.accept(ProgressionNode.Handwork);
  run(30);
  office.clock("papers");
  run(10);
  expect(story().active!.secured).toBe(true);
  expect(story().misses).toBe(0);
});

test("the story journal rejects unknown actions, dates and chapter assignments", () => {
  start();
  run(20);
  guide.accept("papers");
  const d = structuredClone(story());
  expect(validStory(d, 20)).toBe(true);
  d.active!.task = "library";
  expect(validStory(d, 20)).toBe(false);
  d.active!.task = ProgressionNode.Handwork;
  d.active!.due = 82;
  expect(validStory(d, 20)).toBe(false);
  d.active!.due = 48;
  d.finished.push("other" as never);
  expect(validStory(d, 20)).toBe(false);
});
