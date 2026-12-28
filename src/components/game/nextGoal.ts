import { stages, type DistrictSnapshot } from "../../economy/district";
import { boroughs, completedLandmarks, levelOf, type Borough } from "../../economy/metropolis";
import { Need } from "../../economy/needs";
import { t } from "../../i18n/game";
import { ProgressionNode as N } from "../../progression/data";
import { actor, district, game } from "../../routes/game/state";
import { landmarkReady } from "./attention";
import { skillTabs, type CareerJourney } from "./careerJourney";
import { challengeGuide } from "./challengeGuide";
import { formatMoney } from "./format";
import type { GoodsView } from "./Goods";
import type { Tab } from "./Header";
import { nextMilestone } from "./skillMilestones";

type Contract = DistrictSnapshot["contracts"][number];
export type CityDesk = "freight" | "works" | "wire";
export type GoalAction =
  | { kind: "break"; label: string }
  | { kind: "skill"; node: N; label: string }
  | { kind: "dispatch"; contract: Contract; label: string }
  | { kind: "tab"; tab: Tab; label: string; desk?: CityDesk; borough?: Borough; goodsView?: GoodsView; craft?: N }
  | { kind: "school"; label: string }
  | { kind: "openSkill"; node: N; label: string };
type Goal = { title: string; motivation: string; tone: "urgent" | "ready" | "guide"; action: GoalAction | null };

const { progression, inventory } = actor;
const trained = progression.isComplete;
const { state } = district;

export function freightBonus() {
  const { lastDispatch, cycle, streak } = state();
  return lastDispatch >= 0 && cycle < lastDispatch + 7 ? Math.min(streak, 4) * 10 : 0;
}

export const freightReward = (contract: Contract) =>
  formatMoney(Math.round(contract.reward * (1 + freightBonus() / 100) * district.freightRate()));

function cityStep() {
  const city = state();
  if (district.builder() || completedLandmarks(city) === boroughs.length) return;
  if (!city.deliveries) return Object.keys(city.plots).length ? "first" : "build";
  if (city.deliveries === 1) return "second";
  if (!city.charter) return trained(N.Charters) ? "charter" : undefined;
  if (city.deliveries < 4 && trained(N.CityPlanning)) return "borough";
  if (city.stage < stages.length) return trained(N.Charters) ? "tower" : undefined;
  return trained(N.CityPlanning) ? "landmarks" : undefined;
}

export function cityMilestone(): Goal | null {
  const step = cityStep();
  if (!step) return null;
  const city = state();
  const { deliveries, stage } = city;
  const borough =
    step === "tower"
      ? "riverside"
      : step === "landmarks"
        ? city.metro.open.find((b) => b !== "riverside" && levelOf(city, b) < 3)
        : undefined;
  return {
    title: t(`journey.step.${step}`, { deliveries, stage, landmarks: completedLandmarks(city) }),
    motivation: t(`focus.why.city.${step}`),
    tone: "guide",
    action: { ...cityDesk(step === "tower" || step === "landmarks" ? "works" : "freight"), borough },
  };
}

const cityDesk = (desk: CityDesk) =>
  ({ kind: "tab", tab: "economy", desk, label: t("ops.visit", { place: t("tabs.economy") }) }) as const;

function cityOpportunity(): Goal | null {
  const { civicEvent, charter, contracts, metro } = state();
  if (trained(N.Crisis) && civicEvent.active)
    return {
      title: t(`civic.${civicEvent.active}`),
      motivation: t("focus.why.crisis"),
      tone: "urgent",
      action: cityDesk("wire"),
    };
  if (trained(N.Charters) && district.permits() >= 2 && !charter)
    return {
      title: t("city.charter"),
      motivation: t("focus.why.charter"),
      tone: "ready",
      action: cityDesk("freight"),
    };
  const contract = contracts.find(district.canDispatch);
  if (contract)
    return {
      title: t("focus.dispatch", { town: t(`city.town.${contract.town}`), amount: freightReward(contract) }),
      motivation: t("focus.why.dispatch"),
      tone: "ready",
      action: { kind: "dispatch", contract, label: t("city.ship") },
    };
  const borough = metro.open.find(landmarkReady);
  if (borough)
    return {
      title: t(`borough.landmark.${borough}`),
      motivation: t("focus.why.landmark"),
      tone: "ready",
      action: { ...cityDesk("works"), borough },
    };
  return null;
}

function destination(tab: Tab | "school"): GoalAction {
  if (tab === "school") return { kind: "school", label: t("ops.track.school") };
  return { kind: "tab", tab, label: t(`tabs.${tab}`) };
}

