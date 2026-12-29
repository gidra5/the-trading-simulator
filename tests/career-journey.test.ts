import { createRoot, createSignal } from "solid-js";
import { afterEach, expect, test, vi } from "vitest";
import { createCareerJourney } from "../src/components/game/careerJourney";
import type { Tab } from "../src/components/game/Header";
import { challenges } from "../src/economy/campaign";
import { roles } from "../src/economy/company";
import { cycleMs, goods, stages } from "../src/economy/district";
import { Resource } from "../src/economy/inventory";
import { invitations } from "../src/economy/jobs";
import { masteryCost } from "../src/economy/knowledge";
import { t } from "../src/i18n/game";
import { neighborhood } from "../src/partners/common";
import { newContracts } from "../src/partners/contracts";
import { online, type Room } from "../src/partners/online";
import { careerPaths, ProgressionMetric, ProgressionNode } from "../src/progression/data";
import { actor, district, economy, market, resetProgress, snapshot } from "../src/routes/game/state";

const { office, train } = economy;
const { Trading, Management, Handwork, Investment, Science, Engineering, Government } = ProgressionNode;
const session = () =>
  createRoot((dispose) => {
    const [active, go] = createSignal<Tab>("work");
    const journey = createCareerJourney(active, go);
    return { ...journey, dispose };
  });
const setup = () => {
  district.found("classic", "Jan");
  train(ProgressionNode.Negotiation);
  for (let i = 0; i < 10; i++) office.shift("papers");
  return session();
};
afterEach(() => {
  vi.restoreAllMocks();
  district.share(null);
  resetProgress();
});

test("each independent license points to an accessible desk even after orientation", () => {
  const destinations = {
    Entrepreneur: "economy",
    Trading: "market",
    Handwork: "work",
    Science: "school",
    Engineering: "crafting",
    Management: "company",
    Investment: "invest",
    PersonalDevelopment: "life",
    Government: "government",
  };
  for (const path of careerPaths) {
    const journey = setup();
    actor.progression.grant(path);
    if (path === Engineering) train(ProgressionNode.Auctions);
    district.restore({ ...district.state(), orientation: 20 });
    expect(district.settling()).toBe(false);
    journey.pick(path);
    expect(journey.focus()).toBe(path);
    expect(journey.step(path)).toMatchObject({
      progress: path === Handwork ? 10 : 0,
      goal: invitations[path].threshold,
      invited: false,
      next: { tab: destinations[path] },
    });
    journey.dispose();
    resetProgress();
  }
});

test("Trading uses fills for letters and complete profitable positions for honors", () => {
  const j = setup();
  train(Trading);
  actor.progression.addMetric(ProgressionMetric.Trades, 3);
  expect(j.step(Trading)).toMatchObject({ progress: 3, goal: 4, invited: false });
  actor.progression.addMetric(ProgressionMetric.Trades, 1);
  expect(j.step(Trading)).toMatchObject({ invited: true, next: null });
  expect(office.earned.Trading()).toBe(0);
  office.reply(Trading, "partner");
  expect(j.step(Trading)).toMatchObject({ deal: "partner", invited: false, next: { tab: "market" } });
  expect(district.canMaster(Trading)).toBe(true);
  j.dispose();
});

test("a second letter is independently accessible and training follows the selected career", () => {
  const j = setup();
  train(Handwork);
  train(Investment);
  for (let i = 0; i < 20; i++) office.shift("papers");
  const income = (income: number) =>
    district.restore({ ...district.state(), finance: { ...district.state().finance, income } });
  income(1.05);
  expect(j.pending()).toEqual([Handwork, Investment]);
  j.pick(Investment);
  expect(j.focus()).toBe(Investment);
  income(0.98);
  expect(j.step(Investment)).toMatchObject({ progress: 0, invited: false });
  expect(j.pending()).toEqual([Handwork]);
  income(1.25);
  office.reply(Investment, "cash");
  expect(j.step(Investment).deal).toBe("cash");
  expect(j.pending()).toEqual([Handwork]);
  expect(j.focus()).toBe(Investment);
  j.open("training");
  expect([j.active(), j.view()]).toEqual(["skills", "skills"]);
  district.study(masteryCost);
  train(ProgressionNode.Mentoring);
  district.specialize(Investment, "mentor");
  expect(district.academy().mastery.Investment).toBe("mentor");
  expect(district.canMaster(Investment)).toBe(false);
  j.open("work");
  expect(j.view()).toBe("licenses");
  resetProgress();
  district.found("classic", "Jan");
  train(ProgressionNode.Negotiation);
  train(Handwork);
  train(Investment);
  expect(j.focus()).toBe(Handwork);
  j.dispose();
});

