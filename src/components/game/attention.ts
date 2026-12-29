import { createMemo, type Accessor } from "solid-js";
import { roles } from "../../economy/company";
import { stages } from "../../economy/district";
import type { Item } from "../../economy/fabrication";
import { projectGoal } from "../../economy/household";
import { pledges } from "../../economy/council";
import { masteryCost, research, techs } from "../../economy/knowledge";
import { boroughs, type Borough } from "../../economy/metropolis";
import { Need } from "../../economy/needs";
import { t } from "../../i18n/game";
import { online } from "../../partners/online";
import { careerPaths, type CareerPath, ProgressionNode as N } from "../../progression/data";
import { actor, district, economy, settings } from "../../routes/game/state";
import type { AttentionTone } from "../../ui-kit/AttentionPip";
import type { CareerJourney } from "./careerJourney";
import { formatMoney } from "./format";
import type { Tab } from "./Header";

type Attention = { tone: AttentionTone; count: number; reason: string };
export type TabAttention = (tab: Tab) => Attention | null;
const { progression, inventory } = actor;
const trained = progression.isComplete;
const { state, crew, fabrication } = district;
const { office } = economy;

export const localContact = () =>
  trained(N.Neighbors) || district.builder() || district.permits() >= 3 || district.investor() || district.management();

export function actionableInvoice() {
  const phase = state().neighbors.invoice?.phase;
  if ((phase === "default" || phase === "cleared") && (!online.seat() || online.creditor() === online.seat()))
    return phase;
}

export const honorReady = (path: CareerPath) =>
  !state().work.honors.includes(path) && office.earned[path]() >= office.targets[path];

export const observingCouncil = () => !!online.chair() && online.seat() !== online.chair();

export function councilPrimary() {
  const office = state().council;
  if (!office.ticket) return trained(N.Treasury) && district.council.canRestructure();
  if (observingCouncil() || district.council.working()) return false;
  if (office.hearing === 3) return true;
  const issue = pledges[office.ticket];
  return (
    district.council.choices().some((law) => law === issue) &&
    office.code[issue] !== office.promised &&
    district.council.preview(issue, office.promised).price <= office.favor
  );
}

export function featuredResearch() {
  const school = district.academy();
  if (school.plan.length || scholarshipOffered()) return;
  return techs.find((id) => {
    const { prior, points } = research[id];
    return !district.learned(id) && (!prior || district.learned(prior)) && school.points >= points;
  });
}

export function improvementReady() {
  const home = office.household.read();
  return trained(N.Renovation) && !!home.house && !home.improvement && home.shifts >= projectGoal;
}

export function editionReady() {
  if (!trained(N.Editions) || !fabrication.editions.hasBrand()) return false;
  const issue = fabrication.editions.brand().current;
  return !!issue && fabrication.editions.quote(issue).closed;
}

export const apprenticeStalled = (line: Item) =>
  !fabrication.possible(fabrication.next(line)) || !fabrication.canAutomate() || fabrication.full(line);

export function landmarkReady(area: Borough): boolean {
  if (area !== "riverside") return trained(N.CityPlanning) && Boolean(district.site(area)?.ready);
  const next = stages[state().stage];
  return (
    trained(N.Charters) &&
    !!next &&
    state().deliveries >= next.deliveries &&
    district.has(next.cargo) &&
    inventory.resources().Money >= next.cash
  );
}

export function otherReadyLandmark() {
  const { current, open } = state().metro;
  return open.find((area) => area !== current && landmarkReady(area));
}

export function combineAttention(items: (Attention | null)[]): Attention | null {
  const active = items.filter((item) => item !== null);
  if (!active.length) return null;
  const has = (tone: AttentionTone) => active.some((item) => item.tone === tone);
  return {
    tone: has("urgent") ? "urgent" : has("ready") ? "ready" : "notice",
    count: active.reduce((sum, item) => sum + item.count, 0),
    reason: active.map((item) => item.reason).join(" · "),
  };
}

export const readySkills = () => progression.frontier().filter((node) => progression.getStatus(node) === "available");

export const readyMastery = () =>
  trained(N.Mentoring) && district.academy().points >= masteryCost ? careerPaths.filter(district.canMaster) : [];

export function readySeminars() {
  if (!trained(N.Teaching)) return 0;
  return boroughs.filter((area) => {
    const seminar = district.seminar(area);
    return seminar?.ready && district.learned(seminar.offer);
  }).length;
}

export const scholarshipOffered = () => trained(N.Scholarships) && district.offered().length > 0;

const ready = (reason: string, count: number): Attention | null => (count ? { tone: "ready", count, reason } : null);

