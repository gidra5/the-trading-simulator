import { createRoot } from "solid-js";
import { expect, onTestFinished, test } from "vitest";
import { challengeGuide } from "../src/components/game/challengeGuide";
import { challenges, type Mode } from "../src/economy/campaign";
import { cycleMs } from "../src/economy/district";
import { Resource } from "../src/economy/inventory";
import { ProgressionNode } from "../src/progression/data";
import { createGame } from "../src/routes/game/createGame";

function start(mode: Mode) {
  const game = createRoot((dispose) => {
    onTestFinished(dispose);
    return createGame();
  });
  const { district, actor, settings } = game;
  settings.setSeed(17);
  district.found(mode, "June");
  const guide = () => challengeGuide(game)!;
  return { game, district, inventory: actor.inventory, guide, step: () => guide().step };
}

test.each(["classic", "builder"] as const)("%s stays free of deadlines", (mode) => {
  expect(start(mode).guide()).toBeUndefined();
});

test.each(["winter", "rush", "freeport", "commons"] as const)("%s keeps its final cycle playable", (mode) => {
  const { guide, district } = start(mode);
  const deadline = challenges[mode].cycles;
  const advance = (n: number) => district.advance(n * cycleMs);
  expect(guide().urgent).toBe(false);
  advance(deadline - 1);
  expect(guide().status).toMatch(/^1 cycle left/);
  advance(deadline);
  expect(guide()).toMatchObject({ outcome: null, urgent: true, cycle: deadline });
  expect(guide().status).toMatch(/^Final cycle/);
  advance(deadline + 1);
  expect(guide()).toMatchObject({ outcome: "lost", urgent: false });
  expect(guide().progress).toContain("/");
  expect(guide().step).toContain("Keep playing without a deadline or retry");
});

test("Rail Rush starts qualified and follows the first shop, truck, order and dispatch", () => {
  const { game, district: d, inventory, step, guide } = start("rush");
  expect(game.actor.progression.isComplete(ProgressionNode.Entrepreneur)).toBe(true);
  expect(inventory.resources().Money).toBe(36);
  expect(step()).toContain("Market garden ($32.00) or Sawmill ($36.00)");
  d.build(274, "farm");
  expect(inventory.resources().Money).toBe(4);
  expect(step()).toContain("6 Food");
  inventory.addResource(Resource.Food, 6);
  expect(step()).toContain("Deliver to Union Station");
  d.restore({ ...d.state(), trucks: { ...d.state().trucks, orchard: 3 } });
  expect(step()).toContain("returns on cycle 3");
  d.advance(3 * cycleMs);
  d.dispatch(d.state().contracts[0]);
  expect(guide().progress).toBe("1 / 20 delivered");
  expect(step()).toContain("West Side Yards");
});

test("Rail Rush can spend its full budget on a sawmill and fill the first order without payroll", () => {
  const { district: d, inventory, step } = start("rush");
  d.build(274, "mill");
  expect(inventory.resources().Money).toBe(0);
  expect(d.logistics.shop(274).shift).toBe("owner");
  expect(step()).toContain("4 Timber");
  d.advance(4 * cycleMs);
  expect(step()).toContain("Deliver to Union Station");
  d.dispatch(d.state().contracts[0]);
  expect(inventory.resources().Money).toBeGreaterThan(0);
});

test("Hard Winter distinguishes deliveries, exact stock gaps, the snow bonus and building", () => {
  const { district: d, inventory, step } = start("winter");
  expect(step()).toContain("0/3 deliveries");
  d.restore({ ...d.state(), deliveries: 3 });
  inventory.addResource(Resource.Food, 7.5);
  expect(step()).toMatch(/5 Food, 20 Timber, .*95\.00/);
  inventory.addResource(Resource.Food, 5);
  inventory.addResource(Resource.Commodities, 20);
  inventory.addResource(Resource.Money, 95);
  expect(step()).toMatch(/Landmarks.*Build.*140\.00/);
  d.invest();
  expect(step()).toContain("3/7 deliveries");
  d.restore({ ...d.state(), deliveries: 7 });
  expect(step()).toMatch(/12 Medicine, 16 Tools.*Pharmacies/);
  d.advance(36 * cycleMs);
  expect(step()).not.toContain("Pharmacies");
});

test("Freeport counts both wallets, protects the first order and distinguishes early, won and late goals", () => {
  const { game, district: d, inventory, step, guide } = start("freeport");
  const initial = guide().progress;
  expect(game.actor.account.addMoney(80)).toBe(true);
  expect(guide().progress).toBe(initial);
  expect(step()).toContain("Transfers");
  d.build(274, "farm");
  inventory.addResource(Resource.Food, 5);
  expect(step()).toContain("1 Food");
  inventory.addResource(Resource.Food, 1);
  expect(step()).toContain("Deliver");
  inventory.addResource(Resource.Money, challenges.freeport.target - d.netWorth());
  expect(step()).toContain("cycle 1");
  d.advance(cycleMs);
  expect(guide()).toMatchObject({ outcome: "won" });
  expect(guide().status).toMatch(/cycle 1 .*gross/);
  const after = guide().progress;
  inventory.removeResource(Resource.Money, 2000);
  expect(guide().progress).not.toBe(after);
  expect(guide().outcome).toBe("won");

  const late = start("freeport");
  late.district.advance(61 * cycleMs);
  late.inventory.addResource(Resource.Money, 1500);
  expect(late.guide().outcome).toBe("lost");
  expect(late.step()).toContain("after the deadline");
});

