import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { createDistrict, cycleMs, goods } from "../src/economy/district";
import { createInventory, Resource } from "../src/economy/inventory";
import { challenges } from "../src/economy/campaign";
import { ProgressionNode } from "../src/progression/data";

const start = (...skills: ProgressionNode[]) =>
  createRoot(() => {
    const inventory = createInventory();
    const city = createDistrict(
      inventory,
      () => 1,
      () => 1,
      (node) => skills.includes(node),
      { train: (node) => skills.push(node), brokerage: () => 0 },
    );
    return { city, inventory };
  });

test("open city gives creative freedom without adding fake delivery records or salvage income", () => {
  const { city, inventory } = start();
  city.found("builder", "Sam");
  expect(city.state().deliveries).toBe(0);
  expect(city.state().contracts).toHaveLength(3);
  const original = inventory.resources().Money;
  for (let i = 0; i < 4 * 24 * 24; i++) {
    if (!city.isOpen(i)) continue;
    city.build(i, "works");
    city.manage(i, "upgrade");
    expect(city.state().plots[i]?.level).toBe(2);
    city.manage(i, "remove");
  }
  expect(inventory.resources().Money).toBe(original);
  expect(city.state().earned).toBe(0);
  expect(city.state().contracts).toHaveLength(3);
});

test("rail rush pays once on the final qualifying delivery and keeps play open after the deadline", () => {
  for (const late of [false, true]) {
    const { city, inventory } = start();
    city.found("rush", "Georgia");
    city.build(274, "mill");
    if (late) city.advance((challenges.rush.cycles + 1) * cycleMs);
    for (const g of goods) inventory.addResource(g, 1000);
    for (let i = 0; i < challenges.rush.target + 1; i++) {
      city.advance((city.state().cycle + 1) * cycleMs);
      const contract = city.state().contracts.find(city.canDispatch);
      if (contract) city.dispatch(contract);
    }
    expect(city.state().deliveries).toBeGreaterThanOrEqual(challenges.rush.target);
    expect(city.state().campaign.finish).toBe(late ? 0 : challenges.rush.target);
    expect(city.state().ledger.filter((e) => e.kind === "award")).toHaveLength(late ? 0 : 1);
  }
});

test("a successor keeps a family book and the founding record without inheriting the buildings or debt", () => {
  const { city, inventory } = start(ProgressionNode.Engineering, ProgressionNode.Publishing);
  city.found("classic", "Kit");
  city.build(274, "mill");
  city.restore({ ...city.state(), stage: 3, deliveries: 20 });
  city.practice(200);
  city.study(40);
  city.learn("apprentices");
  city.learn("library");
  city.publish("apprentices");
  const passOn = city.succession("Jo", city.academy().books[0]);
  const fresh = start();
  city.restore(fresh.city.state());
  inventory.restore(fresh.inventory.snapshot());
  passOn();
  expect(inventory.resources()[Resource.Money]).toBe(50);
  expect(city.state().campaign).toMatchObject({
    name: "Jo",
    generation: 2,
    ancestors: [{ name: "Kit", deliveries: 20, landmarks: 1 }],
  });
  expect(city.academy().tech).toEqual(["apprentices"]);
  expect(!Object.keys(city.state().plots).length).toBe(true);
});