export const subviewAttention = {
  licenses() {
    const count = readySkills().length;
    return ready(t("nav.skillsReady", { count }), count);
  },
  skills() {
    const count = readyMastery().length;
    return ready(t("mastery.ready", { count }), count);
  },
  school() {
    const count = readySeminars();
    return combineAttention([
      scholarshipOffered() ? ready(t("ops.newOffer"), 1) : null,
      ready(t("school.seminars", { count }), count),
    ]);
  },
  hall(): Attention | null {
    const { live } = state().auction;
    if (!trained(N.Auctions) || !live) return null;
    return district.auction.canClose()
      ? ready(t("hall.accept", { price: formatMoney(live.bids.at(-1)!.amount) }), 1)
      : { tone: "notice", count: 1, reason: t("hall.view.hall") };
  },
  households(): Attention | null {
    if (
      !trained(N.Entrepreneur) ||
      !(trained(N.Outreach) || trained(N.Labor)) ||
      inventory.circulation.strike() === null
    )
      return null;
    return { tone: "urgent", count: 1, reason: t("industry.strike") };
  },
  bench() {
    const { line } = fabrication.bench();
    return combineAttention([
      editionReady() ? ready(t("editions.archive"), 1) : null,
      trained(N.Apprentices) && line && apprenticeStalled(line)
        ? { tone: "notice", count: 1, reason: t("bench.needs") }
        : null,
    ]);
  },
  crew() {
    const slots = Math.min(crew.capacity() - crew.active(), roles.filter(crew.canAssign).length);
    return ready(t("ops.desk.crew"), slots);
  },
  office() {
    const { project, deadline, strikes, staff } = district.company();
    const items: Attention[] = [];
    if (project) {
      const urgent = deadline - state().cycle <= 2;
      const { load, awaitingFreight } = district.projectDelivery();
      if (load && !awaitingFreight)
        items.push({ tone: urgent ? "urgent" : "ready", count: 1, reason: t("firm.supply") });
      else if (urgent) items.push({ tone: "urgent", count: 1, reason: t(`firm.job.${project}`) });
    }
    if (strikes && !staff.length) items.push({ tone: "notice", count: 1, reason: t("firm.quit") });
    return combineAttention(items);
  },
};

function read(tab: Tab, journey: CareerJourney) {
  const items: Attention[] = [];
  const add = (tone: AttentionTone, reason: string, count = 1) => {
    if (count) items.push({ tone, count, reason });
  };
  switch (tab) {
    case "skills":
      return combineAttention([subviewAttention.licenses(), subviewAttention.school(), subviewAttention.skills()]);
    case "goods":
      return subviewAttention.hall();
    case "work": {
      add("ready", t("work.letters"), journey.pending().length);
      if (trained(N.Honors)) add("ready", t("work.collect"), journey.licenses().filter(honorReady).length);
      const { story } = office;
      const task = story.story().active;
      if (!online.seat() && trained(N.Story) && story.available()) {
        if (!task) add("notice", t("night.title"));
        else if (story.canSignOff()) add("ready", t("night.secured"));
      }
      break;
    }
    case "invest": {
      if (!trained(N.Directors)) break;
      const { bulletin } = state().finance;
      if (bulletin?.phase === "hearing") add("urgent", t("bulletin.phase.hearing"));
      if (bulletin?.phase === "sealed") add("ready", t("bulletin.title"));
      break;
    }
    case "crafting":
      return subviewAttention.bench();
    case "life": {
      if (office.household.visible() && improvementReady()) add("ready", t("house.pick"));
      const scores = actor.needs.needs();
      if (district.settling() && scores.Stress >= 70) break;
      for (const need of Object.values(Need)) {
        if (scores[need] < 70) add(scores[need] < 35 ? "urgent" : "notice", t(`needs.need.${need}`));
      }
      break;
    }
    case "economy": {
      const city = state();
      const count = city.contracts.filter(district.canDispatch).length;
      if (count) add("ready", t("desk.ready", { count }), count);
      if (trained(N.Charters) && district.permits() >= 2 && !city.charter) add("ready", t("city.charter"));
      add("ready", t("desk.build"), city.metro.open.filter(landmarkReady).length);
      if (trained(N.Crisis) && city.civicEvent.active) add("urgent", t("civic.title"));
      if (inventory.circulation.strike() !== null) add("urgent", t("industry.strike"));
      add(
        "notice",
        t("industry.vacant"),
        Object.entries(city.network.shops).filter(
          ([i, s]) => s.shift === "vacant" && !s.partner?.hire && !city.plots[+i]?.paused,
        ).length,
      );
      break;
    }
    case "neighbors": {
      const { offer, tender } = state().neighbors;
      if (localContact()) {
        if (offer) add("notice", t("neighbor.invite"));
        if (trained(N.Fairs) && tender && inventory.resources()[tender.good] >= 1) add("ready", t("neighbor.tender"));
        const phase = actionableInvoice();
        if (phase) add(phase === "default" ? "urgent" : "ready", t(`neighbor.invoice.${phase}`));
      }
      const seat = online.seat();
      if (seat) {
        const book = online.contracts();
        const waiting = book.offers.filter(
          (o) =>
            !o.other &&
            o.until > book.cycle &&
            (o.author === seat
              ? o.bids.length
              : !o.bids.some((b) => b.seat === seat) &&
                (o.side !== "hire" || (trained(N.Handwork) && !district.employed()))),
        );
        add("notice", t("deals.title"), waiting.length);
      }
      break;
    }
    case "government": {
      if (observingCouncil()) break;
      const { due, ticket, hearing } = state().council;
      if (due) break;
      if (!ticket) add("ready", t("council.pick"));
      else if (hearing === 3) add("ready", t("council.count"));
      else add("notice", t("council.guide.hearing"));
      break;
    }
    case "company":
      return district.company().name
        ? combineAttention([subviewAttention.office(), subviewAttention.crew()])
        : ready(t("firm.register"), 1);
    case "market":
      if (trained(N.PriceAlerts))
        add("notice", t("nav.priceAlert"), settings.priceAlerts().filter((a) => a.triggered).length);
  }
  return combineAttention(items);
}

export function createAttention(tabs: Accessor<readonly Tab[]>, journey: CareerJourney): TabAttention {
  const watch = (tab: Tab) =>
    createMemo(() => read(tab, journey), null, {
      equals: (a, b) => a?.tone === b?.tone && a?.count === b?.count && a?.reason === b?.reason,
    });
  const signals = createMemo(() => new Map(tabs().map((tab) => [tab, watch(tab)])));
  return (tab) => signals().get(tab)?.() ?? null;
}
