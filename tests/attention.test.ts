import { createRoot, createSignal } from "solid-js";
import { afterEach, expect, test, vi } from "vitest";
import {
  combineAttention,
  createAttention,
  featuredResearch,
  otherReadyLandmark,
  readySeminars,
  subviewAttention,
} from "../src/components/game/attention";
import { createCareerJourney } from "../src/components/game/careerJourney";
import type { CompanyDesk } from "../src/components/game/Company";
import { createFocus } from "../src/components/game/FocusCard";
import type { GoodsView } from "../src/components/game/Goods";
import type { Tab } from "../src/components/game/Header";
import type { CityDesk } from "../src/components/game/nextGoal";
import { cycleMs } from "../src/economy/district";
import { opening } from "../src/economy/editions";
import { projectGoal } from "../src/economy/household";
import { masteryCost } from "../src/economy/knowledge";
import { Resource } from "../src/economy/inventory";
import { Need } from "../src/economy/needs";
import { t } from "../src/i18n/game";
import { online } from "../src/partners/online";
import { ProgressionMetric as M, ProgressionNode as N } from "../src/progression/data";
import { actor, district, economy, resetProgress, settings } from "../src/routes/game/state";

vi.mock("lucide-solid", () => ({}));

const { train, office } = economy;
let dispose: () => void;
function session(...tabs: Tab[]) {
  district.found("classic", "Jan");
  train(N.Handwork);
  return createRoot((stop) => {
    dispose = stop;
    const [active, go] = createSignal<Tab>("work");
    const [unlocked, unlock] = createSignal(tabs);
    return { attention: createAttention(unlocked, createCareerJourney(active, go)), unlock };
  });
}
afterEach(() => {
  vi.restoreAllMocks();
  dispose();
  settings.clearTriggeredAlerts();
  resetProgress();
});

test("only unlocked tabs report ready skills and the count follows learning", () => {
  const { attention, unlock } = session("work");
  actor.progression.addMetric(M.Handwork, 180);
  expect(attention("skills")).toBeNull();
  unlock(["work", "skills"]);
  expect(attention("skills")).toMatchObject({ tone: "ready", count: 2 });
  expect(subviewAttention.licenses()).toEqual(attention("skills"));
  actor.progression.advanceFrontier(N.Freight);
  expect(attention("skills")?.count).toBe(1);
  actor.progression.advanceFrontier(N.Duty);
  expect(attention("skills")).toBeNull();
});

test("only the Career catalogue takes Learn out of the focus card", () => {
  district.found("classic", "Jan");
  train(N.Mentoring);
  actor.progression.addMetric(M.Handwork, 180);
  const focus = createRoot((stop) => {
    dispose = stop;
    return createFocus({
      journey: createCareerJourney(...createSignal<Tab>("skills")),
      desk: createSignal<CityDesk>("freight"),
      goodsView: createSignal<GoodsView>("wholesale"),
      companyView: createSignal<CompanyDesk>("crew"),
      selectedSite: () => null,
      workshopView: () => "hand",
      engineeringBench: () => false,
      onInspect: vi.fn(),
      onLearn: vi.fn(),
      onRest: vi.fn(),
      onCraft: vi.fn(),
    });
  });
  expect(focus.goal()?.action).toMatchObject({ kind: "skill", node: N.Duty });
  for (const view of ["school", "skills", "careerGraph"] as const) {
    focus.journey.setView(view);
    expect(focus.action()).toMatchObject({ kind: "skill", node: N.Duty });
    expect(focus.direct()).toBe(true);
  }
  focus.journey.setView("licenses");
  expect(focus.action()).toBeUndefined();
  expect(focus.direct()).toBe(false);
});

test("freight only lights up with dispatchable cargo and clears on delivery", () => {
  const { attention } = session("economy");
  train(N.Entrepreneur);
  const order = { town: "orchard" as const, cargo: { Food: 3 }, reward: 55, due: 0 };
  district.restore({ ...district.state(), contracts: [order] });
  expect(attention("economy")).toBeNull();
  actor.inventory.addResource(Resource.Food, 3);
  expect(attention("economy")).toMatchObject({ tone: "ready", count: 1 });
  district.dispatch(order);
  expect(attention("economy")).toBeNull();
});

