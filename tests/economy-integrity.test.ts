import { createRoot, createSignal } from "solid-js";
import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import { createAttention } from "../src/components/game/attention";
import { createCareerJourney } from "../src/components/game/careerJourney";
import type { Tab } from "../src/components/game/Header";
import { nextGoal } from "../src/components/game/nextGoal";
import { accounts } from "../src/economy/circulation";
import { opening } from "../src/economy/editions";
import { validInvestment } from "../src/economy/finance";
import { Resource } from "../src/economy/inventory";
import { Need } from "../src/economy/needs";
import type { Instruction } from "../src/economy/tradeDesk";
import { t } from "../src/i18n/game";
import { applyCommand, type Command } from "../src/partners/commands";
import { ProgressionNode as N } from "../src/progression/data";
import { saveFormat, validSave } from "../src/routes/game/saveFormat";
import { actor, district, economy, game, resetProgress, settings } from "../src/routes/game/state";

const { inventory, needs } = actor;
const { addResource, circulation, resources } = inventory;
const { office, train } = economy;
const { story } = office;
const { bank, fabrication, state } = district;
const { Money, Food } = Resource;

afterEach(() => {
  vi.restoreAllMocks();
  resetProgress();
});

function openNightLine() {
  district.found("classic", "Cam");
  train(N.Story);
  district.restore({ ...state(), orientation: 20 });
  story.tick();
}

test("a completed Night Line assignment stays claimable without a Work badge or goal until the bank can pay", () => {
  openNightLine();
  story.accept("papers");
  const { target, prize } = story.terms("papers");
  for (let i = 0; i < target; i++) office.shift("papers");
  story.tick();
  const secured = story.story();
  expect(secured.active?.secured).toBe(true);
  const { attention, goal } = createRoot((dispose) => {
    onTestFinished(dispose);
    const [active, go] = createSignal<Tab>("work");
    const journey = createCareerJourney(active, go);
    return { attention: createAttention(() => ["work"], journey), goal: () => nextGoal(journey) };
  });
  const cash = resources().Money;
  circulation.transfer("bank", "industry", circulation.balance("bank") - prize + 1);
  story.signOff();
  expect(story.story()).toBe(secured);
  expect(resources().Money).toBe(cash);
  expect(story.canSignOff()).toBe(false);
  expect(attention("work")).toBeNull();
  expect(goal()?.motivation).not.toBe(t("focus.why.story"));

  circulation.transfer("industry", "bank", 1);
  expect(story.canSignOff()).toBe(true);
  expect(attention("work")?.reason).toBe(t("night.secured"));
  expect(goal()?.motivation).toBe(t("focus.why.story"));
  story.signOff();
  story.signOff();
  expect(story.story()).toMatchObject({ active: null, finished: ["local"] });
  expect(resources().Money).toBeCloseTo(cash + prize);
  expect(circulation.balance("bank")).toBe(0);
});

test("relief waits for the full $5 before granting a meal or using up the offer", () => {
  needs.consumeNeed(Need.Food, 75);
  needs.consumeNeed(Need.Stress, 50);
  openNightLine();
  const before = needs.needs();
  circulation.transfer("bank", "industry", circulation.balance("bank") - 4);
  story.aid();
  expect(story.story().aided).toBe(false);
  expect(story.canAid()).toBe(false);
  expect(needs.needs()).toBe(before);
  expect(resources().Money).toBe(0);
  circulation.transfer("industry", "bank", 1);
  expect(story.canAid()).toBe(true);
  vi.spyOn(inventory, "addResource").mockReturnValueOnce(false);
  story.aid();
  expect(story.canAid()).toBe(true);
  expect(needs.needs()).toBe(before);
  story.aid();
  story.aid();
  expect(story.story().aided).toBe(true);
  expect(resources().Money).toBe(5);
  expect(needs.needs()).toMatchObject({ Food: 50, Stress: 65 });
});

