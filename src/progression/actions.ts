import { batch, createComputed, createMemo, untrack } from "solid-js";
import type { Game } from "../routes/game/createGame";
import type { Plan } from "../economy/district";
import { recipes, type Item, type trades } from "../economy/fabrication";
import { futures } from "../economy/finance";
import { jobSkills } from "../economy/jobs";
import { handSkills, ProgressionMetric as M, ProgressionNode as N } from "./data";

export const buildingSkills: Record<Plan, N> = {
  farm: N.Entrepreneur,
  mill: N.Entrepreneur,
  clinic: N.Clinics,
  forge: N.Foundries,
  works: N.Factories,
  turbine: N.Power,
  substation: N.Power,
  yard: N.Rail,
  depot: N.Warehousing,
  vault: N.Warehousing,
  park: N.CityPlanning,
  homes: N.Housebuilding,
  hall: N.CityPlanning,
  college: N.Campus,
  office: N.Campus,
  road: N.Roads,
};
export const workshopSkills: Record<(typeof trades)[number], N> = {
  bakery: N.Engineering,
  laboratory: N.Laboratory,
  mill: N.Textiles,
  foundry: N.Metalwork,
  printingHouse: N.Printing,
  railshop: N.Railshop,
};

// An apprentice can exhaust today's stock and start making components
// tomorrow. Check the entire recipe, including parts already in stock.
export function canProduce(item: Item, trained: (node: N) => boolean): boolean {
  const { trade, parts } = recipes[item];
  return trained(workshopSkills[trade]) && (Object.keys(parts) as Item[]).every((part) => canProduce(part, trained));
}