test("the landmark shortcut skips the current borough and follows available materials", () => {
  const { attention } = session("economy");
  train(N.CityPlanning);
  const { metro } = district.state();
  district.restore({
    ...district.state(),
    metro: {
      ...metro,
      open: ["riverside", "foundry", "uptown"],
      sites: { ...metro.sites, foundry: { Tools: 1 }, uptown: { Food: 2 } },
    },
  });
  expect(otherReadyLandmark()).toBeUndefined();
  actor.inventory.addResource(Resource.Tools, 1);
  expect(otherReadyLandmark()).toBe("foundry");
  district.visit("foundry");
  expect(otherReadyLandmark()).toBeUndefined();
  expect(attention("economy")).toEqual({ tone: "ready", count: 1, reason: t("desk.build") });
  actor.inventory.addResource(Resource.Food, 1);
  expect(otherReadyLandmark()).toBe("uptown");
  district.fund("uptown");
  expect(otherReadyLandmark()).toBeUndefined();
  district.fund("foundry");
  expect(attention("economy")).toBeNull();
});

test.each([N.Outreach, N.Labor])("Households flags strikes only with Union access through %s", (skill) => {
  session("goods");
  actor.inventory.circulation.update({ strike: 0 });
  expect(subviewAttention.households()).toBeNull();
  train(N.Entrepreneur);
  expect(subviewAttention.households()).toBeNull();
  train(skill);
  expect(subviewAttention.households()).toEqual({ tone: "urgent", count: 1, reason: t("industry.strike") });
  actor.inventory.addResource(Resource.Money, district.residents.settlement());
  if (skill === N.Outreach) {
    district.residents.settleStrike();
    expect(subviewAttention.households()?.tone).toBe("urgent");
    train(N.Labor);
  }
  district.residents.settleStrike();
  expect(subviewAttention.households()).toBeNull();
});

test("settling protects vitals until Calm falls below 70, then the worst need sets the tone", () => {
  const { attention } = session("life");
  actor.needs.consumeNeed(Need.Food, 40);
  actor.needs.consumeNeed(Need.Stress, 30);
  expect(attention("life")).toBeNull();
  actor.needs.consumeNeed(Need.Stress, 35);
  expect(attention("life")).toMatchObject({ tone: "notice", count: 2 });
  actor.needs.consumeNeed(Need.Stress, 0.1);
  expect(attention("life")).toMatchObject({ tone: "urgent", count: 2 });
  actor.needs.fulfillNeed(Need.Stress, 40);
  district.restore({ ...district.state(), orientation: 20 });
  expect(attention("life")).toMatchObject({ tone: "notice", count: 1, reason: "Food" });
});

test("training Neighbors surfaces the first letter before any deliveries and clears it on reply", () => {
  const { attention } = session("neighbors");
  train(N.Neighbors);
  expect(attention("neighbors")).toBeNull();
  district.advance(cycleMs);
  expect(district.permits()).toBe(0);
  expect(attention("neighbors")).toEqual({ tone: "notice", count: 1, reason: "Read the note" });
  district.respond(district.state().neighbors.offer!, "pass");
  expect(attention("neighbors")).toBeNull();
});

test("a neighbor's letter and a career invitation disappear after replies", () => {
  const { attention } = session("work", "neighbors");
  train(N.Neighbors);
  train(N.Negotiation);
  actor.progression.addMetric(M.Handwork, 30);
  district.restore({ ...district.state(), deliveries: 3 });
  district.advance(cycleMs);
  expect(attention("neighbors")?.count).toBe(1);
  expect(attention("work")?.count).toBe(1);
  district.respond(district.state().neighbors.offer!, "pass");
  office.reply(N.Handwork, "partner");
  expect(attention("neighbors")).toBeNull();
  expect(attention("work")).toBeNull();
});

test("City Hall invites players to choose a pledge unless another player chairs the council", () => {
  const [chair, setChair] = createSignal<"red" | "blue" | null>(null);
  vi.spyOn(online, "seat").mockReturnValue("blue");
  vi.spyOn(online, "chair").mockImplementation(chair);
  const { attention } = session("government");
  train(N.Government);
  const ballot = { tone: "ready", count: 1, reason: t("council.pick") };
  expect(attention("government")).toEqual(ballot);
  setChair("red");
  expect(attention("government")).toBeNull();
  setChair("blue");
  expect(attention("government")).toEqual(ballot);
  district.council.stand("labor");
  expect(attention("government")).toEqual({ tone: "notice", count: 1, reason: t("council.guide.hearing") });
});

