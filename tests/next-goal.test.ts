import { batch, createRoot, createSignal } from "solid-js";
import { afterEach, expect, test } from "vitest";
import { createCareerJourney } from "../src/components/game/careerJourney";
import { formatMoney } from "../src/components/game/format";
import type { Tab } from "../src/components/game/Header";
import { nextGoal } from "../src/components/game/nextGoal";
import { challenges } from "../src/economy/campaign";
import { cycleMs, type DistrictSnapshot } from "../src/economy/district";
import { Resource } from "../src/economy/inventory";
import { Need } from "../src/economy/needs";
import { t } from "../src/i18n/game";
import { ProgressionMetric as M, ProgressionNode as N, seedKitPrice } from "../src/progression/data";
import { actor, district, economy, resetProgress } from "../src/routes/game/state";

const { train } = economy;
const { addMetric, scheduler, advanceFrontier } = actor.progression;
const { addResource, circulation } = actor.inventory;
const { state } = district;
const update = (patch: Partial<DistrictSnapshot>) => district.restore({ ...state(), ...patch });
const order = { town: "orchard" as const, cargo: { Food: 3 }, reward: 55, due: 0 };
let dispose: () => void;

function session(...skills: N[]) {
  district.found("classic", "Jan");
  skills.forEach(train);
  return createRoot((stop) => {
    dispose = stop;
    const [active, go] = createSignal<Tab>("work");
    const journey = createCareerJourney(active, go);
    return { journey, goal: () => nextGoal(journey) };
  });
}
afterEach(() => {
  dispose();
  resetProgress();
});

test("settling shields non-Calm needs while Calm below 35% offers an immediate break", () => {
  const { goal } = session(N.Handwork);
  addMetric(M.Handwork, 120);
  actor.needs.consumeNeed(Need.Food, 70);
  expect(goal()?.action?.kind).toBe("skill");
  actor.needs.consumeNeed(Need.Stress, 66);
  expect(goal()).toEqual({
    title: "Restore Calm · 34%",
    motivation: t("focus.why.recover"),
    tone: "urgent",
    action: { kind: "break", label: t("ops.action.Stress") },
  });
  update({ orientation: 20 });
  expect(goal()).toMatchObject({ title: "Restore Food · 30%", action: { kind: "tab", tab: "life" } });
  actor.needs.fulfillNeed(Need.Food, 5);
  actor.needs.fulfillNeed(Need.Stress, 1);
  expect(goal()?.action?.kind).toBe("skill");
});

test("an available plan wins over the frontier before automatic enrollment, then Learn takes the first ready skill", () => {
  const { goal } = session(N.Handwork);
  scheduler.scheduleFirst(N.Duty);
  batch(() => {
    addMetric(M.Handwork, 180);
    expect(goal()?.action).toMatchObject({ kind: "skill", node: N.Duty });
  });
  expect(goal()).toEqual({
    title: t("ops.enroll", { title: t("progression.node.title.Freight") }),
    motivation: t("progression.node.description.Freight"),
    tone: "ready",
    action: { kind: "skill", node: N.Freight, label: t("city.learn") },
  });
  advanceFrontier(N.Freight);
  expect(goal()?.action?.kind).not.toBe("skill");
});

test("a disclosure hearing follows low vitals and ready skills but outranks unread letters until settled", () => {
  const { goal } = session(N.Directors);
  update({
    cycle: 6,
    finance: {
      ...state().finance,
      bulletin: {
        borough: "riverside",
        phase: "hearing",
        news: "award",
        release: 6,
        entry: 150,
        close: 174,
        standing: 0,
      },
    },
  });
  actor.needs.consumeNeed(Need.Stress, 66);
  expect(goal()?.action?.kind).toBe("break");
  actor.needs.fulfillNeed(Need.Stress, 66);
  addMetric(M.Handwork, 180);
  expect(goal()?.action).toMatchObject({ kind: "skill", node: N.Duty });
  advanceFrontier(N.Duty);
  expect(goal()).toEqual({
    title: t("bulletin.phase.hearing"),
    motivation: t("focus.why.disclosure"),
    tone: "urgent",
    action: { kind: "tab", tab: "invest", label: t("tabs.invest") },
  });
  district.bank.disclosures.answer(state().finance.bulletin!, "confess");
  expect(goal()?.action).toMatchObject({ kind: "tab", tab: "work", label: t("work.read") });
});

