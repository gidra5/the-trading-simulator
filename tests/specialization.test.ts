import { afterEach, expect, test } from "vitest";
import { accounts } from "../src/economy/circulation";
import { plans } from "../src/economy/district";
import { Resource } from "../src/economy/inventory";
import { masteryCost } from "../src/economy/knowledge";
import { careerPaths, ProgressionMetric, ProgressionNode } from "../src/progression/data";
import { saveFormat, validSave } from "../src/routes/game/saveFormat";
import { actor, district, economy, resetProgress, restore, snapshot } from "../src/routes/game/state";

const { inventory, progression } = actor;
const { office } = economy;
const { Handwork, HandworkProficiency, PersonalDevelopment, Trading, Entrepreneur, Science } = ProgressionNode;
const cash = () => inventory.resources().Money;
const reconcile = () => {
  const { held, issued } = accounts(
    inventory.circulation.state(),
    district.state(),
    cash(),
    actor.account.portfolio().Money,
  );
  expect(held).toBeCloseTo(issued, 6);
};
function start() {
  district.found("classic", "Ella");
  progression.grant(Handwork);
  for (let i = 0; i < 30; i++) office.shift("papers");
  reconcile();
}

afterEach(resetProgress);

test("training and mastering Handwork raise wages without spending cash", () => {
  start();
  progression.grant(Handwork);
  inventory.addResource(Resource.Money, 100);
  const first = structuredClone(snapshot());
  const base = office.pay("papers");
  progression.grant(PersonalDevelopment);
  const remaining = cash();
  progression.grant(Entrepreneur);
  progression.grant(Science);
  const generalist = office.pay("papers");
  expect(generalist).toBeGreaterThan(base);
  reconcile();

  restore(first);
  progression.grant(HandworkProficiency);
  expect(office.pay("papers")).toBeGreaterThan(generalist);
  expect(cash()).toBe(remaining);
  progression.grant(ProgressionNode.Mentoring);
  office.reply(Handwork, "partner");
  district.study(masteryCost - district.academy().points);
  const trained = office.pay("papers");
  district.specialize(Handwork, "specialist");
  expect(district.academy().points).toBe(0);
  expect(office.pay("papers")).toBeCloseTo(trained * 1.5, 2);
  const file = structuredClone(snapshot());
  expect(validSave({ ...file, format: saveFormat }, snapshot())).toBe(true);
  resetProgress();
  restore(file);
  expect(district.academy().mastery.Handwork).toBe("specialist");
  const wallet = cash();
  const employers = inventory.circulation.balance("employers");
  office.shift("papers");
  expect(cash() - wallet).toBeCloseTo(office.pay("papers"));
  expect(employers - inventory.circulation.balance("employers")).toBeCloseTo(cash() - wallet);
  reconcile();
});

test("a distant trading goal orders shared prerequisites once without spending cash", () => {
  start();
  const wallet = cash();
  progression.scheduler.toggle(ProgressionNode.LiquidationJournaling);
  const plan = progression.scheduler.nodes();
  expect(plan.filter((n) => n === ProgressionNode.Wholesale)).toHaveLength(1);
  expect(plan.indexOf(Trading)).toBeLessThan(plan.indexOf(ProgressionNode.TradingAdvanced));
  expect(plan.indexOf(ProgressionNode.Investment)).toBeLessThan(plan.indexOf(ProgressionNode.TradingLeverage));
  expect(cash()).toBe(wallet);
  reconcile();
});

function becomeContractor() {
  [ProgressionNode.Mentoring, ProgressionNode.Blueprints, ProgressionNode.Renovations].forEach(progression.grant);
  district.setWork({ ...district.state().work, deals: { Entrepreneur: "cash" } });
  district.study(masteryCost);
  district.specialize(Entrepreneur, "specialist");
}

test("contractor previews match the blueprint total after the free first building", () => {
  start();
  inventory.addResource(Resource.Money, 200);
  progression.grant(Entrepreneur);
  becomeContractor();
  district.sketch(274, "farm");
  expect(district.pricePlan()).toBe(0);
  let total = 0;
  for (const [i, kind] of [
    [275, "mill"],
    [276, "farm"],
  ] as const) {
    const preview = district.buildPrice(kind, "riverside");
    expect(preview).toBe(Math.ceil(plans[kind].cost * 0.8));
    total += preview;
    district.sketch(i, kind);
    expect(district.pricePlan()).toBe(total);
  }
  const before = cash();
  district.construct();
  expect(cash()).toBe(before - total);
  reconcile();
});

test("a contractor's discount carries through to upgrades and salvage uses the actual investment", () => {
  start();
  inventory.addResource(Resource.Money, 200);
  progression.grant(Entrepreneur);
  district.build(274, "farm");
  const plot = () => district.state().plots[274];
  const regular = district.upgradeCost(plot(), 274);
  becomeContractor();
  const discounted = district.upgradeCost(plot(), 274);
  expect(discounted).toBeLessThan(regular);
  const before = cash();
  district.manage(274, "upgrade");
  expect(cash()).toBe(before - discounted);
  expect(plot().paid).toBe(discounted);
  reconcile();
  district.manage(274, "remove");
  expect(cash()).toBe(before - discounted + Math.floor(discounted * 0.65));
  reconcile();
});
