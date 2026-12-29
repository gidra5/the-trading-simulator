import type { Project } from "../../economy/company";
import { stages, type DistrictSnapshot } from "../../economy/district";
import { boroughs, completedLandmarks, levelOf, type Borough } from "../../economy/metropolis";
import { Need } from "../../economy/needs";
import { t } from "../../i18n/game";
import { online } from "../../partners/online";
import { ProgressionNode as N } from "../../progression/data";
import { actor, district, economy, game } from "../../routes/game/state";
import {
  actionableInvoice,
  editionReady,
  honorReady,
  improvementReady,
  landmarkReady,
  observingCouncil,
} from "./attention";
import { skillTabs, type CareerJourney } from "./careerJourney";
import { challengeGuide } from "./challengeGuide";
import type { CompanyDesk } from "./Company";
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
  | { kind: "settleStrike"; label: string }
  | {
      kind: "tab";
      tab: Tab;
      label: string;
      desk?: CityDesk;
      borough?: Borough;
      site?: number;
      goodsView?: GoodsView;
      companyDesk?: CompanyDesk;
      craft?: N;
    }
  | { kind: "school"; label: string }
  | { kind: "openSkill"; node: N; label: string };
type Goal = { title: string; motivation: string; tone: "urgent" | "ready" | "guide"; action: GoalAction | null };

const { progression, inventory } = actor;
const trained = progression.isComplete;
const { state } = district;
const { office } = economy;

export function freightBonus() {
  const { lastDispatch, cycle, streak } = state();
  return lastDispatch >= 0 && cycle < lastDispatch + 7 ? Math.min(streak, 4) * 10 : 0;
}

export const freightReward = (contract: Contract) =>
  formatMoney(Math.round(contract.reward * (1 + freightBonus() / 100) * district.freightRate()));

export const readyFreight = () =>
  state()
    .contracts.filter(district.canDispatch)
    .sort((a, b) => (a.due || Number.MAX_SAFE_INTEGER) - (b.due || Number.MAX_SAFE_INTEGER));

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

function cityCrisis(): Goal | null {
  const { civicEvent } = state();
  if (trained(N.Crisis) && civicEvent.active)
    return {
      title: t(`civic.${civicEvent.active}`),
      motivation: t("focus.why.crisis"),
      tone: "urgent",
      action: cityDesk("wire"),
    };
  const site = inventory.circulation.strike();
  if (site === null) return null;
  const cost = district.residents.settlement();
  return {
    title: t("industry.strike"),
    motivation: t("focus.why.strike"),
    tone: "urgent",
    action:
      trained(N.Labor) && inventory.resources().Money >= cost
        ? { kind: "settleStrike", label: t("people.settle", { cost }) }
        : { kind: "tab", tab: "economy", site, label: t("people.inspect") },
  };
}

function cityOpportunity(): Goal | null {
  const { charter, metro } = state();
  if (trained(N.Charters) && district.permits() >= 2 && !charter)
    return {
      title: t("city.charter"),
      motivation: t("focus.why.charter"),
      tone: "ready",
      action: cityDesk("freight"),
    };
  const contract = readyFreight()[0];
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

function invoiceGoal(phase: "default" | "cleared"): Goal {
  return {
    title: t(`neighbor.invoice.${phase}`),
    motivation: t("focus.why.invoice"),
    tone: phase === "default" ? "urgent" : "ready",
    action: destination("neighbors"),
  };
}

function projectGoal(project: Project, tone: "urgent" | "ready"): Goal {
  return {
    title: t(`firm.job.${project}`),
    motivation: t("focus.why.project"),
    tone,
    action: { kind: "tab", tab: "company", companyDesk: "office", label: t("tabs.company") },
  };
}

function workOpportunity(journey: CareerJourney): Goal | null {
  const { story } = office;
  if (!online.seat() && trained(N.Story) && story.available() && story.canSignOff())
    return {
      title: t("night.secured"),
      motivation: t("focus.why.story"),
      tone: "ready",
      action: destination("work"),
    };
  const honor = trained(N.Honors) && journey.licenses().find(honorReady);
  if (!honor) return null;
  return {
    title: t("work.won", { title: t(`progression.node.title.${honor}`) }),
    motivation: t("focus.why.honor"),
    tone: "ready",
    action: destination("work"),
  };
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

  const entrepreneur = trained(N.Entrepreneur);
  if (entrepreneur) {
    const crisis = cityCrisis();
    if (crisis) return crisis;
  }
  const contact = trained(N.Neighbors);
  const invoice = contact && actionableInvoice();
  if (invoice === "default") return invoiceGoal(invoice);

  const { company, cycle, council, neighbors } = state();
  const project = district.management() && company.project;
  if (project && company.deadline - cycle <= 2) return projectGoal(project, "urgent");

  const governs = district.government() && !observingCouncil();
  if (governs && trained(N.Treasury) && !council.ticket && district.council.canRestructure())
    return {
      title: t("council.aid", { amount: formatMoney(district.council.settlement()) }),
      motivation: t("focus.why.bailout"),
      tone: "urgent",
      action: destination("government"),
    };

  if (entrepreneur) {
    const ready = cityOpportunity();
    if (ready) return ready;
  }

  if (invoice === "cleared") return invoiceGoal(invoice);
  const work = workOpportunity(journey);
  if (work) return work;

  const { live } = state().auction;
  if (trained(N.Auctions) && live && district.auction.canClose())
    return {
      title: t("hall.accept", { price: formatMoney(live.bids.at(-1)!.amount) }),
      motivation: t("focus.why.auction"),
      tone: "ready",
      action: { kind: "tab", tab: "goods", goodsView: "hall", label: t("hall.view.hall") },
    };

  if (project) {
    const { load, awaitingFreight } = district.projectDelivery();
    if (load > 0 && !awaitingFreight) return projectGoal(project, "ready");
  }
  const { tender } = neighbors;
  if (contact && trained(N.Fairs) && tender && inventory.resources()[tender.good] >= 1)
    return {
      title: t("neighbor.tender"),
      motivation: t("focus.why.tender"),
      tone: "ready",
      action: destination("neighbors"),
    };
  if (governs && !council.due && council.hearing === 3)
    return {
      title: t("council.count"),
      motivation: t("focus.why.election"),
      tone: "ready",
      action: destination("government"),
    };
  if (editionReady())
    return {
      title: t("editions.archive"),
      motivation: t("focus.why.edition"),
      tone: "ready",
      action: { kind: "tab", tab: "crafting", craft: N.Engineering, label: t("tabs.crafting") },
    };
  if (office.household.visible() && improvementReady())
    return {
      title: t("house.pick"),
      motivation: t("focus.why.renovation"),
      tone: "ready",
      action: destination("life"),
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
  if (entrepreneur) {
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