test("City Hall waits between hearings and announces the election", () => {
  const { attention } = session("government");
  train(N.Government);
  district.council.stand("labor");
  for (let round = 1; round <= 3; round++) {
    expect(attention("government")?.tone).toBe("notice");
    district.council.move("forum", 0);
    expect(attention("government")).toBeNull();
    district.advance(round * 3 * cycleMs);
  }
  expect(attention("government")).toEqual({ tone: "ready", count: 1, reason: t("council.count") });
  district.council.election();
  expect(attention("government")).toEqual({ tone: "ready", count: 1, reason: t("council.pick") });
});

test("only triggered alerts count, and All combines hidden counts with urgent needs first", () => {
  const { attention } = session("market", "life");
  train(N.PriceAlerts);
  settings.addPriceAlert("above", 1);
  expect(attention("market")).toBeNull();
  settings.checkPriceAlerts(2);
  expect(attention("market")?.count).toBe(1);
  actor.needs.consumeNeed(Need.Stress, 80);
  expect(combineAttention([attention("market"), attention("life"), null])).toMatchObject({ count: 2, tone: "urgent" });
  settings.clearTriggeredAlerts();
  expect(attention("market")).toBeNull();
});

test("Invest flags sealed reports and hearings only for directors and clears on settlement", () => {
  const { attention } = session("invest");
  train(N.Investment);
  actor.inventory.addResource(Resource.Money, 20);
  district.restore({
    ...district.state(),
    finance: {
      ...district.state().finance,
      bulletin: { borough: "riverside", phase: "sealed", news: "award", release: 6, entry: 0, close: 0, standing: 0 },
    },
  });
  const board = district.bank.disclosures;
  const file = () => district.state().finance.bulletin!;
  expect(attention("invest")).toBeNull();
  train(N.Directors);
  expect(attention("invest")).toEqual({ tone: "ready", count: 1, reason: t("bulletin.title") });
  board.answer(file(), "trade");
  expect(attention("invest")).toBeNull();
  district.advance(file().release * cycleMs);
  expect(attention("invest")).toEqual({ tone: "urgent", count: 1, reason: t("bulletin.phase.hearing") });
  board.answer(file(), "confess");
  expect(attention("invest")).toBeNull();
});

test("Crafting combines a closed edition and a stalled apprentice until both are handled", () => {
  const { attention } = session("crafting");
  const { fabrication } = district;
  const current = { ...opening("bread", "window", 100, 8, 0), visits: 6 };
  district.restore({
    ...district.state(),
    fabrication: {
      ...fabrication.bench(),
      revenue: 2000,
      brand: { ...fabrication.editions.brand(), serial: 1, current },
    },
  });
  expect(attention("crafting")).toBeNull();
  train(N.Editions);
  district.restore({
    ...district.state(),
    fabrication: {
      ...fabrication.bench(),
      revenue: 0,
      brand: { ...fabrication.editions.brand(), serial: 1, current },
    },
  });
  expect(attention("crafting")).toBeNull();
  district.restore({
    ...district.state(),
    fabrication: {
      ...fabrication.bench(),
      revenue: 2000,
      brand: { ...fabrication.editions.brand(), serial: 1, current },
    },
  });
  expect(attention("crafting")).toEqual({ tone: "ready", count: 1, reason: t("editions.archive") });
  train(N.Apprentices);
  district.register("City Works");
  district.hire("engineer");
  fabrication.assign("bread");
  expect(attention("crafting")).toMatchObject({ tone: "ready", count: 2 });
  expect(subviewAttention.bench()).toEqual(attention("crafting"));
  fabrication.editions.archive();
  expect(attention("crafting")).toEqual({ tone: "notice", count: 1, reason: t("bench.needs") });
  expect(subviewAttention.bench()).toEqual(attention("crafting"));
  actor.inventory.addResource(Resource.Food, 3);
  expect(attention("crafting")).toBeNull();
  district.hire("engineer");
  expect(attention("crafting")?.tone).toBe("notice");
  fabrication.assign("bread");
  expect(attention("crafting")).toBeNull();
});