test("a new scientist can get to publishing from the letter tracker", () => {
  const j = setup();
  train(Science);
  const hint = () => j.step(Science).next?.hint;
  expect(hint()).toMatch(/Apprenticeships/);
  j.open("school");
  expect([j.active(), j.view()]).toEqual(["skills", "school"]);
  district.study(200);
  district.learn("apprentices");
  expect(hint()).toMatch(/Printing press/);
  district.learn("library");
  expect(j.step(Science).next).toBeNull();
  train(ProgressionNode.Publishing);
  expect(hint()).toMatch(/Publish Apprenticeships/);
  district.publish("apprentices");
  expect(j.step(Science)).toMatchObject({ progress: 1, invited: true });
  j.dispose();
});

test("the guide follows a live auction, crew dispatch and council hearing", () => {
  const j = setup();
  train(ProgressionNode.Auctions);
  train(Management);
  train(Government);
  actor.inventory.addResource(Resource.Tools, 5);
  actor.inventory.addResource(Resource.Commodities, 12);
  expect(j.step(Engineering).next?.tab).toBe("goods");
  district.auction.list("radio", false, false);
  expect(j.step(Engineering).next?.hint).toMatch(/live bids/);
  district.register("City Works");
  expect(j.step(Management).next?.hint).toMatch(/free courthouse/);
  district.crew.assign("dispatcher");
  expect(j.step(Management).next?.hint).toMatch(/underway/);
  district.council.stand("labor");
  expect(j.step(Government).next?.hint).toMatch(/poll/);
  district.advance(8 * cycleMs);
  expect(j.step(Management).progress).toBe(1);
  expect(j.step(Engineering).invited).toBe(true);
  j.dispose();
});

test.each([
  { capacity: 2, completed: 4, available: "agent", cash: 6 },
  { capacity: 3, completed: 10, available: "engineer", cash: 26 },
] as const)(
  "Management finds the last available $available with $capacity crew slots",
  ({ capacity, completed, available, cash }) => {
    const j = setup();
    train(Management);
    district.register("City Works");
    const { crew } = district.company();
    district.restore({
      ...district.state(),
      company: { ...district.company(), crew: { ...crew, completed: { ...crew.completed, dispatcher: completed } } },
    });
    office.reply(Management, "partner");
    actor.inventory.transferCash("bank", cash - actor.inventory.resources().Money);
    expect(district.crew.capacity()).toBe(capacity);
    district.crew.assign("dispatcher");
    if (capacity === 3) district.crew.assign("agent");
    expect(roles.filter(district.crew.canAssign)).toEqual([available]);
    expect(j.step(Management).next).toEqual({ tab: "company", hint: t("work.next.run") });
    district.crew.assign(available);
    expect(j.step(Management).next?.hint).toBe(t("work.next.bookings", { count: capacity }));
    j.dispose();
  },
);

test("a completed Exchange Tower has no next floor even before the honor score catches up", () => {
  const j = setup();
  train(ProgressionNode.Charters);
  district.restore({ ...district.state(), stage: stages.length, deliveries: 12 });
  expect(j.step(ProgressionNode.Entrepreneur).next).toBeNull();
  // Exercise the floor lookup independently of the usual honor shortcut.
  vi.spyOn(office.earned, "Entrepreneur").mockReturnValue(0);
  expect(j.step(ProgressionNode.Entrepreneur).next).toBeNull();
  j.dispose();
});

test("online snapshots preserve focus until a room or founder changes", () => {
  const [room, connect] = createSignal<Room | null>(null);
  const lobby: Room = { id: "block", seat: "red", code: null, rev: 1, version: 1, locked: false, members: [] };
  vi.spyOn(online, "room").mockImplementation(room);
  const j = setup();
  train(Handwork);
  train(Science);
  j.pick(Science);
  connect(lobby);
  expect(j.focus()).toBe(Handwork);
  j.pick(Science);
  j.open("school");
  connect({ ...lobby, rev: 2 });
  district.restore(structuredClone(district.state()));
  expect(j.focus()).toBe(Science);
  expect(j.view()).toBe("school");
  connect({ ...lobby, seat: "blue" });
  expect(j.focus()).toBe(Handwork);
  expect(j.view()).toBe("licenses");
  j.pick(Science);
  connect(null);
  expect(j.focus()).toBe(Handwork);
  j.dispose();
});

