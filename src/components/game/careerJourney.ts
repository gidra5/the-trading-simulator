import { batch, createEffect, createMemo, createSignal, on, type Accessor } from "solid-js";
import { catalog, products } from "../../economy/auction";
import { roles } from "../../economy/company";
import { stages } from "../../economy/district";
import { principals } from "../../economy/finance";
import { invitations } from "../../economy/jobs";
import { program, research } from "../../economy/knowledge";
import { t } from "../../i18n/game";
import { online } from "../../partners/online";
import { careerPaths, ProgressionNode, type CareerPath } from "../../progression/data";
import { actor, district, economy } from "../../routes/game/state";
import { observingCouncil, readyMastery } from "./attention";
import type { Tab } from "./Header";
import { formatMoney } from "./format";

const { office } = economy;
const { state } = district;
type Destination = Tab | "school";
type View = "licenses" | "skills" | "school" | "careerGraph";

export const skillTabs: Partial<Record<ProgressionNode, Tab>> = {
  Entrepreneur: "economy",
  LocalHiring: "economy",
  Housebuilding: "economy",
  Government: "government",
  Trading: "market",
  Management: "company",
  Investment: "invest",
  Engineering: "crafting",
  RecipePlanning: "crafting",
  BatchPlanning: "crafting",
  Smithing: "crafting",
  Apothecary: "crafting",
  Machining: "crafting",
  PersonalDevelopment: "life",
  Handwork: "work",
  Crafting: "crafting",
  Forestry: "crafting",
  Quarrying: "crafting",
  Prospecting: "crafting",
  CopperMining: "crafting",
  Wholesale: "goods",
  Neighbors: "neighbors",
};

const earnCash = () =>
  actor.progression.isComplete(ProgressionNode.Handwork)
    ? {
        tab: "work" as const,
        hint: t(district.employed() ? "work.next.contract" : "work.next.cash"),
      }
    : { tab: "crafting" as const, hint: t("opening.sale") };

// Resolve the next action against the same queues and balances the destination uses.
function nextAction(path: CareerPath): { tab: Destination; hint: string } | null {
  const { auction, company, council, finance, contracts, deliveries, plots, stage, cycle } = state();
  const wallet = actor.inventory.resources().Money;
  switch (path) {
    case ProgressionNode.Entrepreneur: {
      const floor = stages[stage];
      if (!floor) return null;
      if (!Object.keys(plots).length && !deliveries) return { tab: "economy", hint: t("guide.Entrepreneur") };
      if (deliveries < floor.deliveries)
        return {
          tab: "economy",
          hint: contracts.some(district.canDispatch)
            ? t("work.next.dispatch")
            : t("work.next.freight", { count: deliveries, goal: floor.deliveries }),
        };
      if (!actor.progression.isComplete(ProgressionNode.Charters)) return null;
      return { tab: "economy", hint: t("work.next.tower", { amount: formatMoney(floor.cash) }) };
    }
    case ProgressionNode.Trading: {
      if (actor.account.recurringActive()) return { tab: "market", hint: t("work.next.recurring") };
      if (actor.account.activeOrders().length) return { tab: "market", hint: t("work.next.orders") };
      if (actor.account.portfolio().Stock) return { tab: "market", hint: t("work.next.exit") };
      if (actor.account.withdrawable()) return { tab: "market", hint: t("work.next.buy") };
      if (!wallet) return earnCash();
      return { tab: "market", hint: t("work.next.deposit") };
    }
    case ProgressionNode.Engineering: {
      if (!actor.progression.isComplete(ProgressionNode.Auctions))
        return { tab: "crafting", hint: t("progression.node.description.Engineering") };
      if (auction.live)
        return { tab: "goods", hint: t(district.auction.canClose() ? "work.next.close" : "work.next.bids") };
      const product = products.find((id) => district.auction.canList(id, false));
      if (product) return { tab: "goods", hint: t("work.next.list", { item: t(`hall.product.${product}`) }) };
      const { cargo } = catalog.radio;
      if (district.has(cargo)) return { tab: "goods", hint: t("work.next.auctionFunds") };
      return { tab: "crafting", hint: t("work.next.parts", { tools: cargo.Tools!, timber: cargo.Commodities! }) };
    }
    case ProgressionNode.Management:
      if (!company.name) return { tab: "company", hint: t("guide.Management") };
      if (roles.some(district.crew.canAssign)) return { tab: "company", hint: t("work.next.run") };
      return { tab: "company", hint: t("work.next.bookings", { count: district.crew.active() }) };
    case ProgressionNode.Investment: {
      if (finance.savings) return { tab: "invest", hint: t("work.next.mature", { cycle: finance.savingsDue }) };
      if (wallet < principals[0]) return earnCash();
      const amount = principals.findLast((n) => wallet >= n)!;
      return { tab: "invest", hint: t("work.next.certificate", { amount: formatMoney(amount), cycle: cycle + 12 }) };
    }
    case ProgressionNode.Science: {
      const { tech, books } = district.academy();
      const next = program("library", tech)[0];
      if (next)
        return {
          tab: "school",
          hint: t("work.next.study", { subject: t(`school.tech.${next}`), points: research[next].points }),
        };
      if (!actor.progression.isComplete(ProgressionNode.Publishing)) return null;
      const book = tech.find((id) => !books.includes(id));
      return {
        tab: "school",
        hint: book
          ? t("work.next.publish", { subject: t(`school.tech.${book}`), points: district.bookCost() })
          : t("work.next.subject"),
      };
    }
    case ProgressionNode.Handwork:
      return {
        tab: "work",
        hint: t(
          district.employed()
            ? "work.next.contract"
            : actor.progression.isComplete(ProgressionNode.Duty)
              ? "work.next.handwork"
              : "opening.papers",
        ),
      };
    case ProgressionNode.PersonalDevelopment:
      return {
        tab: "life",
        hint: Object.values(actor.needs.needs()).every((value) => value >= 80)
          ? t("work.next.healthy")
          : t("guide.PersonalDevelopment"),
      };
    case ProgressionNode.Government:
      if (observingCouncil()) return { tab: "government", hint: t("work.next.observe") };
      if (council.due) return { tab: "government", hint: t("council.guide.wait") };
      if (council.hearing === 3) return { tab: "government", hint: t("council.guide.vote") };
      return { tab: "government", hint: t(council.ticket ? "council.guide.hearing" : "guide.Government") };
  }
}