test.each(["future", "disclosure"])("a settled Builder %s saves during cycle zero", (action) => {
  const shape = game.snapshot();
  settings.setSeed(17);
  district.found("builder", "Cam");
  // A fresh city normally gets its first listed firm on the next cycle.
  const neighbors = structuredClone(state().neighbors);
  neighbors.firms.riverside.active = true;
  district.restore({ ...state(), neighbors });
  if (action === "future") {
    bank.openFuture("riverside", "long");
    const [future] = state().finance.futures;
    expect(validInvestment({ ...state().finance, futures: [{ ...future, due: 0 }] })).toBe(false);
    bank.closeFuture(future.id);
    expect(state().finance.lastFuture).toMatchObject({ id: future.id, due: 0 });
  } else {
    bank.disclosures.open();
    const sealed = state().finance.bulletin!;
    expect(validInvestment({ ...state().finance, bulletin: { ...sealed, release: 0 } })).toBe(false);
    bank.disclosures.answer(sealed, "publish");
    expect(state().finance.bulletin).toMatchObject({ phase: "disclosed", release: 0 });
  }
  const { issued, held } = accounts(circulation.state(), state(), resources().Money, 0);
  expect(held).toBeCloseTo(issued, 6);
  expect(validSave({ ...game.snapshot(), format: saveFormat }, shape)).toBe(true);
});

test("tax and shareholder totals only count money collected from the wallet", () => {
  const { finance } = state();
  district.restore({ ...state(), finance: { ...finance, listed: true, policy: "housing" } });
  addResource(Money, 17);
  bank.settle(100);
  expect(state().finance).toMatchObject({ taxes: 0, shareholderPayments: 0 });
  expect(district.council.budget(state().council.code).receipts.bank).toBe(0);
  expect(state().ledger).toHaveLength(0);
  expect(resources().Money).toBe(17);
  addResource(Money, 1);
  bank.settle(100);
  expect(state().finance).toMatchObject({ taxes: 6, shareholderPayments: 12 });
  expect(district.council.budget(state().council.code).receipts.bank).toBe(6);
  expect(state().ledger[0]).toMatchObject({ kind: "tax", amount: -18 });
  expect(resources().Money).toBe(0);
});

function stockWorkshop() {
  train(N.Editions);
  const bread = { units: 6, grade: 100, made: 3 };
  const herbs = { units: 2, grade: 100, made: 1 };
  district.restore({ ...state(), fabrication: { ...fabrication.bench(), lots: { bread, herbs }, revenue: 2000 } });
}

// A transfer can still be refused after a successful quote. Exercise both
// the normal balance check and the result of the transfer itself.
function checkWholesale(action: () => void) {
  const before = state();
  circulation.transfer("wholesale", "bank", circulation.balance("wholesale"));
  action();
  expect(state()).toBe(before);
  circulation.transfer("bank", "wholesale", 100);
  const payment = vi.spyOn(inventory, "transferCash").mockReturnValueOnce(false);
  action();
  expect(payment).toHaveBeenCalledOnce();
  expect(state()).toBe(before);
  expect(resources().Money).toBe(0);
  action();
}

test("selling the last lot waits for wholesale settlement and keeps the original quote", () => {
  stockWorkshop();
  const amount = 6 * fabrication.price("bread");
  checkWholesale(() => fabrication.sell("bread", 6));
  expect(fabrication.lot("bread").units).toBe(0);
  expect(fabrication.bench()).toMatchObject({ sold: 6, revenue: 2000 + amount });
  expect(resources().Money).toBe(amount);
});

test("a commission consumes both lots and advances the mission only after payment", () => {
  stockWorkshop();
  const amount = fabrication.commission().pay;
  checkWholesale(fabrication.deliver);
  expect(fabrication.bench()).toMatchObject({
    lots: { bread: { units: 0 }, herbs: { units: 0 } },
    sold: 8,
    revenue: 2000 + amount,
    missions: { completed: 1 },
  });
  expect(resources().Money).toBe(amount);
});

test("an unpaid ad leaves all stock available to launch the same edition later", () => {
  stockWorkshop();
  const { preview, quote, launch, brand } = fabrication.editions;
  const { cost } = quote(preview("bread", "press"));
  const before = state();
  launch("bread", "press");
  expect(state()).toBe(before);
  addResource(Money, cost);
  const payment = vi.spyOn(inventory, "transferCash").mockReturnValueOnce(false);
  launch("bread", "press");
  expect(payment).toHaveBeenCalledWith("employers", -cost);
  expect(state()).toBe(before);
  expect(resources().Money).toBe(cost);
  launch("bread", "press");
  expect(brand()).toMatchObject({ serial: 1, current: { item: "bread" } });
  expect(fabrication.lot("bread").units).toBe(0);
  expect(resources().Money).toBe(0);
});