test("Training switches from mastered or locked careers only on entry with enough points", () => {
  const j = setup();
  train(ProgressionNode.Mentoring);
  train(Investment);
  const work = district.state().work;
  district.setWork({ ...work, deals: { Handwork: "partner", Science: "partner", Investment: "cash" } });
  district.study(2 * masteryCost - 1);
  district.specialize(Handwork, "mentor");
  j.pick(Handwork);
  j.open("training");
  expect(j.focus()).toBe(Handwork);
  district.study(1);
  expect(j.focus()).toBe(Handwork);
  j.open("work");
  j.open("training");
  expect(j.focus()).toBe(Investment);
  j.pick(ProgressionNode.PersonalDevelopment);
  expect(j.focus()).toBe(ProgressionNode.PersonalDevelopment);
  j.setView("licenses");
  j.setView("skills");
  expect(j.focus()).toBe(Investment);
  j.pick(Science);
  j.open("school");
  j.open("training");
  expect(j.focus()).toBe(Science);
  j.dispose();
});

test("opening training keeps its original path when another invitation arrives", () => {
  const j = setup();
  train(Handwork);
  train(Investment);
  for (let i = 0; i < 20; i++) office.shift("papers");
  office.reply(Handwork, "partner");
  expect(j.focus()).toBe(Handwork);
  j.open("training");
  district.restore({ ...district.state(), finance: { ...district.state().finance, income: 1 } });
  expect(j.pending()).toEqual([Investment]);
  expect(j.focus()).toBe(Handwork);
  expect(j.view()).toBe("skills");
  j.dispose();
});

test("winning a scenario leaves the selected career and Institute open", () => {
  district.found("rush", "Georgia");
  train(ProgressionNode.Entrepreneur);
  train(Science);
  const j = session();
  j.pick(Science);
  j.open("school");
  district.build(274, "mill");
  for (const good of goods) actor.inventory.addResource(good, 1000);
  for (let i = 0; i < challenges.rush.target; i++) {
    district.advance((district.state().cycle + 1) * cycleMs);
    district.dispatch(district.state().contracts.find(district.canDispatch)!);
  }
  expect(district.state().campaign.finish).toBe(challenges.rush.target);
  expect(j.focus()).toBe(Science);
  expect(j.view()).toBe("school");
  resetProgress();
  expect(j.view()).toBe("licenses");
  j.dispose();
});

test("the trading guide checks recurring plans and resting orders before suggesting an exit", () => {
  const j = setup();
  train(Trading);
  const { account, progression, inventory } = actor;
  inventory.addResource(Resource.Money, 1000);
  progression.addMetric(ProgressionMetric.Trades, 10);
  progression.grant(ProgressionNode.RecurringOrders);
  office.reply(Trading, "partner");
  account.addMoney(100);
  market.makeOrder("sell", { price: 1, size: 2 });
  account.placeMarketOrder("buy", 2);
  const hint = () => j.step(Trading).next?.hint;
  expect(hint()).toMatch(/Close position/);
  account.placeLimitOrder("sell", 2, 1, "gtc");
  expect(hint()).toMatch(/open orders/);
  account.startRecurring({ side: "buy", lot: 2, limit: 1.5, budget: 10 });
  expect(hint()).toMatch(/recurring plan/);
  j.dispose();
});

test("cash guidance for contracted founders explains batch pay instead of regular shifts", () => {
  const j = setup();
  train(Investment);
  train(Trading);
  actor.inventory.transferCash("bank", -actor.inventory.resources().Money);
  expect(j.step(Trading).next?.hint).toMatch(/paid shift/);
  district.share({ ...neighborhood("red", [], snapshot(), newContracts()), employed: true });
  expect(office.canWork("papers")).toBe(false);
  for (const path of [Trading, Investment] as const) expect(j.step(path).next?.hint).toMatch(/contract batch/);
  j.dispose();
});

test("focus follows each licensed desk, respects manual choices and surfaces unread letters on Work", () => {
  const j = setup();
  const desks = [
    ["economy", ProgressionNode.Entrepreneur],
    ["government", Government],
    ["invest", Investment],
    ["company", Management],
    ["market", Trading],
    ["life", ProgressionNode.PersonalDevelopment],
    ["work", Handwork],
  ] as const;
  for (const [, path] of desks) train(path);
  for (const [tab, path] of desks) {
    j.open(tab);
    expect(j.focus()).toBe(path);
    j.pick(Investment);
    expect(j.focus()).toBe(Investment);
  }
  actor.progression.addMetric(ProgressionMetric.Trades, 4);
  j.open("government");
  expect(j.focus()).toBe(Government);
  j.open("work");
  expect(j.focus()).toBe(Trading);
  office.reply(Trading, "partner");
  expect(j.focus()).toBe(Handwork);
  j.dispose();
});
