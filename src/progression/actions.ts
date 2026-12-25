import { batch, createComputed, createMemo, untrack } from "solid-js";
import type { Game } from "../routes/game/createGame";
import { goods, type Plan } from "../economy/district";
import { recipes, type trades } from "../economy/fabrication";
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
  homes: N.CityPlanning,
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

// Apply the same rules to buttons, keyboard controls and server commands.
// Internal settlement (payroll, automatic production, interest) uses the
// underlying functions, never a simulated click.
type Rules<T> = {
  [K in keyof T]?: T[K] extends (...args: infer A) => unknown ? N | ((...args: A) => N | null) : never;
};
export function gateActions({ actor, district: d, economy: e, requireSkill: block }: Game) {
  const { progression: p, inventory } = actor;
  const { office } = e;
  const { fabrication: f, bank, auction } = d;
  const ready = p.isComplete;
  // Both independent study and automatic research plans can finish a
  // subject. Count the change in the library once, including group plans.
  const subjects = createMemo(() => d.academy().tech.length);
  createComputed(() => {
    const learned = subjects() - untrack(p.metrics).Studies;
    if (learned > 0) p.addMetric(M.Studies, learned);
  });
  const first = () => p.origin();
  function guard<T extends object>(owner: T, rules: Rules<T>, practice: Partial<Record<keyof T, M>> = {}) {
    for (const key of Object.keys(rules) as (keyof T)[]) {
      const rule = rules[key] as N | ((...args: unknown[]) => N | null);
      const metric = practice[key];
      const fn = owner[key] as (...args: unknown[]) => unknown;
      Reflect.set(owner, key, (...args: unknown[]) =>
        batch(() => {
          const needed = typeof rule === "function" ? Reflect.apply(rule, owner, args) : rule;
          if (!needed || !ready(needed)) {
            if (needed) block(needed);
            return;
          }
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
              // Empty project loads and declined offers can change the district
              // without delivering anything.
              if ((key === "supply" || key === "respond") && !goods.some((g) => inventory.resources()[g] < stock[g]))
                return result;
              if (metric === M.Builds) {
                // The starter waiver can be reused. Only the first free shop earns practice.
                const firstBuild = !p.metrics().Builds;
                const sites = key === "construct" ? before.blueprint : [{ i: args[0] as number }];
                const plots = d.state().plots;
                const built = sites.filter(({ i }) => plots[i] && (plots[i].paid || firstBuild));
                p.addMetric(metric, built.length);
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
  guard(
    office.household,
    {
      move: N.Housing,
      enable: N.Housing,
      refill: N.Housing,
      drink: N.Housing,
      tailor: N.Tailoring,
      improve: N.Renovation,
    },
    { move: M.Actions, refill: M.Actions, tailor: M.Actions, improve: M.Actions },
  );
  guard(e.routines, { run: (id) => (id === "read" ? N.Reading : N.PersonalDevelopment) }, { run: M.Actions });
  guard(e, { makeResource: (g) => handSkills[g], eatFood: first, useMedicine: first });
  const blueprint = (kind: Plan) => (ready(N.Blueprints) ? buildingSkills[kind] : N.Blueprints);
  guard(
    d,
    {
      trade: (g, n, side) =>
        g === "Food" && n === 1 && side === "sale" && ready(N.Crafting) ? N.Crafting : N.Wholesale,
      build: (_, kind) => buildingSkills[kind],
      maintain: N.Entrepreneur,
      setCap: N.Warehousing,
      equip: N.Tooling,
      manage: (_, op) => (op === "upgrade" ? N.Renovations : N.Entrepreneur),
      move: N.Roads,
      pave: N.Roads,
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
      specialize: N.Mentoring,
      learn: N.Science,
      publish: N.Publishing,
      licensePatent: N.Patents,
      fieldTrial: N.Trials,
      teach: N.Teaching,
      selectPerk: N.Scholarships,
      planResearch: N.ResearchPlan,
      tutor: N.Teaching,
      respond: N.Neighbors,
      resolveInvoice: N.Neighbors,
      answerEvent: N.Crisis,
    },
    {
      trade: M.Sales,
      build: M.Builds,
      construct: M.Builds,
      dispatch: M.Shipments,
      maintain: M.Actions,
      deliverTender: M.Actions,
      invest: M.Actions,
      fundWonder: M.Actions,
      bidFor: M.Actions,
      supply: M.Actions,
      publish: M.Actions,
      fieldTrial: M.Actions,
      teach: M.Actions,
      respond: M.Actions,
      answerEvent: M.Actions,
    },
  );
  guard(d.crew, { assign: N.Management }, { assign: M.Assignments });
  guard(
    d.logistics,
    {
      recruit: N.Staffing,
      employ: N.Staffing,
      setWage: N.Staffing,
      automate: N.Automation,
      tend: N.Automation,
      upgradeLine: N.Automation,
      connect: N.Rail,
    },
    { upgradeLine: M.Actions },
  );
  guard(
    d.residents,
    {
      lobby: N.Outreach,
      post: N.Retail,
      relief: N.Labor,
      bargain: N.Labor,
      settleStrike: N.Labor,
      craftRetail: N.Retail,
    },
    { lobby: M.Actions, relief: M.Actions, bargain: M.Actions },
  );
  // An apprentice can exhaust today's stock and start making components
  // tomorrow. Check the entire recipe, including parts already in stock.
  const missingTrade = (item: keyof typeof recipes): N | undefined => {
    const { trade, parts } = recipes[item];
    if (!ready(workshopSkills[trade])) return workshopSkills[trade];
    for (const part of Object.keys(parts) as (keyof typeof recipes)[]) {
      const missing = missingTrade(part);
      if (missing) return missing;
    }
  };
  guard(
    f,
    {
      craft: (item) => workshopSkills[recipes[item].trade],
      sell: N.Engineering,
      deliver: N.Artisan,
      tune: N.Artisan,
      assign: (item) =>
        ready(N.Apprentices) && f.bench().line !== item ? (missingTrade(item) ?? N.Apprentices) : N.Apprentices,
      specialize: (trade) => (ready(N.Artisan) ? workshopSkills[trade] : N.Artisan),
      install: N.Tooling,
      use: N.Engineering,
    },
    { craft: M.Batches, sell: M.Actions, deliver: M.Actions, tune: M.Actions, install: M.Actions },
  );
  guard(f.editions, { launch: N.Editions, markdown: N.Editions, archive: N.Editions }, { launch: M.Actions });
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
      shares: M.Banking,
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
  guard(bank.disclosures, { open: N.Directors, answer: N.Directors }, { answer: M.Actions });
  guard(auction, { list: N.Auctions, close: N.Auctions, swap: N.Barter }, { list: M.Actions, swap: M.Actions });
  guard(
    auction.desk,
    { spot: N.Barter, place: N.TradeDesk, first: N.TradeDesk, toggle: N.TradeDesk, cancel: N.TradeDesk },
    { spot: M.Actions },
  );
}