export function createCareerJourney(active: Accessor<Tab>, go: (tab: Tab) => void) {
  const [target, setTarget] = createSignal<ProgressionNode>();
  const openSkill = (node: ProgressionNode) =>
    batch(() => {
      setView("licenses");
      setTarget(node);
      go("skills");
    });
  const [picked, pick] = createSignal<CareerPath>();
  const [view, show] = createSignal<View>("licenses");
  const licenses = createMemo(() => careerPaths.filter(actor.progression.isComplete));
  const tabPath = () => licenses().find((key) => key !== ProgressionNode.Engineering && skillTabs[key] === active());
  const pending = createMemo(() =>
    actor.progression.isComplete(ProgressionNode.Negotiation) ? licenses().filter(office.invited) : [],
  );
  // Ancestors survive a challenge win but change on reset, load or succession.
  // Room snapshots recreate the array on each poll, so follow the player’s seat online.
  const owner = createMemo(() => {
    const room = online.room();
    return room ? `${room.id}/${room.seat}` : state().campaign.ancestors;
  });
  createEffect(
    on(
      owner,
      () => {
        pick(undefined);
        setTarget(undefined);
        setView("licenses");
      },
      { defer: true },
    ),
  );
  createEffect(
    on(active, (tab) => {
      if (tabPath()) pick(undefined);
      if (tab !== "skills") {
        setView("licenses");
        setTarget(undefined);
      }
    }),
  );
  const focus = createMemo(() => {
    const path = picked();
    if (path && licenses().includes(path)) return path;
    if (active() === "work" && pending().length) return pending()[0];
    return tabPath() ?? pending()[0] ?? licenses().find((key) => !state().work.honors.includes(key)) ?? licenses()[0];
  });
  function setView(next: View) {
    if (next === "skills" && view() !== next) {
      const ready = readyMastery();
      if (ready.length && !ready.includes(focus())) pick(ready[0]);
    }
    show(next);
  }
  const open = (destination: Destination | "training") =>
    batch(() => {
      if (destination === "school" || destination === "training") {
        pick(focus());
        setView(destination === "school" ? "school" : "skills");
        go("skills");
      } else go(destination);
    });
  const step = (path: CareerPath) => {
    const { deals, honors } = state().work;
    const goal = invitations[path].threshold;
    const score = office.earned[path]();
    const progress = path === ProgressionNode.Trading ? actor.progression.metrics().Trades : score;
    const invited = pending().includes(path);
    const awarded = honors.includes(path);
    const ready = score >= office.targets[path];
    return {
      progress: Math.min(goal, progress),
      goal,
      invited,
      deal: deals[path],
      next: (!deals[path] && progress >= goal) || awarded || ready ? null : nextAction(path),
    };
  };
  return { active, target, openSkill, focus, licenses, pending, pick, step, open, view, setView };
}

export type CareerJourney = ReturnType<typeof createCareerJourney>;