test("the last edition visit waits for wholesale payment before clearing unsold stock", () => {
  const current = { ...opening("bread", "window", 100, 8, 0), visits: 5 };
  const brand = { ...fabrication.editions.brand(), current, serial: 1 };
  district.restore({ ...state(), cycle: 12, fabrication: { ...fabrication.bench(), brand } });
  checkWholesale(fabrication.tick);
  const closed = fabrication.editions.brand().current!;
  expect(fabrication.editions.quote(closed).closed).toBe(true);
  expect(closed.income).toBeGreaterThan(0);
  expect(fabrication.bench()).toMatchObject({ sold: 4, revenue: closed.income });
  expect(resources().Money).toBe(closed.income);
});

test("salvage pays every available whole dollar when industry cannot cover 65 percent", () => {
  settings.setSeed(17);
  train(N.Entrepreneur);
  addResource(Money, district.cost("farm", "riverside"));
  district.build(274, "farm");
  circulation.transfer("industry", "bank", circulation.balance("industry") - 7.75);
  district.manage(274, "remove");
  expect(state().plots[274]).toBeUndefined();
  expect(resources().Money).toBe(7);
  expect(circulation.balance("industry")).toBe(0.75);
  expect(state().ledger[0]).toMatchObject({ kind: "salvage", amount: 7 });
  expect(state().earned).toBe(0);
});

test("refused spending leaves jobs, construction and project cargo intact until a funded retry", () => {
  settings.setSeed(17);
  district.found("classic", "Cam");
  [N.Projects, N.Teaching, N.Automation, N.Renovations, N.CityPlanning, N.Charters, N.Foundries].forEach(train);
  addResource(Money, 5000);
  addResource(Resource.Engines, 2);
  addResource(Resource.Commodities, 21);
  addResource(Food, 12);
  district.restore({ ...state(), deliveries: 10 });
  district.register("City Works");
  district.hire("engineer");
  const payment = vi.spyOn(inventory, "transferCash");
  const retry = (action: () => void) => {
    const before = state();
    const stock = resources();
    payment.mockClear().mockReturnValueOnce(false);
    action();
    expect(payment).toHaveBeenCalledOnce();
    expect(state()).toBe(before);
    expect(resources()).toBe(stock);
    action();
    expect(resources().Money).toBeLessThan(stock.Money);
  };
  retry(() => district.crew.assign("agent"));
  retry(district.tutor);
  retry(() => district.bidFor("metro"));
  retry(() => district.pave(275));
  retry(() => district.build(274, "farm"));
  retry(() => district.manage(274, "upgrade"));
  retry(() => district.logistics.automate(274));
  retry(district.invest);
  retry(() => district.annex("foundry"));
  district.build(850, "forge");
  const { metro } = state();
  district.restore({ ...state(), metro: { ...metro, production: { ...metro.production, foundry: 220 } } });
  retry(() => district.fund("foundry"));
  expect(resources()).toMatchObject({ Engines: 0, Food: 0, Commodities: 0 });
});

test("dispatch does not consume freight, reserve a truck or record a delivery if the transfer fails", () => {
  train(N.Entrepreneur);
  const order = { town: "orchard" as const, cargo: { Food: 3 }, reward: 55, due: 0 };
  district.restore({ ...state(), contracts: [order] });
  addResource(Food, 3);
  const before = state();
  const funds = circulation.state();
  vi.spyOn(inventory, "transferCash").mockReturnValueOnce(false);
  district.dispatch(order);
  expect(state()).toBe(before);
  expect(circulation.state()).toBe(funds);
  expect(resources().Food).toBe(3);
  district.dispatch(order);
  expect(resources()).toMatchObject({ Money: 55, Food: 0 });
  expect(state()).toMatchObject({
    earned: 55,
    deliveries: 1,
    streak: 1,
    trucks: { orchard: 3 },
    relationships: { orchard: 1 },
  });
});

const order: Instruction = {
  give: Money,
  take: Food,
  units: 1,
  limit: 20,
  reserve: 0,
  signal: "always",
  watch: Food,
  threshold: 1,
  repeats: 2,
  interval: 3,
  lifetime: 30,
};

function replay(command: Command) {
  const name = command.group + "." + command.method;
  expect(applyCommand(game, command), name).toBe(true);
  expect.soft(applyCommand(game, structuredClone(command)), name).toBe(false);
}

