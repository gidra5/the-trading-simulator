import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { createInventory, Resource } from "../src/economy/inventory";
import { careerPaths, progressionGraph, ProgressionMetric, ProgressionNode } from "../src/progression/data";
import { createProgression } from "../src/progression/interface";

const createTestProgression = () =>
  createRoot(() => {
    const inventory = createInventory();
    const progression = createProgression(progressionGraph, inventory);
    return { inventory, progression };
  });

test("progression nodes can be added to and removed from the schedule", () => {
  const { progression } = createTestProgression();

  progression.scheduler.toggle(ProgressionNode.Handwork);
  progression.scheduler.toggle(ProgressionNode.Hardworking);

  expect(progression.scheduler.getNodeOrder(ProgressionNode.Handwork)).toBe(1);
  expect(progression.scheduler.getNodeOrder(ProgressionNode.Hardworking)).toBe(2);

  progression.scheduler.toggle(ProgressionNode.Handwork);

  expect(progression.scheduler.getNodeOrder(ProgressionNode.Handwork)).toBeUndefined();
  expect(progression.scheduler.getNodeOrder(ProgressionNode.Hardworking)).toBe(1);
});

test("locked and completed skills cannot block any position in the queue", () => {
  const { inventory, progression } = createTestProgression();
  const { Handwork, TradingLeverage } = ProgressionNode;
  const { toggle, scheduleFirst, scheduleLast, nodes } = progression.scheduler;

  for (const add of [toggle, scheduleFirst, scheduleLast]) add(TradingLeverage);
  expect(nodes()).toEqual([]);
  toggle(Handwork);
  scheduleFirst(TradingLeverage);
  expect(nodes()).toEqual([Handwork]);
  inventory.addResource(Resource.Money, progression.price(Handwork).Money!);
  expect(progression.isComplete(Handwork)).toBe(true);
  for (const add of [toggle, scheduleFirst, scheduleLast]) add(Handwork);
  expect(nodes()).toEqual([]);
});

test("progression nodes can be added to the start of the schedule", () => {
  const { progression } = createTestProgression();

  progression.scheduler.toggle(ProgressionNode.Handwork);
  progression.scheduler.scheduleFirst(ProgressionNode.Hardworking);

  expect(progression.scheduler.getNodeOrder(ProgressionNode.Hardworking)).toBe(1);
  expect(progression.scheduler.getNodeOrder(ProgressionNode.Handwork)).toBe(2);

  progression.scheduler.scheduleFirst(ProgressionNode.Handwork);

  expect(progression.scheduler.getNodeOrder(ProgressionNode.Handwork)).toBe(1);
  expect(progression.scheduler.getNodeOrder(ProgressionNode.Hardworking)).toBe(2);
});

test("progression scheduled nodes can be moved earlier and later", () => {
  const { progression } = createTestProgression();

  progression.scheduler.toggle(ProgressionNode.Handwork);
  progression.scheduler.toggle(ProgressionNode.Hardworking);

  expect(progression.scheduler.nodes()).toEqual([ProgressionNode.Handwork, ProgressionNode.Hardworking]);

  progression.scheduler.move(ProgressionNode.Hardworking, -1);

  expect(progression.scheduler.nodes()).toEqual([ProgressionNode.Hardworking, ProgressionNode.Handwork]);
  expect(progression.scheduler.getNodeOrder(ProgressionNode.Hardworking)).toBe(1);
  expect(progression.scheduler.getNodeOrder(ProgressionNode.Handwork)).toBe(2);

  progression.scheduler.move(ProgressionNode.Hardworking, 1);

  expect(progression.scheduler.nodes()).toEqual([ProgressionNode.Handwork, ProgressionNode.Hardworking]);
  expect(progression.scheduler.getNodeOrder(ProgressionNode.Handwork)).toBe(1);
  expect(progression.scheduler.getNodeOrder(ProgressionNode.Hardworking)).toBe(2);
});

test("progression schedule completes queued nodes when their requirements are met", () => {
  const { inventory, progression } = createTestProgression();
  const handworkPrice = progressionGraph[ProgressionNode.Handwork].prices[Resource.Money]!;

  progression.scheduler.toggle(ProgressionNode.Handwork);

  expect(progression.isComplete(ProgressionNode.Handwork)).toBe(false);

  inventory.addResource(Resource.Money, handworkPrice);

  expect(progression.isComplete(ProgressionNode.Handwork)).toBe(true);
  expect(inventory.resources().Money).toBe(0);
  expect(progression.scheduler.getNodeOrder(ProgressionNode.Handwork)).toBeUndefined();
});