function skillGoal(node: N): Goal {
  const name = t(`progression.node.title.${node}`);
  const pending = nextMilestone(node);
  const target = pending?.destination();
  let action: GoalAction;
  if (!target) action = { kind: "openSkill", node, label: t("tabs.skills") };
  else if (target === N.Wholesale)
    action = { kind: "tab", tab: "goods", goodsView: "wholesale", label: t("tabs.goods") };
  else if (target === N.Entrepreneur) action = cityDesk("freight");
  else if (skillTabs[target] === "crafting")
    action = { kind: "tab", tab: "crafting", craft: target, label: t("tabs.crafting") };
  else action = destination(target === N.Science ? "school" : skillTabs[target]!);
  return {
    title: pending ? `${name} · ${pending.task()} ${pending.count()}` : name,
    motivation: t(`progression.node.description.${node}`),
    tone: "guide",
    action,
  };
}

export function nextGoal(journey: CareerJourney): Goal | null {
  const guide = challengeGuide(game);
  if (guide && !guide.outcome) return null;

  const scores = actor.needs.needs();
  const lowest = district.settling()
    ? Need.Stress
    : Object.values(Need).reduce((a, b) => (scores[a] <= scores[b] ? a : b));
  if (scores[lowest] < 35)
    return {
      title: t("focus.recover", { need: t(`needs.need.${lowest}`), percent: Math.floor(scores[lowest]) }),
      motivation: t("focus.why.recover"),
      tone: "urgent",
      action: lowest === Need.Stress ? { kind: "break", label: t("ops.action.Stress") } : destination("life"),
    };

  const planned = progression.scheduler.nodes()[0];
  const available = (id: N) => progression.getStatus(id) === "available";
  const node = planned && available(planned) ? planned : progression.frontier().find(available);
  if (node)
    return {
      title: t("ops.enroll", { title: t(`progression.node.title.${node}`) }),
      motivation: t(`progression.node.description.${node}`),
      tone: "ready",
      action: { kind: "skill", node, label: t("city.learn") },
    };

  if (trained(N.Directors) && state().finance.bulletin?.phase === "hearing")
    return {
      title: t("bulletin.phase.hearing"),
      motivation: t("focus.why.disclosure"),
      tone: "urgent",
      action: destination("invest"),
    };

  const path = journey.pending()[0];
  if (path)
    return {
      title: t("work.letter", { name: t(`mail.from.${path}`) }),
      motivation: t("focus.why.letter"),
      tone: "ready",
      action: { kind: "tab", tab: "work", label: t("work.read") },
    };

  if (trained(N.Entrepreneur)) {
    const ready = cityOpportunity();
    if (ready) return ready;
  }

  const { live } = state().auction;
  if (trained(N.Auctions) && live && district.auction.canClose())
    return {
      title: t("hall.accept", { price: formatMoney(live.bids.at(-1)!.amount) }),
      motivation: t("focus.why.auction"),
      tone: "ready",
      action: { kind: "tab", tab: "goods", goodsView: "hall", label: t("hall.view.hall") },
    };

  if (trained(N.Wholesale)) {
    const { good } = district.event();
    const count = Math.floor(inventory.resources()[good]);
    if (
      count >= 1 &&
      district.unlocked(good) &&
      inventory.circulation.balance("wholesale") >= district.quoteTrade(good, 1, "sale").price
    )
      return {
        title: t("focus.surge", { item: t(`resource.${good}`), count }),
        motivation: t("focus.why.surge"),
        tone: "ready",
        action: { kind: "tab", tab: "goods", goodsView: "wholesale", label: t("tabs.goods") },
      };
  }

  if (planned) return skillGoal(planned);
  if (trained(N.Entrepreneur)) {
    const milestone = cityMilestone();
    if (milestone) return milestone;
  }

  const focus = journey.focus();
  const next = focus && journey.step(focus).next;
  if (next)
    return {
      title: next.hint,
      motivation: t(`focus.why.career.${focus}`),
      tone: "guide",
      action:
        focus === N.Engineering && next.tab === "goods"
          ? { kind: "tab", tab: "goods", goodsView: "hall", label: t("hall.view.hall") }
          : focus === N.Engineering && next.tab === "crafting"
            ? { kind: "tab", tab: "crafting", craft: N.Engineering, label: t("tabs.crafting") }
            : destination(next.tab),
    };
  const first = progression.frontier()[0];
  return first ? skillGoal(first) : null;
}