// Apply the same rules to buttons, keyboard controls and server commands.
// Internal settlement (payroll, automatic production, interest) uses the
// underlying functions, never a simulated click.
type Rules<T> = {
  [K in keyof T]?: T[K] extends (...args: infer A) => unknown ? N | ((...args: A) => N | null) : never;
};
export function gateActions({ actor, district: d, economy: e }: Game) {
  const { progression: p, inventory } = actor;
  const { office } = e;
  const { fabrication: f, bank, auction } = d;
  const ready = p.isComplete;
  p.connect({
    ready: (id) => !d.requirements({ tree: "skill", id }).length,
    factor: (id) => d.learningFactor({ tree: "skill", id }),
  });
  // Both independent study and automatic research plans can finish a
  // subject. Count the change in the library once, including group plans.
  const subjects = createMemo(() => d.academy().tech.length + d.academy().theories.length);
  createComputed(() => {
    const learned = subjects() - untrack(p.metrics).Studies;
    if (learned > 0) p.addMetric(M.Studies, learned);
  });
  const first = () => p.origin();
  function guard<T extends object>(owner: T, rules: Rules<T>, milestones: Partial<Record<keyof T, M>> = {}) {
    for (const key of Object.keys(rules) as (keyof T)[]) {
      const rule = rules[key] as N | ((...args: unknown[]) => N | null);
      const metric = milestones[key];
      const fn = owner[key] as (...args: unknown[]) => unknown;
      Reflect.set(owner, key, (...args: unknown[]) =>
        batch(() => {
          const needed = typeof rule === "function" ? Reflect.apply(rule, owner, args) : rule;
          if (!needed || !d.canUse(needed)) return;
          if (!metric) return fn(...args);
          return untrack(() => {
            const before = d.state(),
              stock = inventory.resources(),
              cash = inventory.circulation.state(),
              needs = actor.needs.needs();
            const result = fn(...args);
            if (
              before !== d.state() ||
              stock !== inventory.resources() ||
              cash !== inventory.circulation.state() ||
              needs !== actor.needs.needs()
            ) {
              if (metric === M.Sales) {
                if (ready(N.Wholesale)) {
                  p.addMetric(M.Sales, 1);
                  const gross =
                    key === "sell"
                      ? d.state().fabrication.revenue - before.fabrication.revenue
                      : Math.abs(inventory.resources().Money - stock.Money);
                  p.addMetric(M.Turnover, gross);
                } else if (key === "trade") p.addMetric(M.FoodSales, 1);
              } else if (metric === M.Builds) {
                const sites = key === "construct" ? before.blueprint : [{ i: args[0] as number }];
                const plots = d.state().plots;
                for (const { i } of sites) {
                  const plot = plots[i];
                  if (!plot) continue;
                  p.addMetric(M.Builds, 1);
                  p.addMetric(M.Construction, plot.paid);
                }
              } else if (key === "closeFuture") {
                // Opening and immediately closing at the same mark returns all margin.
                const closed = d.state().finance.lastFuture!;
                const opened = before.finance.futures.find((f) => f.id === closed.id)!;
                if (closed.entry !== closed.close || opened.due < before.cycle + futures.cycles) p.addMetric(metric, 1);
              } else p.addMetric(metric, 1);
            }
            return result;
          });
        }),
      );
    }
  }
  guard(office, { shift: (job) => jobSkills[job], clock: N.Duty, award: N.Honors, reply: N.Negotiation });
  guard(office.story, { accept: N.Story, aid: N.Story, signOff: N.Story });
  guard(office.household, {
    move: N.Housing,
    enable: N.Housing,
    refill: N.Housing,
    drink: N.Housing,
    tailor: N.Tailoring,
    improve: N.Renovation,
  });
  guard(e.routines, { run: (id) => (id === "read" ? N.Reading : N.PersonalDevelopment) });
  guard(e, { makeResource: (g) => handSkills[g], eatFood: first, useMedicine: first });
  const blueprint = (kind: Plan) => (ready(N.Blueprints) ? buildingSkills[kind] : N.Blueprints);
  guard(
    d,
    {
      trade: (g, n, side) => (g === "Food" && n === 1 && side === "sale" ? first() : N.Wholesale),
      build: (_, kind) => buildingSkills[kind],
      maintain: N.Entrepreneur,
      setCap: N.Warehousing,
      equip: N.Tooling,
      manage: (_, op) => (op === "upgrade" ? N.Renovations : N.Entrepreneur),
      move: N.Roads,
      pave: N.Roads,
      paveStone: () => (ready(N.Quarrying) ? N.Roads : null),
      sketch: (_, kind) => blueprint(kind),
      unplan: N.Blueprints,
      discard: N.Blueprints,
      construct: () =>
        d
          .draft()
          .map(({ kind }) => blueprint(kind))
          .find((n) => !ready(n)) ?? N.Blueprints,
      visit: N.Entrepreneur,
      bookmark: N.Entrepreneur,
      annex: N.CityPlanning,
      fund: N.CityPlanning,
      setOrdinance: N.Ordinances,
      fundWonder: N.Wonders,
      setRoute: N.Exports,
      startFair: N.Fairs,
      deliverTender: N.Fairs,
      invest: N.Charters,
      choose: N.Charters,
      dispatch: N.Entrepreneur,
      register: N.Management,
      hire: N.Hiring,
      toggleBenefit: N.Benefits,
      setProfitShare: N.Benefits,
      bidFor: N.Projects,
      supply: N.Projects,
      learn: N.Engineering,
      calculate: N.Engineering,
      derive: N.Science,
      analyze: N.Science,
      write: N.Publishing,
      publish: N.Publishing,
      licensePatent: N.Patents,
      fieldTrial: N.Trials,
      teach: N.Teaching,
      selectPerk: N.Scholarships,
      planResearch: N.ResearchPlan,
      tutor: N.Teaching,
      respond: N.Neighbors,
      partnerTrade: N.Neighbors,
      setPartnerOrder: N.Neighbors,
      resolveInvoice: N.Neighbors,
      answerEvent: N.Crisis,
    },
    {
      trade: M.Sales,
      build: M.Builds,
      construct: M.Builds,
      dispatch: M.Shipments,
      publish: M.Books,
      write: M.Books,
    },
  );
  guard(d.crew, { assign: N.Management }, { assign: M.Assignments });
  guard(d.logistics, {
    recruit: N.Staffing,
    employ: N.LocalHiring,
    setWage: N.Staffing,
    automate: N.Automation,
    tend: N.Automation,
    upgradeLine: N.Automation,
    connect: N.Rail,
  });
  guard(d.residents, {
    lobby: N.Outreach,
    post: N.Retail,
    relief: N.Labor,
    bargain: N.Labor,
    settleStrike: N.Labor,
    craftRetail: N.Retail,
  });
  guard(
    f,
    {
      craft: (item) => workshopSkills[recipes[item].trade],
      sell: (item, quantity) => (quantity === f.lot(item).units || ready(N.Wholesale) ? N.Engineering : null),
      deliver: N.Artisan,
      tune: N.Artisan,
      assign: (item) => (f.bench().line === item || canProduce(item, d.canUse) ? N.Apprentices : null),
      specialize: (trade) => (ready(N.Artisan) ? workshopSkills[trade] : N.Artisan),
      install: N.Tooling,
      use: N.Engineering,
    },
    { craft: M.Batches, sell: M.Sales },
  );
  guard(f.editions, { launch: N.Editions, markdown: N.Editions, archive: N.Editions });
  guard(
    d.council,
    {
      stand: N.Government,
      election: N.Government,
      sign: N.Outreach,
      fund: N.Outreach,
      print: N.Treasury,
      setPublicJobs: N.Services,
      passCharter: N.Legislation,
      commission: N.Services,
      move: (issue) => (issue === "forum" ? N.Government : N.Legislation),
      restructure: N.Treasury,
      bond: N.Treasury,
      enroll: N.Services,
    },
    {
      stand: M.Council,
      sign: M.Council,
      fund: M.Council,
      commission: M.Council,
      election: M.Council,
      move: M.Council,
      enroll: M.Council,
    },
  );
  guard(
    bank,
    {
      borrow: N.Credit,
      buyBond: N.Investment,
      list: N.Listing,
      save: N.Investment,
      renew: N.Credit,
      back: N.Venture,
      vote: N.Listing,
      shares: N.Equity,
      setDirective: N.Directors,
      buyOption: N.Options,
      openFuture: N.Futures,
      closeFuture: N.Futures,
      predict: N.Prediction,
    },
    {
      borrow: M.Banking,
      buyBond: M.Banking,
      save: M.Banking,
      back: M.Banking,
      shares: M.StockDeals,
      buyOption: M.Banking,
      closeFuture: M.Banking,
      predict: M.Banking,
    },
  );
  // Expiry and margin calls settle inside the bank, bypassing manual close.
  const settleBank = bank.tick;
  bank.tick = () => {
    const open = d.state().finance.futures.length;
    settleBank();
    if (open) p.addMetric(M.Banking, open - d.state().finance.futures.length);
  };
  guard(bank.disclosures, { open: N.Directors, answer: N.Directors });
  guard(auction, { list: N.Auctions, close: N.Auctions, swap: N.Barter });
  guard(auction.desk, {
    spot: N.Barter,
    place: N.TradeDesk,
    first: N.TradeDesk,
    toggle: N.TradeDesk,
    cancel: N.TradeDesk,
  });
}