test("the host accepts changes but declines duplicate settings, plans and orders", () => {
  settings.setSeed(17);
  district.found("builder", "Cam");
  bank.save(5);
  office.household.move("room");
  district.build(274, "farm");
  district.build(275, "clinic");
  district.build(276, "depot");
  district.sketch(277, "mill");
  district.sketch(278, "farm");
  district.auction.desk.place(order, null);
  district.auction.desk.place(order, null);

  replay({ group: "bank", method: "renew", args: [true] });
  replay({ group: "household", method: "enable", args: [false] });
  replay({ group: "residents", method: "post", args: [Food, 6] });
  replay({ group: "residents", method: "craftRetail", args: [true] });
  replay({ group: "logistics", method: "connect", args: [274, 275] });
  replay({ group: "desk", method: "first", args: [2] });
  replay({ group: "district", method: "unplan", args: [277] });
  replay({ group: "district", method: "discard", args: [] });
  replay({ group: "district", method: "setCap", args: [274, 20] });
  replay({ group: "district", method: "setRoute", args: [Food, { reserve: 3, floor: 2 }] });
  replay({ group: "district", method: "bookmark", args: [274, " Farm "] });
  replay({ group: "district", method: "planResearch", args: ["automation"] });
});

test("clearing absent data and repeating a shift or an identical ticket edit are no-ops", () => {
  settings.setSeed(17);
  district.found("builder", "Cam");
  district.build(274, "farm");
  district.build(275, "depot");
  district.logistics.connect(274, 275);
  district.setRoute(Food, { reserve: 2, floor: 3 });
  district.bookmark(274, "Farm");
  district.planResearch("automation");
  district.auction.desk.place(order, null);
  replay({ group: "logistics", method: "connect", args: [274, null] });
  replay({ group: "district", method: "setRoute", args: [Food, null] });
  replay({ group: "district", method: "bookmark", args: [274, null] });
  replay({ group: "district", method: "planResearch", args: [null] });
  replay({ group: "office", method: "clock", args: ["papers"] });
  replay({ group: "desk", method: "place", args: [{ ...order, units: 2 }, 1] });
  expect.soft(applyCommand(game, { group: "district", method: "construct", args: [] })).toBe(false);
});

test("the host rejects a skill queue edit when prerequisites keep the same order", () => {
  train(N.Handwork);
  replay({ group: "scheduler", method: "scheduleFirst", args: [N.Entrepreneur] });
  replay({ group: "scheduler", method: "scheduleLast", args: [N.Duty] });
  expect(actor.progression.scheduler.nodes()).toEqual([N.Wholesale, N.Entrepreneur, N.Duty]);
  for (const method of ["move", "reorder"]) {
    const args = method === "move" ? [N.Entrepreneur, -1] : [1, 0];
    expect.soft(applyCommand(game, { group: "scheduler", method, args }), method).toBe(false);
  }
});

test("toggling a missing order leaves the district snapshot untouched", () => {
  train(N.TradeDesk);
  district.auction.desk.place(order, null);
  const before = state();
  district.auction.desk.toggle(999);
  expect(state()).toBe(before);
});

test("desk.place still accepts next-cycle refreshes and paused-order resumes while rejecting untouched same-cycle edits", () => {
  train(N.TradeDesk);
  const rule = {
    give: Resource.Food,
    take: Resource.Money,
    units: 1,
    limit: 1,
    reserve: 0,
    signal: "always" as const,
    watch: Resource.Food,
    threshold: 0,
    repeats: 3,
    interval: 2,
    lifetime: 20,
  };
  expect(applyCommand(game, { group: "desk", method: "place", args: [rule, null] })).toBe(true);
  expect(applyCommand(game, { group: "desk", method: "place", args: [rule, 1] })).toBe(false);
  expect(applyCommand(game, { group: "desk", method: "toggle", args: [1] })).toBe(true);
  expect(applyCommand(game, { group: "desk", method: "place", args: [rule, 1] })).toBe(true);
  expect(district.state().auction.book.orders[0].active).toBe(true);
  district.restore({ ...district.state(), cycle: district.state().cycle + 1 });
  expect(applyCommand(game, { group: "desk", method: "place", args: [rule, 1] })).toBe(true);
  expect(district.state().auction.book.orders[0].expires).toBe(district.state().cycle + 20);
});