test("People's Charter follows the actual pledge, closes and votes, then the food relief cooldown", () => {
  const { district: d, inventory, step } = start("commons");
  const { council } = d;
  const close = () => d.advance(d.state().council.due * cycleMs);
  for (const level of [1, 2] as const) {
    expect(step()).toContain("Stand with Workers");
    council.stand("labor");
    expect(step()).toContain("Minimum wage");
    council.move("wages", level);
    expect(step()).toContain("Hearing 1 closes");
    close();
    if (level === 2) {
      expect(step()).toContain("public works jobs");
      council.setPublicJobs(3);
    }
    expect(step()).toContain("Sales tax");
    council.move("tax", level);
    close();
    expect(step()).toContain("town meeting");
    council.move("forum", 0);
    close();
    expect(step()).toContain("Count the votes");
    council.election();
    expect(d.state().council.wins).toBe(level);
  }
  expect(step()).toContain("Craft 6");
  inventory.addResource(Resource.Food, 6);
  expect(step()).toContain("Share 6 food");
  d.residents.relief();
  expect(step()).toContain("again on cycle 30");
});

test("a Charter hearing can still close on the deadline, but delaying a cycle misses it", () => {
  const { district: d, step } = start("commons");
  d.advance(102 * cycleMs);
  expect(step()).toContain("Stand with Workers");
  d.advance(103 * cycleMs);
  expect(step()).toContain("cycle 121");
});

test("Rail Rush prioritizes only truck runs that can still finish, including a return on cycle 96", () => {
  const { district: d, inventory, step } = start("rush");
  inventory.addResource(Resource.Food, 8);
  d.restore({
    ...d.state(),
    cycle: 95,
    deliveries: 19,
    trucks: { orchard: 97, quarry: 96, station: 99 },
    contracts: [
      { town: "orchard", due: 98, cargo: { Food: 3 }, reward: 45 },
      { town: "quarry", due: 100, cargo: { Food: 3 }, reward: 45 },
    ],
  });
  expect(step()).toMatch(/West Side Yards.*returns on cycle 96/);
  d.restore({ ...d.state(), cycle: 96 });
  expect(step()).toContain("Deliver to West Side Yards");
  d.restore({ ...d.state(), trucks: { orchard: 97, quarry: 98, station: 99 } });
  expect(step()).toContain("cycle 97, past the deadline");
  d.restore({ ...d.state(), deliveries: 18, trucks: { orchard: 97, quarry: 96, station: 99 } });
  expect(step()).toContain("Too few truck runs");
});

test("Rail Rush conserves scarce inputs at Motor works and detects a depleted freight budget", () => {
  const { district: d, inventory, step } = start("rush");
  inventory.addResource(Resource.Money, 500);
  d.restore({
    ...d.state(),
    deliveries: 7,
    contracts: [{ town: "orchard", due: 9, cargo: { Tools: 3 }, reward: 100 }],
  });
  d.build(274, "works");
  expect(step()).toContain("Stop at 20");
  d.setCap(274, 20);
  expect(step()).toMatch(/3 Tools more.*Goods/);
  inventory.addResource(Resource.Tools, 3);
  expect(step()).toContain("Deliver");
  const { circulation } = inventory;
  circulation.transfer("freight", "industry", circulation.balance("freight"));
  expect(step()).toContain("cannot cover the payment");
});

test("Freeport releases the first reserved load for a final sale if the truck is too late", () => {
  const { district: d, inventory, step } = start("freeport");
  d.build(274, "farm");
  inventory.addResource(Resource.Food, 6);
  d.restore({ ...d.state(), cycle: 59, trucks: { ...d.state().trucks, orchard: 60 } });
  expect(step()).toContain("returns on cycle 60");
  d.restore({ ...d.state(), trucks: { ...d.state().trucks, orchard: 61 } });
  expect(step()).toContain("Sell surplus");
  d.restore({ ...d.state(), cycle: 60 });
  expect(step()).toContain("Sell Food in Goods now");
  d.trade(Resource.Food, 6, "sale");
  expect(step()).toContain("paid shifts");
});

test("Charter makes the last market and relief cutoff inclusive", () => {
  const { district: d, inventory, step } = start("commons");
  const c = inventory.circulation;
  const residents = c.state().residents.map((r) => ({ ...r, prosperity: 66 }));
  c.update({ residents, relief: 120 });
  d.restore({ ...d.state(), cycle: 119, council: { ...d.state().council, wins: 2 } });
  expect(step()).toContain("Share food again on cycle 120");
  c.update({ relief: 121 });
  expect(step()).toContain("market day on cycle 120");
  expect(step()).not.toContain("121");
  d.restore({ ...d.state(), cycle: 120 });
  expect(step()).toContain("last market has closed");
  c.update({ relief: 120 });
  inventory.addResource(Resource.Food, 6);
  expect(step()).toContain("Share 6 food");
  d.residents.relief();
  expect(d.state().campaign.finish).toBe(120);
});