test("an unread letter follows ready skills and precedes City actions until answered", () => {
  const { goal } = session(N.Negotiation, N.Entrepreneur, N.Crisis);
  update({ civicEvent: { ...state().civicEvent, active: "railStrike" } });
  addMetric(M.Handwork, 180);
  expect(goal()?.action).toMatchObject({ kind: "skill", node: N.Duty });
  advanceFrontier(N.Duty);
  expect(goal()).toMatchObject({
    title: t("work.letter", { name: t("mail.from.Handwork") }),
    motivation: t("focus.why.letter"),
    tone: "ready",
    action: { kind: "tab", tab: "work", label: t("work.read") },
  });
  economy.office.reply(N.Handwork, "partner");
  expect(goal()?.tone).toBe("urgent");
});

test("the City prioritizes crisis, permanent specialty, freight and then a funded landmark", () => {
  const { goal } = session(N.Crisis, N.Charters, N.CityPlanning);
  const city = state();
  update({
    deliveries: 4,
    civicEvent: { ...city.civicEvent, active: "railStrike" },
    contracts: [order],
    metro: { ...city.metro, open: ["riverside", "foundry"], sites: { ...city.metro.sites, foundry: { Tools: 2 } } },
  });
  addResource(Resource.Food, 3);
  addResource(Resource.Tools, 1);
  expect(goal()).toMatchObject({
    title: t("civic.railStrike"),
    tone: "urgent",
    action: { tab: "economy", desk: "wire" },
  });
  update({ civicEvent: city.civicEvent });
  expect(goal()).toMatchObject({ title: t("city.charter"), tone: "ready", action: { desk: "freight" } });
  district.choose("maker");
  expect(goal()?.action).toMatchObject({ kind: "dispatch", contract: order });
  district.dispatch(order);
  expect(goal()).toMatchObject({
    title: t("borough.landmark.foundry"),
    motivation: t("focus.why.landmark"),
    action: { tab: "economy", desk: "works", borough: "foundry" },
  });
});

test("freight previews match the amount paid, including the streak cap, expiry and citywide rate", () => {
  const { goal } = session(N.Entrepreneur);
  const { metro } = state();
  update({
    cycle: 6,
    lastDispatch: 0,
    streak: 5,
    contracts: [order],
    metro: { ...metro, ordinances: { ...metro.ordinances, riverside: "commerce" } },
  });
  addResource(Resource.Food, 3);
  expect(goal()?.title).toBe("Deliver to Union Station · $83.00");
  update({ cycle: 7 });
  const ready = goal()!;
  expect(ready.title).toBe("Deliver to Union Station · $59.00");
  expect(ready.action).toMatchObject({ kind: "dispatch", label: t("city.ship") });
  district.dispatch(order);
  expect(actor.inventory.resources().Money).toBe(59);
});

test("a closable auction beats a wholesale surge and uses the latest bid", () => {
  const { goal } = session(N.Auctions);
  addResource(Resource.Tools, 5);
  addResource(Resource.Commodities, 12);
  district.auction.list("radio", false, false);
  addResource(district.event().good, 2);
  expect(goal()?.action).toMatchObject({ goodsView: "wholesale" });
  district.advance(4 * cycleMs);
  expect(goal()).toMatchObject({
    title: t("hall.accept", { price: formatMoney(state().auction.live!.bids.at(-1)!.amount) }),
    motivation: t("focus.why.auction"),
    tone: "ready",
    action: { kind: "tab", tab: "goods", goodsView: "hall" },
  });
  district.auction.close();
  expect(goal()?.action).toMatchObject({ goodsView: "wholesale" });
});

test("the +65% surge needs a complete unit in stock and a buyer who can cover the quote", () => {
  const { goal } = session(N.Wholesale);
  scheduler.scheduleFirst(N.Duty);
  const good = district.event().good;
  addResource(good, 0.9);
  expect(goal()?.tone).toBe("guide");
  addResource(good, 2);
  const price = district.quoteTrade(good, 1, "sale").price;
  circulation.transfer("wholesale", "bank", circulation.balance("wholesale"));
  circulation.transfer("bank", "wholesale", price);
  expect(goal()).toMatchObject({
    title: t("focus.surge", { item: t(`resource.${good}`), count: 2 }),
    motivation: t("focus.why.surge"),
    tone: "ready",
    action: { tab: "goods", goodsView: "wholesale" },
  });
  circulation.transfer("wholesale", "bank", 0.01);
  expect(goal()?.tone).toBe("guide");
});

