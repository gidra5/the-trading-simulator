import { afterEach, expect, test } from "vitest";
import { accounts } from "../src/economy/circulation";
import { plans } from "../src/economy/district";
import { Resource } from "../src/economy/inventory";
import { ProgressionNode } from "../src/progression/data";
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

test("Skilled hands and a partnership raise wages without spending cash", () => {
  start();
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
  progression.grant(ProgressionNode.Negotiation);
  const trained = office.pay("papers");
  office.reply(Handwork, "partner");
  expect(office.pay("papers")).toBeCloseTo(trained * 1.25, 2);
  const file = structuredClone(snapshot());
  expect(validSave({ ...file, format: saveFormat }, snapshot())).toBe(true);
  resetProgress();
  restore(file);
  expect(district.state().work.deals.Handwork).toBe("partner");
  const wallet = cash();
  const employers = inventory.circulation.balance("employers");
  progression.grant(ProgressionNode.Duty);
  office.clock("papers");
  office.tick();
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

test("building previews match the blueprint total from the first building", () => {
  start();
  inventory.addResource(Resource.Money, 200);
  progression.grant(ProgressionNode.Blueprints);
  let total = 0;
  for (const [i, kind] of [
    [274, "farm"],
    [275, "mill"],
    [276, "farm"],
  ] as const) {
    const preview = district.cost(kind, "riverside");
    expect(preview).toBe(plans[kind].cost);
    total += preview;
    district.sketch(i, kind);
    expect(district.pricePlan()).toBe(total);
  }
  const before = cash();
  district.construct();
  expect(cash()).toBe(before - total);
  reconcile();
});

test("upgrade previews match the payment and salvage uses the actual investment", () => {
  start();
  inventory.addResource(Resource.Money, 200);
  progression.grant(ProgressionNode.Renovations);
  district.build(274, "farm");
  const plot = () => district.state().plots[274];
  const upgrade = district.upgradeCost(plot(), 274);
  const before = cash();
  district.manage(274, "upgrade");
  expect(cash()).toBe(before - upgrade);
  const invested = plans.farm.cost + upgrade;
  expect(plot().paid).toBe(invested);
  reconcile();
  district.manage(274, "remove");
  expect(cash()).toBe(before - upgrade + Math.floor(invested * 0.65));
  reconcile();
});