test("After hours shows a ready renovation even while settling and clears it after a choice", () => {
  const { attention } = session("life");
  train(N.Housing);
  const work = district.state().work;
  const household = { ...work.household, house: "townhouse" as const, enabled: true };
  district.setWork({ ...work, household: { ...household, shifts: projectGoal - 1 } });
  train(N.Renovation);
  expect(district.settling()).toBe(true);
  expect(attention("life")).toBeNull();
  district.setWork({ ...work, household: { ...household, shifts: projectGoal } });
  expect(attention("life")).toEqual({ tone: "ready", count: 1, reason: t("house.pick") });
  office.household.improve("garden");
  expect(attention("life")).toBeNull();
});

test("Company switches from registration to idle crew slots and reports a walkout until rehiring", () => {
  const { attention } = session("company");
  train(N.Hiring);
  expect(attention("company")).toEqual({ tone: "ready", count: 1, reason: t("firm.register") });
  district.register("City Works");
  expect(attention("company")).toEqual({ tone: "ready", count: 1, reason: t("ops.desk.crew") });
  expect(subviewAttention.crew()).toEqual(attention("company"));
  district.crew.assign("dispatcher");
  expect(attention("company")).toBeNull();
  district.restore({ ...district.state(), company: { ...district.company(), strikes: 1 } });
  expect(attention("company")).toEqual({ tone: "notice", count: 1, reason: t("firm.quit") });
  expect(subviewAttention.office()).toEqual(attention("company"));
  district.hire("agent");
  expect(attention("company")).toBeNull();
});

test("Company warns of the last two cycles even when the project has no deliverable supplies", () => {
  const { attention } = session("company");
  train(N.Projects);
  actor.inventory.addResource(Resource.Money, 180);
  district.register("City Works");
  district.crew.assign("dispatcher");
  district.bidFor("metro");
  expect(attention("company")).toBeNull();
  actor.inventory.addResource(Resource.Tools, 1);
  expect(attention("company")).toEqual({ tone: "ready", count: 1, reason: t("firm.supply") });
  district.restore({ ...district.state(), cycle: district.company().deadline - 2 });
  expect(attention("company")).toEqual({ tone: "urgent", count: 1, reason: t("firm.supply") });
  district.supply();
  expect(attention("company")).toEqual({ tone: "urgent", count: 1, reason: t("firm.job.metro") });
});

test("Company and Staff & projects distinguish partial loads, unfunded payouts and urgent deadlines", () => {
  const { attention } = session("company");
  train(N.Projects);
  const { addResource, circulation } = actor.inventory;
  addResource(Resource.Money, 180);
  district.register("City Works");
  district.crew.assign("dispatcher");
  district.bidFor("metro");
  circulation.transfer("freight", "bank", circulation.balance("freight"));
  addResource(Resource.Tools, 18);
  expect(attention("company")).toEqual({ tone: "ready", count: 1, reason: t("firm.supply") });
  expect(subviewAttention.office()).toEqual(attention("company"));
  district.supply();
  addResource(Resource.Commodities, 30);
  expect(attention("company")).toBeNull();
  expect(subviewAttention.office()).toBeNull();
  district.restore({ ...district.state(), cycle: district.company().deadline - 2 });
  expect(attention("company")).toEqual({ tone: "urgent", count: 1, reason: t("firm.job.metro") });
  expect(subviewAttention.office()).toEqual(attention("company"));
  circulation.transfer("bank", "freight", district.company().payment + district.company().deposit);
  expect(attention("company")).toEqual({ tone: "urgent", count: 1, reason: t("firm.supply") });
  expect(subviewAttention.office()).toEqual(attention("company"));
});

test("paused workshops, observed council chairs, other creditors and untrained alerts stay quiet", () => {
  const [seat, setSeat] = createSignal<"red" | "blue" | null>(null);
  const [chair, setChair] = createSignal<"red" | "blue" | null>(null);
  const [creditor, setCreditor] = createSignal<"red" | "blue" | null>(null);
  vi.spyOn(online, "seat").mockImplementation(seat);
  vi.spyOn(online, "chair").mockImplementation(chair);
  vi.spyOn(online, "creditor").mockImplementation(creditor);

  const { attention } = session("economy", "government", "neighbors", "market");
  train(N.Entrepreneur);
  train(N.Government);
  train(N.Neighbors);
  district.build(274, "mill");
  const base = district.state();
  const shop = base.network.shops[274];
  district.restore({
    ...base,
    deliveries: 3,
    plots: { ...base.plots, 274: { ...base.plots[274], paused: true } },
    network: { ...base.network, shops: { ...base.network.shops, 274: { ...shop, shift: "vacant" } } },
  });
  expect(attention("economy")).toBeNull();

  district.council.stand("labor");
  expect(attention("government")?.tone).toBe("notice");
  setSeat("blue");
  setChair("red");
  expect(attention("government")).toBeNull();

  setCreditor("red");
  district.restore({
    ...district.state(),
    neighbors: {
      ...district.state().neighbors,
      offer: null,
      invoice: {
        borough: "riverside",
        phase: "default",
        wait: 0,
        units: 2,
        face: 15,
        held: 5,
        risk: 20,
        standing: { riverside: 0, foundry: 0, uptown: 0, heights: 0 },
      },
    },
  });
  expect(attention("neighbors")).toBeNull();
  setCreditor("blue");
  expect(attention("neighbors")?.tone).toBe("urgent");

  settings.addPriceAlert("above", 1);
  settings.checkPriceAlerts(2);
  expect(attention("market")).toBeNull();
});