test("progression schedule completes nodes in queue order", () => {
  const { inventory, progression } = createTestProgression();
  const handworkPrice = progressionGraph[ProgressionNode.Handwork].prices[Resource.Money]!;
  const hardworkingMilestone = progressionGraph[ProgressionNode.Hardworking].milestones[ProgressionMetric.Handwork]!;

  progression.scheduler.toggle(ProgressionNode.Handwork);
  progression.scheduler.toggle(ProgressionNode.Hardworking);
  progression.addMetric(ProgressionMetric.Handwork, hardworkingMilestone);

  expect(progression.isComplete(ProgressionNode.Handwork)).toBe(false);
  expect(progression.isComplete(ProgressionNode.Hardworking)).toBe(false);
  expect(progression.scheduler.getNodeOrder(ProgressionNode.Hardworking)).toBe(2);

  inventory.addResource(Resource.Money, handworkPrice);

  expect(progression.isComplete(ProgressionNode.Handwork)).toBe(true);
  expect(progression.isComplete(ProgressionNode.Hardworking)).toBe(true);
  expect(progression.scheduler.getNodeOrder(ProgressionNode.Handwork)).toBeUndefined();
  expect(progression.scheduler.getNodeOrder(ProgressionNode.Hardworking)).toBeUndefined();
});

test.each(careerPaths)("ten shifts let a new worker choose %s first and keep all other careers open", (choice) => {
  const { inventory, progression } = createTestProgression();
  const price = choice === ProgressionNode.Handwork ? 2 : 5;
  inventory.addResource(Resource.Money, 5);
  progression.addMetric(ProgressionMetric.Handwork, 9);
  if (choice !== ProgressionNode.Handwork) expect(progression.getStatus(choice)).toBe("accessible");
  progression.addMetric(ProgressionMetric.Handwork, 1);
  expect(progression.getStatus(choice)).toBe("available");
  progression.advanceFrontier(choice);
  expect(inventory.resources().Money).toBe(5 - price);
  expect(careerPaths.filter(progression.isComplete)).toEqual([choice]);
  inventory.addResource(Resource.Money, 3159);
  for (const next of careerPaths) {
    if (next === choice) continue;
    expect(progression.getStatus(next)).toBe("available");
    progression.advanceFrontier(next);
  }
  expect(inventory.resources().Money).toBe(0);
  expect(careerPaths.every(progression.isComplete)).toBe(true);
});

test("an unaffordable career can wait in the queue while a worker earns its price", () => {
  const { inventory, progression } = createTestProgression();
  progression.addMetric(ProgressionMetric.Handwork, 10);
  progression.scheduler.toggle(ProgressionNode.Engineering);
  inventory.addResource(Resource.Money, 4.5);
  expect(progression.isComplete(ProgressionNode.Engineering)).toBe(false);
  inventory.addResource(Resource.Money, 0.5);
  expect(progression.isComplete(ProgressionNode.Engineering)).toBe(true);
  expect(progression.scheduler.nodes()).toHaveLength(0);
  expect(inventory.resources().Money).toBe(0);
});

test("queued licenses use the new rate after each purchase while Handwork stays accessible", () => {
  const { inventory, progression } = createTestProgression();
  progression.addMetric(ProgressionMetric.Handwork, 10);
  progression.scheduler.toggle(ProgressionNode.Science);
  progression.scheduler.toggle(ProgressionNode.Trading);
  inventory.addResource(Resource.Money, 10);
  expect(progression.isComplete(ProgressionNode.Science)).toBe(true);
  expect(progression.price(ProgressionNode.Trading).Money).toBe(12);
  expect(progression.price(ProgressionNode.Handwork).Money).toBe(2);
  expect(progression.scheduler.nodes()).toEqual([ProgressionNode.Trading]);
  inventory.addResource(Resource.Money, 7);
  expect(progression.isComplete(ProgressionNode.Trading)).toBe(true);
  expect(inventory.resources().Money).toBe(0);
  expect(progression.price(ProgressionNode.Management).Money).toBe(45);
});
