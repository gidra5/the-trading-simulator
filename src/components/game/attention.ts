import { createMemo, type Accessor } from "solid-js";
import { roles } from "../../economy/company";
import { goods, stages } from "../../economy/district";
import type { Item } from "../../economy/fabrication";
import { projectGoal } from "../../economy/household";
import { masteryCost } from "../../economy/knowledge";
import { boroughs, type Borough } from "../../economy/metropolis";
import { Need } from "../../economy/needs";
import { t } from "../../i18n/game";
import { online } from "../../partners/online";
import { ProgressionNode as N } from "../../progression/data";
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

function read(tab: Tab, journey: CareerJourney) {
  const items: Attention[] = [];
  const add = (tone: AttentionTone, reason: string, count = 1) => {
    if (count) items.push({ tone, count, reason });
  };
  switch (tab) {
    case "skills": {
      const skills = progression.frontier().filter((node) => progression.getStatus(node) === "available");
      if (skills.length) add("ready", t("nav.skillsReady", { count: skills.length }), skills.length);
      if (trained(N.Scholarships) && district.offered().length) add("ready", t("ops.newOffer"));
      if (trained(N.Teaching)) {
        const count = boroughs.filter((area) => {
          const seminar = district.seminar(area);
          return seminar && district.learned(seminar.offer) && seminar.ready;
        }).length;
        add("ready", t("school.seminars", { count }), count);
      }
      if (trained(N.Mentoring) && district.academy().points >= masteryCost) {
        const count = journey.licenses().filter(district.canMaster).length;
        add("ready", t("mastery.ready", { count }), count);
      }
      break;
    }
    case "goods": {
      const { live } = state().auction;
      if (trained(N.Auctions) && live) {
        if (district.auction.canClose())
          add("ready", t("hall.accept", { price: formatMoney(live.bids.at(-1)!.amount) }));
        else add("notice", t("hall.view.hall"));
      }
      break;
    }
    case "work": {
      add("ready", t("work.letters"), journey.pending().length);
      if (trained(N.Honors)) {
        const honors = journey
          .licenses()
          .filter((path) => !state().work.honors.includes(path) && office.earned[path]() >= office.targets[path]);
        add("ready", t("work.collect"), honors.length);
      }
      const { story } = office;
      const task = story.story().active;
      if (!online.seat() && trained(N.Story) && story.available()) {
        if (!task) add("notice", t("night.title"));
        else if (story.fulfilled(task)) add("ready", t("night.secured"));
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
    case "crafting": {
      if (editionReady()) add("ready", t("editions.archive"));
      if (trained(N.Apprentices)) {
        const { line } = fabrication.bench();
        if (line && apprenticeStalled(line)) add("notice", t("bench.needs"));
      }
      break;
    }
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
      const { offer, tender, invoice } = state().neighbors;
      if (localContact()) {
        if (offer) add("notice", t("neighbor.invite"));
        if (trained(N.Fairs) && tender && inventory.resources()[tender.good] >= 1) add("ready", t("neighbor.tender"));
        if (
          (invoice?.phase === "cleared" || invoice?.phase === "default") &&
          (!online.seat() || online.creditor() === online.seat())
        )
          add(invoice.phase === "default" ? "urgent" : "ready", t(`neighbor.invoice.${invoice.phase}`));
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
      if (online.chair() && online.seat() !== online.chair()) break;
      const { due, ticket, hearing } = state().council;
      if (!due && hearing === 3) add("ready", t("council.count"));
      else if (!due && ticket && hearing < 3) add("notice", t("council.guide.hearing"));
      break;
    }
    case "company": {
      const { name, project, remaining, deadline, strikes, staff } = district.company();
      if (!name) add("ready", t("firm.register"));
      if (project) {
        const urgent = deadline - state().cycle <= 2;
        const deliverable = goods.some((g) => remaining[g] && inventory.resources()[g] >= 1);
        if (deliverable) add(urgent ? "urgent" : "ready", t("firm.supply"));
        else if (urgent) add("urgent", t(`firm.job.${project}`));
      }
      if (strikes && !staff.length) add("notice", t("firm.quit"));
      const slots = Math.min(crew.capacity() - crew.active(), roles.filter(crew.canAssign).length);
      add("ready", t("ops.desk.crew"), slots);
      break;
    }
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