test("Goods follows the live auction from listing through acceptance and settlement", () => {
  const { attention } = session("goods");
  train(N.Auctions);
  actor.inventory.addResource(Resource.Commodities, 12);
  actor.inventory.addResource(Resource.Tools, 5);
  expect(attention("goods")).toBeNull();
  district.auction.list("radio", false, false);
  expect(attention("goods")).toEqual({ tone: "notice", count: 1, reason: "Market Hall" });
  expect(subviewAttention.hall()).toEqual(attention("goods"));
  district.advance(4 * cycleMs);
  const price = district.state().auction.live!.bids.at(-1)!.amount;
  expect(attention("goods")).toEqual({ tone: "ready", count: 1, reason: `Take $${price}.00 now` });
  expect(subviewAttention.hall()).toEqual(attention("goods"));
  district.auction.close();
  expect(attention("goods")).toBeNull();
  expect(subviewAttention.hall()).toBeNull();
});

test("Career counts seminar exchanges only when the handbook is ready and clears them after teaching", () => {
  const { attention } = session("skills");
  train(N.Teaching);
  train(N.ResearchPlan);
  train(N.Scholarships);
  train(N.Patents);
  district.study(600);
  district.planResearch("library");
  district.planResearch("agronomy");
  district.planResearch("forestry");
  const neighbors = structuredClone(district.state().neighbors);
  for (const area of ["riverside", "foundry"] as const) Object.assign(neighbors.firms[area], { active: true, made: 3 });
  district.restore({ ...district.state(), neighbors });
  expect(attention("skills")).toBeNull();
  expect(readySeminars()).toBe(0);
  district.publish("agronomy");
  district.publish("forestry");
  expect(attention("skills")).toEqual({ tone: "ready", count: 2, reason: "Exchange handbooks · 2" });
  expect(readySeminars()).toBe(2);
  expect(featuredResearch()).toBe("machining");
  expect(subviewAttention.school()).toEqual(attention("skills"));
  district.restore({ ...district.state(), earned: 250 });
  expect(featuredResearch()).toBeUndefined();
  expect(subviewAttention.school()).toEqual({
    tone: "ready",
    count: 3,
    reason: `${t("ops.newOffer")} · ${t("school.seminars", { count: 2 })}`,
  });
  expect(attention("skills")).toEqual(subviewAttention.school());
  district.selectPerk(district.offered()[0]);
  district.teach("riverside");
  expect(attention("skills")?.count).toBe(1);
  expect(readySeminars()).toBe(1);
  district.teach("foundry");
  expect(attention("skills")).toBeNull();
  expect(readySeminars()).toBe(0);
});

test("Career and Specialties sub-tab mastery alerts both require enough study points", () => {
  const { attention } = session("skills");
  train(N.Mentoring);
  const work = district.state().work;
  district.setWork({ ...work, deals: { ...work.deals, Handwork: "partner" } });
  district.restore({ ...district.state(), academy: { ...district.academy(), points: masteryCost - 1 } });
  expect(subviewAttention.skills()).toBeNull();
  expect(attention("skills")).toBeNull();
  district.restore({ ...district.state(), academy: { ...district.academy(), points: masteryCost } });
  expect(subviewAttention.skills()).toEqual({ tone: "ready", count: 1, reason: t("mastery.ready", { count: 1 }) });
  expect(attention("skills")).toEqual(subviewAttention.skills());
  district.specialize(N.Handwork, "specialist");
  expect(subviewAttention.skills()).toBeNull();
  expect(attention("skills")).toBeNull();
});