test("a queued plan follows its first unmet metric and routes to Wholesale or the Institute", () => {
  const { goal } = session(N.Science, N.Wholesale);
  scheduler.scheduleFirst(N.Entrepreneur);
  expect(goal()?.title).toContain("8");
  addMetric(M.Sales, 8);
  expect(goal()).toMatchObject({
    title: expect.stringContaining(t("planner.task.Turnover")),
    motivation: t("progression.node.description.Entrepreneur"),
    tone: "guide",
    action: { tab: "goods", goodsView: "wholesale" },
  });
  scheduler.scheduleFirst(N.ResearchPlan);
  expect(goal()?.action).toMatchObject({ kind: "school" });
});

test("the plan leads to income until the apprenticeship can be paid in Career", () => {
  const { goal } = session(N.Handwork);
  scheduler.scheduleFirst(N.Crafting);
  expect(goal()?.action).toMatchObject({ tab: "work" });
  addResource(Resource.Money, seedKitPrice);
  expect(goal()?.action).toMatchObject({ kind: "openSkill", node: N.Crafting });
});

test("the classic City guide follows the same build, freight, expansion and landmark milestones as the hint", () => {
  const { goal } = session(N.Entrepreneur);
  const step = (id: "build" | "first" | "second" | "borough" | "tower" | "landmarks") => {
    expect(goal()).toMatchObject({
      title: t(`journey.step.${id}`, { deliveries: state().deliveries, stage: state().stage, landmarks: 1 }),
      motivation: t(`focus.why.city.${id}`),
      tone: "guide",
      action: { tab: "economy", desk: id === "tower" || id === "landmarks" ? "works" : "freight" },
    });
  };
  step("build");
  addResource(Resource.Money, 40);
  district.build(274, "mill");
  train(N.LocalHiring);
  train(N.Roads);
  step("first");
  update({ deliveries: 1 });
  step("second");
  train(N.Charters);
  train(N.CityPlanning);
  update({ deliveries: 2, charter: "maker" });
  step("borough");
  update({ deliveries: 4 });
  step("tower");
  expect(goal()?.action).toMatchObject({ tab: "economy", desk: "works", borough: "riverside" });
  update({ stage: 3, metro: { ...state().metro, open: ["riverside", "foundry"] } });
  district.setWork({ ...state().work, deals: { Entrepreneur: "cash" } });
  step("landmarks");
  expect(goal()?.action).toMatchObject({ tab: "economy", desk: "works", borough: "foundry" });
  update({ metro: { ...state().metro, levels: { foundry: 3, uptown: 3, heights: 3 } } });
  expect(goal()?.motivation).not.toBe(t("focus.why.city.landmarks"));
});

test("unplanned Engineering and Workshop goals carry their bench craft target", () => {
  const { journey, goal } = session(N.Engineering, N.Auctions);
  journey.pick(N.Engineering);
  expect(goal()?.action).toMatchObject({ tab: "crafting", craft: N.Engineering });
});

test("career guidance tracks the selected path and routes study to the Institute", () => {
  const { journey, goal } = session(N.Handwork, N.Science);
  expect(goal()).toMatchObject({
    title: journey.step(N.Handwork).next!.hint,
    motivation: t("focus.why.career.Handwork"),
    action: { tab: "work" },
  });
  journey.pick(N.Science);
  expect(goal()).toMatchObject({
    title: journey.step(N.Science).next!.hint,
    motivation: t("focus.why.career.Science"),
    action: { kind: "school" },
  });
});

test("a grower without a career path sees the first frontier skill and progress", () => {
  const { goal } = session(N.Crafting);
  addResource(Resource.Food, 6);
  expect(goal()).toMatchObject({
    title: expect.stringContaining("6/30"),
    motivation: t("progression.node.description.Handwork"),
    action: { tab: "crafting" },
  });
});

test.each(["rush", "winter", "freeport", "commons"] as const)(
  "%s owns the goal through its final playable cycle",
  (mode) => {
    const { goal } = session(N.Handwork);
    district.found(mode, "Jan");
    update({ orientation: 20, cycle: challenges[mode].cycles });
    actor.needs.consumeNeed(Need.Stress, 80);
    expect(goal()).toBeNull();
    update({ campaign: { ...state().campaign, finish: state().cycle } });
    expect(goal()?.action).toMatchObject({ kind: "break" });
  },
);
