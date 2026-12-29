import { createEvents, newCivicEvent, tickEvent } from "./events";
import { headline, newChronicle, sampleCity } from "./chronicle";
import type { VentureKind } from "../partners/contracts";
import { createResidents, type Storefront } from "./residents";
import { averageProsperity, emptyGoods, type Sector } from "./circulation";
import { createFabrication, items, newFabrication, recipes } from "./fabrication";
import { createLogistics, newNetwork, warehouseLimit } from "./logistics";
import { newWork } from "./jobs";
import { nightLineDemand } from "./story";
import { newCouncil, createCouncil } from "./council";
import { careerPaths, handSkills, ProgressionNode, type CareerPath } from "../progression/data";
import { energizedCells, zoning } from "./zoning";
import { forecast, seasonAt, weatherOutput } from "./weather";
import { validCell } from "./world";
import { adjoining, landAt, developable } from "./terrain";
import { challenges, dynastyCrests, foundingRecord, newCampaign, studyGain, type Mode } from "./campaign";
import { createAuction, newAuction } from "./auction";
import { boardDirective, createFinance, newFinance, type FinanceEntry } from "./finance";
import {
  canAnnex,
  completedLandmarks,
  wonderStages,
  type Wonder,
  type Ordinance,
  concessions,
  newMetropolis,
  landmarks,
  boroughs,
  boroughOf,
  offsetOf,
  localPlots,
  type Borough,
  type Expansion,
} from "./metropolis";
import {
  newAcademy,
  trials,
  fieldGuides,
  drawPerks,
  research,
  thresholds,
  masteryCost,
  type Mastery,
  program,
  type Perk,
  type Technology,
} from "./knowledge";
import {
  newNeighbors,
  stepNeighbors,
  neighborPrice,
  createResponse,
  tenderPool,
  reservedCash,
  neighborsByBorough,
  intakeRoom,
  type PartnerSide,
} from "./neighbors";
import { batch, createComputed, createMemo, createSignal } from "solid-js";
import { createCrew, newCompany, wages, progressBid, type Role, type Project } from "./company";
import { clamp, sameItems } from "../utils";
import { createRng } from "../rng";
import { Resource, type InventoryState } from "./inventory";

const { Food, Commodities, Medicine, Tools, Engines, Stone, Iron, Copper, Money } = Resource;
// Freight yards order goods that can be supplied by a staffed building.
const freightGoods = [Food, Commodities, Medicine, Tools, Engines] as const;
export const goods = [...freightGoods, Stone, Iron, Copper] as const;
export type Good = (typeof goods)[number];
export const rawGoods = [Food, Commodities, Stone, Iron, Copper] as const;
export type RawGood = (typeof rawGoods)[number];
export const isRawGood = (g: Good): g is RawGood => rawGoods.some((raw) => raw === g);
export type Cargo = Partial<Record<Good, number>>;
export const buildings = [
  "farm",
  "mill",
  "clinic",
  "forge",
  "works",
  "turbine",
  "depot",
  "homes",
  "park",
  "college",
  "office",
  "vault",
  "yard",
  "substation",
  "hall",
] as const;
export type Building = (typeof buildings)[number];
export type Plan = Building | "road";
export const shopGear = ["belt", "meter", "dynamo", "lathe", "robot"] as const;
type ShopGear = (typeof shopGear)[number];
export const stockCaps = [20, 40, 80, 160] as const;
type StockCap = (typeof stockCaps)[number];
type Facility = {
  cap: StockCap | null;
  gear: ShopGear | null;
  wear: number;
  kind: Building;
  level: number;
  paused: boolean;
  paid: number;
};
type Recipe = { unlock: number; cost: number; inputs: Cargo; output: Good | null; units: number };
export const plans: Record<Building, Recipe> = {
  farm: { unlock: 0, cost: 32, inputs: {}, output: Food, units: 3 },
  mill: { unlock: 0, cost: 36, inputs: {}, output: Commodities, units: 2 },
  clinic: { unlock: 1, cost: 80, inputs: { Food: 2 }, output: Medicine, units: 1 },
  forge: { unlock: 2, cost: 125, inputs: { Commodities: 2 }, output: Tools, units: 1 },
  vault: { unlock: 3, cost: 145, inputs: {}, output: null, units: 0 },
  yard: { unlock: 5, cost: 260, inputs: {}, output: null, units: 0 },
  substation: { unlock: 6, cost: 140, inputs: {}, output: null, units: 0 },
  hall: { unlock: 4, cost: 160, inputs: {}, output: null, units: 0 },
  depot: { unlock: 3, cost: 165, inputs: {}, output: null, units: 0 },
  turbine: { unlock: 5, cost: 270, inputs: {}, output: null, units: 0 },
  homes: { unlock: 2, cost: 96, inputs: {}, output: null, units: 0 },
  park: { unlock: 4, cost: 135, inputs: {}, output: null, units: 0 },
  college: { unlock: 5, cost: 520, inputs: {}, output: null, units: 0 },
  office: { unlock: 9, cost: 960, inputs: {}, output: null, units: 0 },
  works: { unlock: 7, cost: 480, inputs: { Tools: 2, Medicine: 1 }, output: Engines, units: 1 },
};
export const handRecipes: Record<Good, Cargo> = {
  Food: plans.farm.inputs,
  Commodities: plans.mill.inputs,
  Medicine: plans.clinic.inputs,
  Stone: {},
  Iron: {},
  Copper: {},
  Tools: { Commodities: 1, Stone: 1 },
  Engines: { Tools: 2, Iron: 2, Copper: 1 },
};

export const charters = ["maker", "merchant", "broker"] as const;
export type Charter = (typeof charters)[number];
export const basePrice = {
  Food: 3,
  Commodities: 5,
  Medicine: 12,
  Tools: 18,
  Engines: 80,
  Stone: 2,
  Iron: 7,
  Copper: 9,
};
export const baseValue = (cargo: Cargo) => goods.reduce((v, g) => v + (cargo[g] ?? 0) * basePrice[g], 0);
const events = {
  Food: "picnic",
  Commodities: "repairs",
  Medicine: "fever",
  Tools: "expedition",
  Engines: "regatta",
  Stone: "masonry",
  Iron: "steel",
  Copper: "wiring",
} as const;
const towns = ["orchard", "quarry", "station"] as const;
type Town = (typeof towns)[number];
type Contract = { town: Town; cargo: Cargo; reward: number; due: number };
type Sale = { reserve: number; floor: number };
type Ledger = {
  cycle: number;
  amount: number;
  kind:
    | FinanceEntry
    | "auction"
    | "street"
    | "retail"
    | "rent"
    | "annex"
    | "tuition"
    | "neighbor"
    | "royalties"
    | "patent"
    | "wages"
    | "bid"
    | "award"
    | "refund"
    | "sale"
    | "advert"
    | "order"
    | "route"
    | "purchase"
    | "build"
    | "salvage"
    | "project";
};
export const stages: { deliveries: number; cash: number; cargo: Cargo }[] = [
  { deliveries: 3, cash: 140, cargo: { Commodities: 20, Food: 12 } },
  { deliveries: 7, cash: 480, cargo: { Tools: 16, Medicine: 12 } },
  { deliveries: 12, cash: 1400, cargo: { Engines: 16, Medicine: 24, Food: 40 } },
];
export const cycleMs = 6000;
const cyclesPerTide = 12;
const emptyRound = { deadline: 0, delivered: 0, produced: 0, exports: 0 };
const initial = () => ({
  civicEvent: newCivicEvent(),
  chronicle: newChronicle(),
  work: newWork(),
  network: newNetwork(),
  fabrication: newFabrication(),
  council: newCouncil(),
  orientation: 0,
  campaign: newCampaign(),
  league: { ...emptyRound, round: 0, misses: 0 },
  company: newCompany(),
  metro: newMetropolis(),
  finance: newFinance(),
  auction: newAuction(),
  academy: newAcademy(),
  neighbors: newNeighbors(),
  cycle: 0,
  deliveries: 0,
  stage: 0,
  legacy: 0,
  charter: null as Charter | null,
  roads: [] as number[],
  blueprint: [] as { i: number; kind: Plan }[],
  plots: {} as Record<number, Facility>,
  contracts: [] as Contract[],
  routes: {} as Partial<Record<Good, Sale>>,
  partnerOrders: {} as Partial<Record<Borough, PartnerSide>>,
  pressure: emptyGoods(),
  ledger: [] as Ledger[],
  trucks: { orchard: 0, quarry: 0, station: 0 },
  relationships: { orchard: 0, quarry: 0, station: 0 },
  sentiment: 0,
  earned: 0,
  produced: 0,
  expired: 0,
  lastDispatch: -1,
  streak: 0,
});
export type DistrictSnapshot = ReturnType<typeof initial>;

type SharedDistrict = {
  ventureBuff: { project: VentureKind; until: number } | null;
  occupied: Set<number>;
  roads: number[];
  labor: Record<Borough, number>;
  employed: boolean;
  otherShops: number;
  publicShift: boolean;
  directed: (b: Borough, policy: "growth" | "supply") => boolean;
  stores: Storefront[] | null;
  government: boolean;
  deliveries: number;
};

export const createDistrict = (
  inventory: InventoryState,
  seed: () => number,
  quote: () => number,
  trained: (node: ProgressionNode) => boolean,
  founder: { train: (path: ProgressionNode) => void; brokerage: () => number },
) => {
  const [state, set] = createSignal(initial());
  const [shared, share] = createSignal<SharedDistrict | null>(null);
  const { resources, addResource, removeResource, circulation } = inventory;
  const venture = () => {
    const buff = shared()?.ventureBuff;
    return buff && buff.until > state().cycle ? buff.project : null;
  };
  const milestone = (entry: Parameters<typeof headline>[1]) => set((s) => ({ ...s, chronicle: headline(s, entry) }));
  const plots = createMemo(() => state().plots);
  const developed = createMemo(() => {
    const active: number[] = [];
    const counts = new Map<Building, number>();
    Object.entries(plots()).forEach(([i, p]) => {
      if (p.paused) return;
      active.push(+i);
      counts.set(p.kind, (counts.get(p.kind) ?? 0) + 1);
    });
    return { active, counts };
  });
  const count = (kind: Building) => developed().counts.get(kind) ?? 0;
  const metro = () => state().metro;
  const ancestors = createMemo(() => state().campaign.ancestors);
  const crests = createMemo(() => dynastyCrests(ancestors()));
  const policies = createMemo(() => metro().ordinances);
  const campusStudy = createMemo(() => {
    const policy = policies();
    if (!boroughs.some((b) => policy[b] === "campus")) return 0;
    let points = 0;
    for (const i of developed().active) {
      if (policy[boroughOf(i)] !== "campus") continue;
      const { kind } = plots()[i];
      if (kind === "college") points += 3;
      if (kind === "clinic" || kind === "office") points++;
    }
    return points;
  });
  const builder = () => state().campaign.mode === "builder";
  const government = () => trained(ProgressionNode.Government);
  const council = createCouncil(
    state,
    (council) => {
      const previous = state().council;
      set((s) => ({ ...s, council }));
      if (council.wins + council.defeats > previous.wins + previous.defeats)
        milestone({ kind: "election", votes: council.votes });
    },
    seed,
    government,
    circulation,
    () => shared()?.otherShops ?? 0,
  );
  const hasCareer = () => trained(ProgressionNode.Crafting) || careerPaths.some(trained);
  const waiting = () => !builder() && !rush() && !hasCareer() && !state().work.duty;
  const settling = () => !builder() && !rush() && state().orientation < 20;
  const engineer = () => trained(ProgressionNode.Engineering);
  const trader = () => trained(ProgressionNode.Trading);
  const management = () => trained(ProgressionNode.Management);
  const investor = () => trained(ProgressionNode.Investment);
  const science = () => trained(ProgressionNode.Science);
  const rush = () => state().campaign.mode === "rush";
  const permits = () => (builder() ? 48 : state().deliveries);
  const local = (area: Borough) => localPlots(state(), area);
  const academy = () => state().academy;
  const learned = (tech: Technology) => academy().tech.includes(tech);
  const perk = (p: Perk) => academy().perks.includes(p);
  const capacity = createMemo(() => warehouseLimit(state(), count("depot"), count("vault")));
  const land = (i: number) => landAt(seed(), i);
  const powered = createMemo(() => energizedCells(plots()));
  const zone = (i: number) => {
    const site = zoning(plots(), powered(), land, i, policies());
    return plots()[i]?.kind === "homes" && state().council.activeCharter === "greenBelt"
      ? { ...site, livability: site.livability + 1 }
      : site;
  };
  const streets = createMemo(() => state().roads);
  const roads = createMemo(() => new Set([...streets(), ...(shared()?.roads ?? [])]));
  const links = createMemo(() => {
    const reached = new Set<number>();
    const connects = (i: number) => {
      const p = plots()[i];
      return land(i) === "station" || ((p?.kind === "depot" || p?.kind === "yard") && !p.paused);
    };
    for (const i of roads()) if (adjoining(i).some(connects)) reached.add(i);
    for (const i of reached) for (const j of adjoining(i)) if (roads().has(j)) reached.add(j);
    return reached;
  });
  const fair = () => state().league;
  const fairTargets = createMemo(() => {
    const tier = Math.min(fair().round, 8);
    return { delivered: 4 + tier, produced: 180 + 45 * tier, exports: 24 + 12 * tier };
  });
  const startFair = () => {
    if (state().stage < stages.length || fair().deadline || !count("depot") || !Object.keys(state().routes).length)
      return;
    set((s) => ({ ...s, league: { ...s.league, ...emptyRound, deadline: s.cycle + 24 } }));
  };
  const score = (metric: keyof ReturnType<typeof fairTargets>, units: number) => {
    if (!fair().deadline) return;
    const league = { ...fair(), [metric]: fair()[metric] + units };
    const targets = fairTargets();
    if (
      league.delivered >= targets.delivered &&
      league.produced >= targets.produced &&
      league.exports >= targets.exports
    ) {
      league.round++;
      milestone({ kind: "gold", round: league.round });
      league.deadline = 0;
    }
    set((s) => ({ ...s, league }));
  };
  const nextLegacy = () =>
    state().legacy +
    Math.max(
      1,
      Number(state().stage === stages.length) +
        state().work.honors.filter((path) => path !== ProgressionNode.Entrepreneur).length,
    ) +
    fair().round +
    Object.values(metro().levels).filter((level) => level === 3).length;
  const has = (cargo: Cargo) => goods.every((g) => resources()[g] >= (cargo[g] ?? 0));
  const consume = (cargo: Cargo) => {
    for (const g of goods) if (cargo[g]) removeResource(g, cargo[g]!);
  };
  const payers: Record<Ledger["kind"], Sector | "neighbors"> = {
    loan: "bank",
    repayment: "bank",
    bond: "bank",
    maturity: "bank",
    dividend: "bank",
    equity: "bank",
    listing: "bank",
    tax: "bank",
    auction: "auction",
    street: "industry",
    retail: "households",
    rent: "households",
    annex: "industry",
    tuition: "employers",
    neighbor: "neighbors",
    royalties: "employers",
    patent: "neighbors",
    wages: "households",
    bid: "freight",
    award: "freight",
    refund: "freight",
    order: "freight",
    sale: "wholesale",
    route: "wholesale",
    purchase: "wholesale",
    advert: "employers",
    build: "industry",
    salvage: "industry",
    project: "industry",
  };
  const record = (kind: Ledger["kind"], amount: number, earned: number) => {
    if (!inventory.transferCash(payers[kind], amount)) return false;
    if (kind === "wages") circulation.wage(-amount);
    set((s) => ({
      ...s,
      earned: s.earned + earned,
      ledger: [{ cycle: s.cycle, amount, kind }, ...s.ledger.slice(0, 29)],
    }));
    return true;
  };
  const bank = createFinance(
    state,
    (change) => set((s) => ({ ...s, finance: { ...s.finance, ...change } })),
    () => resources().Money,
    (kind, amount) => record(kind, amount, 0),
    investor,
    seed,
    quote,
    circulation.state,
  );
  const log = (kind: Ledger["kind"], amount: number) => {
    const revenue = Math.max(0, kind === "salvage" || kind === "refund" ? 0 : amount);
    if (!record(kind, amount, revenue)) return false;
    if (revenue > 0 && kind !== "wages") {
      const share = Math.round(revenue * company().profitShare) / 100;
      if (share && inventory.transferCash("households", -share)) circulation.wage(share);
      bank.settle(revenue);
    }
    return true;
  };
  const netWorth = () => bank.netWorth() + founder.brokerage();
  const prosperity = () => averageProsperity(circulation.state());
  const checkChallenge = () => {
    const { campaign, cycle, stage, deliveries, council } = state();
    const { mode } = campaign;
    const goal = challenges[mode];
    if (!goal || campaign.finish || !cycle || cycle > goal.cycles) return;
    const won =
      (mode === "rush" && deliveries >= goal.target) ||
      (mode === "winter" && stage >= goal.target) ||
      (mode === "freeport" && netWorth() >= goal.target) ||
      (mode === "commons" && council.wins >= goal.target && prosperity() >= challenges.commons.prosperity);
    if (won)
      batch(() => {
        if (log("award", goal.prize)) set((s) => ({ ...s, campaign: { ...s.campaign, finish: cycle } }));
      });
  };
  // A trade or an election can meet a deadline between simulation steps.
  createComputed(() => {
    const mode = state().campaign.mode;
    if (mode === "freeport" || mode === "commons") checkChallenge();
  });
  const auction = createAuction(
    state,
    (auction) => set((s) => ({ ...s, auction })),
    inventory,
    (amount) => log("auction", amount),
    seed,
    capacity,
    engineer,
    {
      trader,
      index: quote,
      demand: () => event().good,
      quote: (g, n, kind) => quoteTrade(g, n, kind).price,
      execute: (g, n, kind) => trade(g, n, kind),
    },
  );
  const { deliverTender, respond, resolveInvoice, creditTerms } = createResponse(
    () => state().neighbors,
    (neighbors) => set((s) => ({ ...s, neighbors })),
    inventory,
    (amount) => log("neighbor", amount),
    ({ borough, closes }) => state().cycle <= closes - 6 || boardDirective(state().finance, borough) !== null,
  );
  const updateSchool = (change: Partial<ReturnType<typeof newAcademy>>) =>
    set((s) => ({ ...s, academy: { ...s.academy, ...change } }));
  const offered = createMemo(() =>
    state().earned >= thresholds[academy().perks.length] ? drawPerks(seed(), academy().perks) : [],
  );
  const selectPerk = (pick: Perk) => {
    if (offered().includes(pick)) updateSchool({ perks: [...academy().perks, pick] });
  };
  const canMaster = (path: CareerPath) => trained(path) && !!state().work.deals[path] && !academy().mastery[path];
  const specialize = (path: CareerPath, track: Mastery) => {
    if (!canMaster(path) || academy().points < masteryCost) return;
    updateSchool({ points: academy().points - masteryCost, mastery: { ...academy().mastery, [path]: track } });
  };
  const study = (amount: number) => {
    if (amount > 0) {
      updateSchool({ points: academy().points + studyGain(state(), amount) });
      followPlan();
    }
  };
  const learn = (tech: Technology) => {
    const { prior, points } = research[tech];
    if (!science() || learned(tech) || (prior && !learned(prior)) || academy().points < points) return;
    updateSchool({
      points: academy().points - points,
      tech: [...academy().tech, tech],
      plan: academy().plan.filter((k) => k !== tech),
    });
  };
  const followPlan = () => {
    for (const tech of academy().plan) {
      if (academy().points < research[tech].points) break;
      learn(tech);
    }
  };
  const planResearch = (goal: Technology | null) => {
    if (!science()) return;
    const next = goal ? program(goal, academy().tech) : [];
    if (!sameItems(next, academy().plan)) updateSchool({ plan: next });
    followPlan();
  };
  const bookCost = () => (academy().mastery.Science === "specialist" ? 20 : 40);
  const royaltyRate = () => (learned("syndication") ? 24 : 14) * (perk("endowment") ? 2 : 1);
  const studyRate = () => (perk("nightSchool") ? 3 : 2) + Number(learned("correspondence"));
  const publish = (tech: Technology) => {
    if (!learned(tech) || !learned("library") || academy().books.includes(tech) || academy().points < bookCost())
      return;
    updateSchool({ points: academy().points - bookCost(), books: [...academy().books, tech] });
  };
  const licensePatent = (area: Borough, tech: Technology) =>
    batch(() => {
      const { neighbors } = state();
      const firm = neighbors.firms[area];
      const { books, licenses } = academy();
      if (!firm.active || !books.includes(tech) || licenses[area] === tech) return;
      updateSchool({ licenses: { ...licenses, [area]: tech } });
      if (!firm.licensed) {
        const partner = { ...firm, licensed: true, trust: Math.min(4, firm.trust + 1) };
        set((s) => ({ ...s, neighbors: { ...neighbors, firms: { ...neighbors.firms, [area]: partner } } }));
      }
    });
  const seminar = (area: Borough) => {
    const { offer, take } = fieldGuides[area];
    const partner = state().neighbors.firms[area];
    if (!science() || !learned("library") || !partner.active || !partner.made || learned(take)) return null;
    return { offer, take, ready: academy().books.includes(offer) };
  };
  const teach = (area: Borough) =>
    batch(() => {
      const invitation = seminar(area);
      if (!invitation?.ready) return;
      const tech = [...academy().tech, invitation.take];
      const goal = academy().plan.at(-1);
      updateSchool({ tech, plan: goal ? program(goal, tech) : [] });
      const { neighbors } = state();
      const firm = neighbors.firms[area];
      const upgraded = { ...firm, level: Math.min(5, firm.level + 1) };
      set((s) => ({ ...s, neighbors: { ...neighbors, firms: { ...neighbors.firms, [area]: upgraded } } }));
      followPlan();
    });
  const tutor = () =>
    batch(() => {
      if (academy().tutorUntil > state().cycle || !science() || resources().Money < 250) return;
      if (!log("tuition", -250)) return;
      updateSchool({ tutorUntil: state().cycle + 20 });
    });
  const unlocked = (g: Good) =>
    engineer() ||
    trader() ||
    management() ||
    (isRawGood(g) && trained(handSkills[g])) ||
    buildings.some((b) => plans[b].output === g && plans[b].unlock <= permits());
  const tide = createMemo(() => Math.floor(state().cycle / cyclesPerTide));
  const event = createMemo(() => {
    const available = goods.filter(unlocked);
    const index = ((seed() % available.length) + tide()) % available.length;
    const good = available[index];
    return { name: events[good], good };
  });
  const untilTide = () => (tide() + 1) * cyclesPerTide;
  const company = () => state().company;
  const updateCompany = (change: Partial<ReturnType<typeof newCompany>>) =>
    set((s) => ({ ...s, company: { ...s.company, ...change } }));
  const crew = createCrew(state, updateCompany, () => resources().Money, log, management);
  const shiftSentiment = (delta: number) => set((s) => ({ ...s, sentiment: clamp(s.sentiment + delta, -0.6, 0.6) }));
  const civic = createEvents(
    state,
    inventory,
    capacity,
    council.relate,
    shiftSentiment,
    study,
    (civicEvent, neighbors, decision) => {
      set((s) => ({ ...s, civicEvent, neighbors }));
      milestone({ kind: "event", event: decision.kind, choice: decision.choice });
    },
  );
  const effect = () => state().civicEvent.effect;
  const hired = (role: Role) => company().staff.includes(role);
  const register = (name: string) => {
    if (!company().name && (permits() >= 4 || management()) && name.trim())
      updateCompany({ name: name.trim().slice(0, 32) });
  };
  const hire = (role: Role) => {
    if (!company().name) return;
    const staff = company().staff;
    updateCompany({ staff: hired(role) ? staff.filter((r) => r !== role) : [...staff, role] });
  };
  const toggleBenefit = (benefit: DistrictSnapshot["company"]["benefits"][number]) => {
    const { name, benefits } = company();
    if (!name) return;
    updateCompany({
      benefits: benefits.includes(benefit) ? benefits.filter((b) => b !== benefit) : [...benefits, benefit],
    });
  };
  const setProfitShare = (profitShare: DistrictSnapshot["company"]["profitShare"]) => {
    if (company().name && company().profitShare !== profitShare) updateCompany({ profitShare });
  };
  const healthPlan = () => company().benefits.includes("healthPlan");
  const training = () => company().benefits.includes("trainingStipend");
  const covered = () =>
    company().staff.length +
    Object.keys(state().network.shops).filter((key) => !plots()[+key].paused && logistics.rate(+key) > 0).length;
  const salaries = () =>
    (healthPlan() ? 2 * covered() : 0) +
    (training() ? 2 : 0) +
    (academy().mastery.Management === "specialist" ? 0.7 : 1) *
      council.wageFactor() *
      company().staff.reduce((sum, r) => sum + wages[r] + (perk("union") ? 3 : 0), 0);
  const bidFor = (project: Project) =>
    batch(() => {
      const c = company();
      const offer = progressBid(project, c.wins[project]);
      if (!c.name || c.project || resources().Money < offer.deposit || (project === "bridge" && !unlocked(Engines)))
        return;
      if (!log("bid", -offer.deposit)) return;
      updateCompany({
        project,
        deadline: state().cycle + offer.cycles,
        remaining: offer.cargo,
        payment: offer.payment,
        deposit: offer.deposit,
      });
    });
  const projectDelivery = () => {
    const c = company();
    const deliveries: Cargo = {};
    const remaining = { ...c.remaining };
    let load = 0;
    for (const g of goods) {
      const need = remaining[g];
      if (!need) continue;
      const units = Math.min(Math.floor(resources()[g]), need);
      if (!units) continue;
      deliveries[g] = units;
      load += units;
      if (units === need) delete remaining[g];
      else remaining[g] = need - units;
    }
    const done = !Object.keys(remaining).length;
    const awaitingFreight = load > 0 && done && circulation.balance("freight") < c.payment + c.deposit;
    return { deliveries, remaining, load, done, awaitingFreight };
  };
  const supply = () =>
    batch(() => {
      const c = company();
      if (!c.project) return;
      const { deliveries, remaining, load, done, awaitingFreight } = projectDelivery();
      if (!load || awaitingFreight) return;
      consume(deliveries);
      if (!done) {
        updateCompany({ remaining });
        return;
      }
      log("refund", c.deposit);
      log("award", c.payment);
      shiftSentiment(0.3);
      updateCompany({ project: null, remaining: {}, wins: { ...c.wins, [c.project]: c.wins[c.project] + 1 } });
    });
  // Walk the same price curve for previews, manual trades and depot sales.
  // A large order cannot lock in the first unit's quote for the entire lot.
  type Trade = "sale" | "purchase" | "route";
  const quoteTrade = (g: Good, amount: number, kind: Trade) => {
    const buying = kind === "purchase";
    const index = state().charter === "broker" ? clamp(quote(), 0.85, 1.3) * 1.12 : 1;
    const policy = effect();
    const medicine = g === Medicine && policy?.kind === "fluOutbreak";
    const demand = medicine && policy.choice === "a" ? 1.2 : 1;
    const sale =
      (metro().wonders.reserve === 2 ? 1.15 : 1) *
      (medicine && policy.choice === "b" ? 1.3 : 1) *
      (policy?.kind === "expoBid" ? 1.12 : 1) *
      (venture() === "exchangeHall" ? 1.08 : 1);
    const base =
      demand *
      circulation.factor(g) *
      council.tradeFactor(buying) *
      basePrice[g] *
      (g === Commodities && seasonAt(state().cycle, state().campaign.mode) === "winter" ? 1.12 : 1) *
      nightLineDemand(state().work.story, g) *
      neighborPrice(state().neighbors, g) *
      (event().good === g ? 1.65 : 1) *
      index;
    const multiplier = buying ? (hired("agent") ? 1.26 : 1.45) : sale * (state().charter === "merchant" ? 1.15 : 1);
    const floor = kind === "route" ? state().routes[g]!.floor : 0;
    let pressure = state().pressure[g];
    let cents = 0;
    let units = 0;
    for (; units < amount; units++) {
      const unit = Math.round(Math.max(1, base * (1 + pressure)) * multiplier * 100);
      if (unit / 100 < floor) break;
      cents += unit;
      pressure = clamp(pressure + (buying ? 0.012 : -0.012), -0.6, 0.3);
    }
    return { units, price: cents / 100, pressure };
  };
  const trade = (g: Good, amount: number, kind: Trade) =>
    batch(() => {
      const buying = kind === "purchase";
      if (
        !unlocked(g) ||
        !Number.isInteger(amount) ||
        amount <= 0 ||
        (buying ? resources()[g] + amount > capacity() : resources()[g] < amount)
      )
        return;
      const { units, price, pressure } = quoteTrade(g, amount, kind);
      if (
        !units ||
        (buying
          ? resources().Money < price || circulation.available(g) < units
          : circulation.balance("wholesale") < price)
      )
        return;
      circulation.move(g, buying ? -units : units, "wallet");
      addResource(g, buying ? units : -units);
      log(kind, buying ? -price : price);
      if (kind === "route") {
        score("exports", units);
        updateMetro({ exported: metro().exported + units });
      }
      set((s) => ({
        ...s,
        pressure: { ...s.pressure, [g]: pressure },
      }));
    });
  const partnerQuote = (area: Borough, side: PartnerSide) => {
    const { neighbors, metro } = state();
    const firm = neighbors.firms[area];
    const active = firm.active && metro.open.includes(area);
    const plan = neighborsByBorough[area];
    const good = side === "buy" ? plan.output : plan.input;
    const sale = quoteTrade(good, 1, "sale").price;
    const purchase = quoteTrade(good, 1, "purchase").price;
    const spread = Math.max(0, purchase - sale);
    // Keep whole-dollar quotes strictly beyond the opposite wholesale price, even when bonuses invert the spread.
    if (side === "buy") {
      const target = Math.ceil(purchase - spread * (0.25 + firm.trust * 0.12));
      const unitPrice = Math.max(1, Math.floor(sale) + 1, Math.min(Math.ceil(purchase), target));
      const space = Math.max(0, Math.floor(capacity() - resources()[good]));
      const maxUnits = active ? Math.min(10, firm.stock, space, Math.floor(resources().Money / unitPrice)) : 0;
      return { good, unitPrice, maxUnits, wholesale: purchase, active };
    }
    const target = Math.floor(sale + spread * (0.2 + firm.trust * 0.12));
    const unitPrice = Math.max(1, Math.min(Math.ceil(purchase) - 1, Math.max(Math.floor(sale), target)));
    const spendable = Math.max(0, firm.cash - reservedCash(neighbors, area));
    const maxUnits = active
      ? Math.min(10, intakeRoom(firm), Math.floor(resources()[good]), Math.floor(spendable / unitPrice))
      : 0;
    return { good, unitPrice, maxUnits, wholesale: sale, active };
  };
  const partnerTrade = (area: Borough, side: PartnerSide, units: number) => {
    const { good, unitPrice, maxUnits } = partnerQuote(area, side);
    if (!Number.isSafeInteger(units) || units < 1 || units > maxUnits) return;
    const total = units * unitPrice;
    batch(() => {
      const buying = side === "buy";
      if (!log("neighbor", buying ? -total : total)) return;
      const { neighbors } = state();
      const firm = { ...neighbors.firms[area] };
      firm.deals++;
      if (buying) {
        addResource(good, units);
        circulation.note("neighbors", "wallet", good, units);
        firm.cash += total;
        firm.stock -= units;
        firm.sold += units;
      } else {
        removeResource(good, units);
        circulation.note("wallet", "neighbors", good, units);
        firm.cash -= total;
        firm.raw += units;
      }
      set((s) => ({ ...s, neighbors: { ...neighbors, firms: { ...neighbors.firms, [area]: firm } } }));
    });
  };
  const setPartnerOrder = (area: Borough, side: PartnerSide | null) => {
    if ((state().partnerOrders[area] ?? null) === side || (side && !metro().open.includes(area))) return;
    const partnerOrders = { ...state().partnerOrders };
    if (side) partnerOrders[area] = side;
    else delete partnerOrders[area];
    set((s) => ({ ...s, partnerOrders }));
  };
  const fillPartnerOrders = () => {
    if (!trained(ProgressionNode.Neighbors)) return;
    for (const [area, side] of Object.entries(state().partnerOrders) as [Borough, PartnerSide][]) {
      const { good, maxUnits } = partnerQuote(area, side);
      const available = side === "sell" && good === Food ? Math.max(0, Math.floor(resources().Food) - 6) : maxUnits;
      const units = Math.min(2, maxUnits, available);
      if (units) partnerTrade(area, side, units);
    }
  };
  const exportRate = () =>
    (metro().wonders.transcontinental === 2 ? 2 : 1) *
    (4 +
      (state().finance.policy === "freight" ? 3 : 0) +
      Math.min(10, company().wins.bridge) +
      (learned("switchyard") ? 3 : 0) +
      (academy().mastery.Entrepreneur === "mentor" ? 8 : 0) +
      (perk("freight") ? 2 : 0));
  const freightRate = () =>
    (1 + 0.08 * boroughs.filter((b) => policies()[b] === "commerce").length) *
    (1 + 0.15 * metro().wonders.transcontinental) *
    (crests().includes("champion") ? 1.1 : 1) *
    (effect()?.kind === "railStrike" ? (effect()?.choice === "a" ? 1.15 : 0.9) : 1) *
    (venture() === "canal" ? 1.1 : 1) *
    (state().council.activeCharter === "transitAct" ? 1.1 : 1) *
    (perk("press") ? 1.25 : 1) *
    (1 + Math.min(count("yard"), 3) * 0.12) *
    (seasonAt(state().cycle, state().campaign.mode) === "fall" ? 1.1 : 1);
  const makeContract = (town: Town): Contract => {
    const { deliveries, cycle, relationships, expired } = state();
    // Give founders a familiar order while they decide whether to staff
    // a second shop. The other yard buys the complementary raw material.
    if (deliveries === 1 && !builder() && !rush()) {
      const owner = Object.entries(state().network.shops).find(([, shop]) => shop.shift === "owner");
      const timber = owner ? state().plots[+owner[0]].kind === "mill" : false;
      const food = town === "orchard" ? !timber : timber;
      return { town, cargo: food ? { Food: 12 } : { Commodities: 8 }, reward: food ? 60 : 66, due: 0 };
    }
    const rng = createRng(seed() + cycle + deliveries * 197 + expired * 53 + towns.indexOf(town) * 117);
    const pool = freightGoods.filter(unlocked);
    const favorite = pool[(towns.indexOf(town) + deliveries) % pool.length];
    const g = rng.sample() < 0.5 ? favorite : pool[Math.floor(rng.sample() * pool.length)];
    const cargo: Cargo = { [g]: Math.ceil(((25 + Math.min(deliveries, 24) * 8) * (1 + rng.sample())) / basePrice[g]) };
    cargo[g] = Math.min(cargo[g]!, 36);
    if (deliveries >= 4 && favorite !== g) cargo[favorite] = Math.ceil(36 / basePrice[favorite]);
    const value = baseValue(cargo);
    return {
      town,
      cargo,
      reward: Math.ceil(value * (1.55 + Math.min(relationships[town], 10) * 0.05)),
      due:
        cycle +
        (rush() ? 9 : 14) +
        (perk("press") ? -4 : 0) +
        Math.min(10, company().wins.metro) +
        Math.floor(rng.sample() * 10),
    };
  };
  const nextStreak = () =>
    state().lastDispatch >= 0 && state().cycle - state().lastDispatch <= 6 ? Math.min(state().streak + 1, 5) : 1;
  const reward = (contract: Contract, streak: number) =>
    Math.round(contract.reward * (1 + (streak - 1) * 0.1) * freightRate());
  const canDispatch = (contract: Contract) =>
    circulation.balance("freight") >= reward(contract, nextStreak()) &&
    state().trucks[contract.town] <= state().cycle &&
    has(contract.cargo);
  const dispatch = (contract: Contract) =>
    batch(() => {
      if (!state().contracts.includes(contract) || !canDispatch(contract)) return;
      const streak = nextStreak();
      const prize = reward(contract, streak);
      if (!log("order", prize)) return;
      consume(contract.cargo);
      const delivery = { ...circulation.state().delivery };
      for (const g of goods)
        if (contract.cargo[g]) {
          delivery[g] += contract.cargo[g]!;
          circulation.note("wallet", "freight", g, contract.cargo[g]!);
        }
      circulation.update({ delivery });
      const { town } = contract;
      const s = state();
      set({
        ...s,
        deliveries: s.deliveries + 1,
        streak,
        lastDispatch: s.cycle,
        trucks: { ...s.trucks, [town]: s.cycle + 3 },
        relationships: { ...s.relationships, [town]: s.relationships[town] + 1 },
      });
      checkChallenge();
      score("delivered", 1);
      shiftSentiment(0.2);
      const contracts = towns
        .slice(0, Math.min(3, permits() + 1))
        .map((t) => state().contracts.find((c) => c !== contract && c.town === t) ?? makeContract(t));
      set((s) => ({ ...s, contracts }));
    });
  const isOpen = (i: number) =>
    validCell(i) &&
    metro().open.includes(boroughOf(i)) &&
    developable(land(i)) &&
    !roads().has(i) &&
    !shared()?.occupied.has(i) &&
    !state().network.sites.some((s) => s.i === i);
  const automation = () => learned("automation") || learned("robotics") || hired("engineer");
  const logistics = createLogistics({
    read: state,
    write: (network) => set((s) => ({ ...s, network })),
    inventory,
    roads,
    labor: (b) => shared()?.labor[b] ?? 0,
    land,
    free: isOpen,
    seed,
    capacity,
    wage: () => council.wageFactor(),
    takeBelt: () => fabrication.take("belt", 1),
    rewardRaise: () => council.relate("labor", 1),
    rapid: () => learned("trucking"),
    automation,
    post: log,
    firms: (firms) => set((s) => ({ ...s, neighbors: { ...s.neighbors, firms } })),
  });
  // Budget for every contracted crew. Actual workshop wages only settle on completed batches.
  const payroll = () =>
    Object.keys(state().network.shops).reduce(
      (total, key) => total + (plots()[+key]?.paused ? 0 : logistics.rate(+key)),
      salaries(),
    );
  const fabrication = createFabrication(
    state,
    (fabrication) => set((s) => ({ ...s, fabrication })),
    inventory,
    log,
    engineer,
    capacity,
    automation,
    study,
  );
  const canTrial = (branch: keyof typeof trials) =>
    science() &&
    fabrication.unlocked() &&
    state().cycle >= academy().trialUntil &&
    trials[branch].kit.every(([item, units]) => fabrication.lot(item).units >= units);
  const fieldTrial = (branch: keyof typeof trials) =>
    batch(() => {
      if (!canTrial(branch)) return;
      const { kit, trades } = trials[branch];
      for (const [item, units] of kit) fabrication.take(item, units);
      const lots = { ...state().fabrication.lots };
      for (const item of items) {
        const lot = lots[item];
        if (lot?.units && trades.includes(recipes[item].trade))
          lots[item] = { ...lot, grade: Math.min(150, lot.grade + 5) };
      }
      set((s) => ({ ...s, fabrication: { ...s.fabrication, lots } }));
      updateSchool({ trialUntil: state().cycle + 8 });
      study(60);
    });
  const residents = createResidents(inventory, state, council, (amount) => log("retail", amount), fabrication.take);
  const roadCost = () => (builder() ? 0 : 3);
  const placeRoad = (i: number) => set((s) => ({ ...s, roads: [...s.roads, i] }));
  const paveStone = (i: number) =>
    batch(() => {
      if (builder() || streets().includes(i) || !isOpen(i) || state().plots[i] || resources().Stone < 1) return;
      removeResource(Stone, 1);
      circulation.note("wallet", "land", Stone, 1);
      placeRoad(i);
    });
  const pave = (i: number) =>
    batch(() => {
      if (streets().includes(i)) {
        set((s) => ({ ...s, roads: s.roads.filter((j) => i !== j) }));
        return;
      }
      if (!isOpen(i) || state().plots[i] || resources().Money < roadCost()) return;
      if (!log("street", -roadCost())) return;
      placeRoad(i);
    });
  const cost = (kind: Building, borough: Borough) => {
    if (builder()) return 0;
    return Math.ceil(
      plans[kind].cost *
        (academy().mastery.Entrepreneur === "specialist" ? 0.8 : 1) *
        (crests().includes("patron") ? 0.85 : 1) *
        (policies()[borough] === "commerce" ? 1.15 : 1),
    );
  };
  const changePlot = (i: number, plot: Facility | null) =>
    set((s) => {
      const plots = { ...s.plots };
      if (plot) plots[i] = plot;
      else delete plots[i];
      return { ...s, plots };
    });
  const build = (i: number, kind: Building) =>
    batch(() => {
      const paid = cost(kind, boroughOf(i));
      if (!isOpen(i) || state().plots[i] || permits() < plans[kind].unlock || resources().Money < paid) return;
      if (!log("build", -paid)) return;
      changePlot(i, { kind, paid, level: 1, paused: false, wear: 0, gear: null, cap: null });
      const { output, units } = plans[kind];
      if (!output) return;
      logistics.open(i);
      if (!builder() && !state().deliveries && logistics.shop(i).shift === "owner") {
        set((s) => ({
          ...s,
          contracts: [{ town: "orchard", cargo: { [output]: units * 2 }, reward: 55, due: 0 }],
        }));
      }
    });
  const draft = createMemo(() => state().blueprint);
  const pricePlan = createMemo(() => {
    let cash = 0;
    for (const { kind, i } of draft()) cash += kind === "road" ? roadCost() : cost(kind, boroughOf(i));
    return cash;
  });
  const unplan = (i: number) => {
    if (draft().some((x) => x.i === i)) set((s) => ({ ...s, blueprint: s.blueprint.filter((x) => x.i !== i) }));
  };
  const sketch = (i: number, kind: Plan) => {
    if (!isOpen(i) || state().plots[i] || (kind !== "road" && permits() < plans[kind].unlock)) return;
    const existing = draft().find((x) => x.i === i);
    if (existing?.kind === kind) return unplan(i);
    set((s) => ({
      ...s,
      blueprint: existing ? s.blueprint.map((x) => (x.i === i ? { i, kind } : x)) : [...s.blueprint, { i, kind }],
    }));
  };
  const discard = () => {
    if (draft().length) set((s) => ({ ...s, blueprint: [] }));
  };
  const construct = () =>
    batch(() => {
      const jobs = draft();
      if (
        resources().Money < pricePlan() ||
        jobs.some(
          ({ i, kind }) => !isOpen(i) || state().plots[i] || (kind !== "road" && permits() < plans[kind].unlock),
        )
      )
        return;
      discard();
      for (const { i, kind } of jobs) {
        if (kind === "road") pave(i);
        else build(i, kind);
      }
    });
  const setCap = (i: number, cap: StockCap | null) => {
    const plot = plots()[i];
    if (plot && plans[plot.kind].output && plot.cap !== cap) changePlot(i, { ...plot, cap });
  };
  const upgradeCost = (p: Facility, i: number) => cost(p.kind, boroughOf(i)) * p.level * 2;
  const equip = (i: number, item: ShopGear | null) =>
    batch(() => {
      const p = plots()[i];
      if (!p || !plans[p.kind].output || p.gear === item || (item && fabrication.lot(item).units < 1)) return;
      if (p.gear === "robot") logistics.removeRobot(i);
      if (p.gear) fabrication.returnItem(p.gear, 1);
      if (item) fabrication.take(item, 1);
      changePlot(i, { ...p, gear: item, wear: item === "robot" ? 0 : p.wear });
    });
  const manage = (i: number, action: "pause" | "upgrade" | "remove") =>
    batch(() => {
      const p = state().plots[i];
      if (!p) return;
      if (action === "remove") {
        const salvage = Math.min(Math.floor(p.paid * 0.65), Math.floor(circulation.balance("industry")));
        if (!log("salvage", salvage)) return;
        if (p.gear) fabrication.returnItem(p.gear, 1);
        logistics.relocate(i, null);
        changePlot(i, null);
      } else if (action === "pause") {
        changePlot(i, { ...p, paused: !p.paused });
        if (circulation.strike() === i) circulation.update({ strike: null });
      } else {
        const amount = upgradeCost(p, i);
        if (!plans[p.kind].output || p.level >= 3 || resources().Money < amount) return;
        if (!log("build", -amount)) return;
        changePlot(i, { ...p, level: p.level + 1, paid: p.paid + amount });
      }
    });
  const useTool = () => {
    removeResource(Tools, 1);
    circulation.note("wallet", "factory", Tools, 1);
  };
  const maintain = (i: number) =>
    batch(() => {
      const p = plots()[i];
      if (!p?.wear) return;
      if (resources().Tools >= 1) useTool();
      else if (!log("build", -8)) return;
      changePlot(i, { ...p, wear: 0 });
    });
  const updateWear = (completed: Set<number>) => {
    const robotics = learned("robotics");
    const paymentDue = !robotics && state().cycle % 10 === 0;
    const service = robotics || (hired("engineer") && (!paymentDue || resources().Tools >= 1));
    if (!completed.size && !service) return;
    const changes: DistrictSnapshot["plots"] = {};
    let serviced = false;
    for (const key of Object.keys(state().network.shops)) {
      const i = +key,
        p = plots()[i];
      if (p.level === 1 || p.gear === "robot") continue;
      const policy = policies()[boroughOf(i)];
      const protectedShop = policy === "industry" || (policy === "garden" && (p.kind === "farm" || p.kind === "mill"));
      const gain = Math.max(
        0,
        (p.level - 1) * (p.gear === "meter" ? 1 : 2) - Number(healthPlan()) - Number(protectedShop),
      );
      let wear = Math.min(100, p.wear + (completed.has(i) ? gain : 0));
      if (service && wear) {
        wear = Math.max(0, wear - 5);
        serviced = true;
      }
      if (wear !== p.wear) changes[i] = { ...p, wear };
    }
    if (serviced && paymentDue) useTool();
    if (Object.keys(changes).length) set((s) => ({ ...s, plots: { ...s.plots, ...changes } }));
  };
  const move = (from: number, to: number) =>
    batch(() => {
      if (!isOpen(to) || !state().plots[from] || draft().some((x) => x.i === to)) return { reason: "site" } as const;
      if (from === to) return null;
      const issue = logistics.relocate(from, to);
      if (issue) return issue;
      const a = state().plots[from];
      changePlot(from, state().plots[to]);
      changePlot(to, a);
      return null;
    });
  const recipe = (i: number, working: boolean) => {
    const p = state().plots[i];
    if (!p) return null;
    const { output, units, inputs } = plans[p.kind];
    if (!output) return null;
    const neighbors = adjoining(i);
    const nearby = neighbors.map((j) => state().plots[j]).filter((q) => q && !q.paused);
    const freight = neighbors.some((j) => links().has(j));
    const natural =
      (p.kind === "mill" && land(i) === "grove") ||
      (p.kind === "farm" && land(i) === "loam") ||
      (p.kind === "forge" && land(i) === "ore");
    const power = powered().has(i) || p.gear === "dynamo";
    const gearBonus =
      Number(p.gear === "belt" || p.gear === "lathe") +
      Number(p.gear === "lathe" && (p.kind === "forge" || p.kind === "works"));
    const coldChain = (p.kind === "farm" || p.kind === "clinic") && nearby.some((q) => q.kind === "vault");
    const gridBonus =
      (p.kind === "forge" || p.kind === "works") &&
      neighbors.some((j) => plots()[j]?.kind === "substation" && !plots()[j].paused && powered().has(j))
        ? 1 + Number(p.kind === "works" && learned("powerGrid"))
        : 0;
    const connected = nearby.some((q) => q && plans[q.kind].output && inputs[plans[q.kind].output!]);
    const cargo: Cargo = {};
    for (const g of goods) if (inputs[g]) cargo[g] = inputs[g]! * p.level;
    const area = boroughOf(i);
    const regional =
      (area === "foundry" && output === Tools) ||
      (area === "uptown" && output === Medicine) ||
      (area === "heights" && output === Engines);
    const weather = weatherOutput(state(), seed(), i);
    const policy = policies()[area];
    const amount =
      units * p.level +
      Number(policy === "industry") -
      Number(policy === "garden" && (p.kind === "forge" || p.kind === "works")) +
      Number(metro().wonders.observatory === 2 && (p.kind === "clinic" || p.kind === "works")) +
      gearBonus +
      weather +
      Number(regional) +
      Number(freight) +
      Number(natural) +
      Number(learned("machining") && output === Tools) +
      Number(learned("agronomy") && output === Food) +
      Number(learned("forestry") && output === Commodities) +
      Number(learned("antibiotics") && output === Medicine) +
      Number(academy().mastery.Engineering === "mentor" && power) +
      2 * Number(learned("robotics") && state().network.shops[i]?.shift === "machine") +
      Number(learned("assembly") && output === Engines) +
      Number(perk("harvest") && output === Food) +
      Number(perk("patent") && p.level === 3) +
      Number(power) * (1 + Number(effect()?.kind === "energyBoom") + Number(venture() === "powerLine")) +
      Number(coldChain) +
      gridBonus +
      Number(hired("engineer") && Object.keys(inputs).length > 0) +
      Number(connected) +
      Number(state().charter === "maker" && !Object.keys(inputs).length);
    return {
      amount: Math.max(1, amount - Number(p.wear >= 70)) + Number(working && company().profitShare === 10),
      output,
      cargo,
      connected,
      power,
      gridBonus,
      gearBonus,
      coldChain,
      regional,
      freight,
      natural,
      weather,
    };
  };
  const production = (i: number) => {
    const run = recipe(i, state().network.shops[i]?.shift === "working");
    if (!run) return null;
    const reason = logistics.reason(i, run);
    const status = state().plots[i]!.paused
      ? "paused"
      : reason === "full" || reason === "blocked" || reason === "capped"
        ? "full"
        : reason === "running"
          ? "running"
          : "waiting";
    return { ...run, status, reason } as const;
  };
  const setRoute = (g: Good, rule: Sale | null) => {
    if (!count("depot") || (rule && (rule.floor < 0 || rule.reserve < 0))) return;
    const current = state().routes[g];
    if (current?.reserve === rule?.reserve && current?.floor === rule?.floor) return;
    const routes = { ...state().routes };
    if (rule) routes[g] = rule;
    else delete routes[g];
    set((s) => ({ ...s, routes }));
  };
  const updateMetro = (change: Partial<ReturnType<typeof newMetropolis>>) =>
    set((s) => ({ ...s, metro: { ...s.metro, ...change } }));
  const center = (i: number) => {
    if (validCell(i) && metro().center !== i) updateMetro({ center: i, current: boroughOf(i) });
  };
  const bookmark = (i: number, label: string | null) => {
    const name = label?.trim();
    if (metro().bookmarks.find((b) => b.i === i)?.name === name) return;
    const bookmarks = metro().bookmarks.filter((b) => b.i !== i);
    if (name !== undefined) {
      if (!validCell(i) || !name || name.length > 32 || bookmarks.length >= 16) return;
      bookmarks.push({ i, name });
    }
    updateMetro({ bookmarks });
  };
  const visit = (area: Borough) => {
    if (metro().open.includes(area)) center(offsetOf(area) + 276);
  };
  const annex = (area: Expansion) =>
    batch(() => {
      const price = concessions[area].price;
      if (metro().open.includes(area) || !canAnnex(state(), area) || resources().Money < price) return;
      if (!log("annex", -price)) return;
      updateMetro({ current: area, center: offsetOf(area) + 276, open: [...metro().open, area] });
    });
  const ordinanceCost = () => (builder() ? 0 : 120);
  const canLegislate = (area: Borough) => metro().open.includes(area) && permits() >= 4;
  const setOrdinance = (area: Borough, policy: Ordinance | null) =>
    batch(() => {
      if (!canLegislate(area) || policies()[area] === policy) return;
      if (policy && !log("project", -ordinanceCost())) return;
      updateMetro({ ordinances: { ...policies(), [area]: policy } });
    });
  const wondersUnlocked = () => builder() || completedLandmarks(state()) > 0;
  const fundWonder = (wonder: Wonder) =>
    batch(() => {
      const current = metro().wonders[wonder];
      const plan = wonderStages[wonder][current];
      if (!wondersUnlocked() || !plan || !has(plan.cargo) || !log("project", -plan.cash)) return;
      consume(plan.cargo);
      updateMetro({ wonders: { ...metro().wonders, [wonder]: current + 1 } });
      milestone({ kind: "wonder", wonder, stage: current + 1 });
    });
  const site = (area: Expansion) => {
    const plan = landmarks[area][metro().levels[area]];
    if (!plan || !metro().open.includes(area)) return null;
    const value = {
      deliveries: state().deliveries,
      exports: metro().exported,
      awards: Object.values(company().wins).reduce((a, b) => a + b, 0),
      population: metro().population[area],
      production: metro().production[area],
      research: academy().tech.length,
      fairs: fair().round,
    }[plan.source];
    const remaining = metro().sites[area];
    const localBuilt = local(area).some((p) => p?.kind === plan.local && !p.paused);
    const ready = remaining
      ? goods.some((g) => remaining[g] && resources()[g] >= 1)
      : localBuilt && value >= plan.amount && resources().Money >= plan.cash;
    return { plan, value, localBuilt, remaining, ready };
  };
  const fund = (area: Expansion) =>
    batch(() => {
      const project = site(area);
      if (!project?.ready) return;
      if (!project.remaining && !log("project", -project.plan.cash)) return;
      const cargo = { ...(project.remaining ?? project.plan.cargo) };
      for (const g of goods)
        if (cargo[g]) {
          const sent = Math.min(cargo[g]!, Math.floor(resources()[g]));
          removeResource(g, sent);
          cargo[g]! -= sent;
          if (!cargo[g]) delete cargo[g];
        }
      const done = !Object.keys(cargo).length;
      updateMetro({
        sites: { ...metro().sites, [area]: done ? null : cargo },
        levels: { ...metro().levels, [area]: metro().levels[area] + Number(done) },
      });
      if (done) {
        shiftSentiment(0.3);
        milestone({ kind: "landmark", area, stage: metro().levels[area] });
      }
    });
  const housing = (area: Borough) => {
    return developed().active.reduce((sum, i) => {
      if (boroughOf(i) !== area || state().plots[i].kind !== "homes") return sum;
      return sum + Math.max(0, 16 + 6 * zone(i).livability + (learned("sanitation") ? 6 : 0));
    }, 0);
  };
  const spoilage = (g: Good) => {
    const vaults = count("vault");
    if (learned("coldStorage") || vaults >= 2 || (g !== Food && g !== Medicine)) return null;
    const interval = g === Food ? 10 : 20;
    const summerHeat = g === Food && forecast(seed(), state().cycle, state().campaign.mode).sky === "heat";
    if (summerHeat && metro().wonders.observatory) return null;
    const heat = summerHeat && !vaults;
    const rate = (g === Food ? 0.04 : 0.02) * (heat ? 1.5 : 1) * (vaults ? 0.5 : 1);
    return {
      units: Math.max(0, Math.ceil((Math.floor(resources()[g]) - 12) * rate)),
      cycle: (Math.floor(state().cycle / interval) + 1) * interval,
    };
  };
  const arrivals = () =>
    council.arrivals() + (learned("zoning") ? 2 : 0) + (state().finance.policy === "housing" ? 8 : 4);
  const nextTenants = (area: Borough) => {
    const capacity = housing(area);
    const current = metro().population[area];
    const prospective = Math.min(current + arrivals(), capacity);
    const needed = Math.ceil(prospective / (learned("dietary") ? 10 : 8));
    return { capacity, current, prospective, needed };
  };
  const settleCity = (workforce: Record<Borough, number>) => {
    const { cycle } = state();
    if (shared()?.publicShift !== false)
      set((s) => ({
        ...s,
        neighbors: stepNeighbors(s.neighbors, {
          circulation,
          cycle,
          deliveries: Math.max(
            shared()?.deliveries ?? 0,
            trained(ProgressionNode.Neighbors) ||
              builder() ||
              (s.campaign.mode !== "commons" && (investor() || management()))
              ? Math.max(3, s.deliveries)
              : s.deliveries,
          ),
          charter: s.charter,
          workforce,
          directed: (b, policy) => boardDirective(s.finance, b) === policy || !!shared()?.directed(b, policy),
          wage: council.wageFactor(),
          boroughs: s.metro.open,
          pressure: s.pressure,
          seed: seed(),
        }),
      }));
    // Each founder trades against the shared firms, including on a private multiplayer shift.
    fillPartnerOrders();
    study(count("college") * studyRate() + campusStudy() + (academy().tutorUntil >= cycle ? 3 : 0));
    if (cycle % 4 === 0) {
      if (training()) study(2);
      const population = { ...metro().population };
      let rent = 0;
      for (const b of metro().open) {
        const { prospective, needed } = nextTenants(b);
        if (needed <= resources().Food) {
          if (needed) {
            removeResource(Food, needed);
            circulation.note("wallet", "table", Food, needed);
          }
          population[b] = prospective;
        } else population[b] = Math.max(0, prospective - 10);
        const occupied = local(b).filter((p) => p && !p.paused);
        const officers = occupied.filter((p) => p?.kind === "office").length;
        const multiplier = (b === "uptown" ? 2 : 1) + (occupied.some((p) => p?.kind === "park") ? 0.25 : 0);
        const rentRate = policies()[b] === "industry" ? 0.8 : policies()[b] === "commerce" ? 1.25 : 1;
        rent += Math.floor(population[b] * rentRate * (multiplier + officers * clamp(quote(), 0.5, 1.8) * 0.45));
      }
      updateMetro({ population });
      if (rent) log("rent", Math.min(rent, circulation.balance("households")));
      const royalties = academy().books.length * royaltyRate();
      if (royalties) log("royalties", royalties);
      for (const area of boroughs) {
        if (!academy().licenses[area]) continue;
        const { neighbors } = state();
        const firm = neighbors.firms[area];
        const available = firm.cash - tenderPool(neighbors, area);
        if (!firm.active || available < 6) continue;
        const partner = { ...firm, cash: firm.cash - 6, stock: firm.stock + 1, made: firm.made + 1 };
        const { offer } = neighbors;
        // An outstanding invitation cannot promise cash the firm no longer holds.
        const invitation =
          offer?.borough === area && offer.bid > available - 6 ? { ...offer, bid: available - 6 } : offer;
        set((s) => ({
          ...s,
          neighbors: { ...neighbors, offer: invitation, firms: { ...neighbors.firms, [area]: partner } },
        }));
        log("patent", 6);
      }
    }
    if (cycle % 10 === 0) {
      let lost = 0;
      for (const g of [Food, Medicine] as const) {
        if (g === Medicine && cycle % 20 !== 0) continue;
        const expired = spoilage(g)?.units ?? 0;
        if (expired) {
          removeResource(g, expired);
          circulation.note("wallet", "spoilage", g, expired);
          lost += expired;
        }
      }
      if (lost) updateMetro({ spoilage: metro().spoilage + lost });
    }
  };
  const step = () => {
    const pressure = { ...state().pressure };
    if (shared()?.publicShift !== false) for (const g of goods) pressure[g] *= 0.9;
    set((s) => ({
      ...s,
      cycle: s.cycle + 1,
      pressure,
      sentiment: s.sentiment * 0.75,
      civicEvent:
        shared()?.publicShift === false
          ? s.civicEvent
          : tickEvent(s.civicEvent, s.cycle + 1, shared()?.deliveries ?? s.deliveries, seed()),
    }));
    circulation.update({ cycle: state().cycle });
    const c = company();
    if (c.project && c.deadline <= state().cycle) {
      updateCompany({ project: null, failed: c.failed + 1, remaining: {} });
      shiftSentiment(-0.25);
    }
    crew.tick();
    const pay = salaries();
    if (pay > 0) {
      if (resources().Money >= pay) log("wages", -pay);
      else updateCompany({ staff: [], benefits: [], strikes: c.strikes + 1 });
    }
    if (state().cycle % 12 === 0 && healthPlan() && covered() > 0) council.relate("labor", 1);
    const contracts = state().contracts.map((c) => {
      if (!c.due || c.due > state().cycle) return c;
      shiftSentiment(-0.12);
      set((s) => ({ ...s, expired: s.expired + 1 }));
      return makeContract(c.town);
    });
    const { produced, production: productionByArea, workforce, completed } = logistics.tick(developed().active, recipe);
    updateWear(completed);
    set((s) => ({ ...s, produced: s.produced + produced, contracts }));
    updateMetro({ production: productionByArea });
    settleCity(workforce);
    logistics.settle();
    fabrication.tick();
    if (shared()?.government !== false) council.tick();
    residents.tick(shared() ? shared()!.stores : []);
    bank.tick();
    if (settling() && hasCareer()) set((s) => ({ ...s, orientation: s.orientation + 1 }));
    auction.tick();
    score("produced", produced);
    if (hired("dispatcher") && state().cycle % (perk("union") ? 2 : 3) === 0) {
      const ready = contracts.filter(canDispatch).sort((a, b) => a.due - b.due)[0];
      if (ready) dispatch(ready);
    }
    if (count("depot"))
      for (const g of goods) {
        const rule = state().routes[g];
        if (rule) trade(g, Math.min(count("depot") * exportRate(), Math.floor(resources()[g] - rule.reserve)), "route");
      }
    if (fair().deadline && state().cycle >= fair().deadline)
      set((s) => ({ ...s, league: { ...s.league, deadline: 0, misses: s.league.misses + 1 } }));
    checkChallenge();
    if (state().cycle % 4 === 0) set((s) => ({ ...s, chronicle: sampleCity(s, circulation.state(), quote()) }));
  };
  const advance = (now: number) =>
    batch(() => {
      while (state().cycle < Math.floor(now / cycleMs)) step();
    });
  const invest = () =>
    batch(() => {
      const stage = stages[state().stage];
      if (!stage || state().deliveries < stage.deliveries || resources().Money < stage.cash || !has(stage.cargo))
        return;
      if (!log("project", -stage.cash)) return;
      consume(stage.cargo);
      set((s) => ({ ...s, stage: s.stage + 1 }));
      milestone({ kind: "landmark", area: "riverside", stage: state().stage });
      checkChallenge();
    });
  const choose = (charter: Charter) => {
    if (permits() >= 2 && !state().charter) set((s) => ({ ...s, charter }));
  };
  const found = (mode: Mode, name: string) =>
    batch(() => {
      set((s) => ({ ...s, campaign: { ...s.campaign, started: true, mode, name } }));
      // Fixed deadlines are shorter than the full curriculum. Start with
      // the qualifications for that scenario's objective.
      const N = ProgressionNode;
      if (mode === "builder") Object.values(N).forEach(founder.train);
      if (mode !== "classic" && mode !== "builder") {
        [N.Duty, N.Freight, N.BatchCraft, N.Crisis].forEach(founder.train);
        if (mode === "rush") {
          founder.train(N.Factories);
          inventory.transferCash("bank", plans.mill.cost);
        }
        if (mode !== "commons")
          [N.Staffing, N.Charters, N.Clinics, N.Foundries, N.Warehousing, N.Roads, N.Renovations, N.Exports].forEach(
            founder.train,
          );
      }
      if (mode === "winter" || mode === "freeport") {
        if (mode === "freeport")
          [N.TradingAdvanced, N.PriceAlerts, N.Retail, N.Barter, N.TradeDesk].forEach(founder.train);
        inventory.transferCash("bank", mode === "winter" ? 45 : 120);
      }
      if (mode === "commons") {
        [N.Services, N.Treasury, N.Labor].forEach(founder.train);
        circulation.external("bank", "treasury", 14);
        const legitimacy = { labor: 38, mainStreet: 38, industry: 38 };
        set((s) => ({ ...s, council: { ...s.council, treasury: 10, bond: 33, legitimacy } }));
      }
      if (mode === "builder") {
        updateMetro({ open: [...boroughs] });
        addResource(Money, 100000);
        const contracts = towns.map(makeContract);
        set((s) => ({ ...s, contracts }));
      }
    });
  const succession = (name: string, book: Technology | null) => {
    const s = state();
    const legacy = nextLegacy();
    const ancestors = [foundingRecord(s, seed()), ...s.campaign.ancestors.slice(0, 19)];
    return () => {
      inherit(legacy);
      set((next) => ({
        ...next,
        chronicle: s.chronicle,
        campaign: { ...next.campaign, name, generation: s.campaign.generation + 1, inherited: book, ancestors },
      }));
      milestone({ kind: "generation", name });
      if (book) updateSchool({ tech: [book] });
    };
  };
  const inherit = (legacy: number) => {
    set((s) => ({ ...s, legacy, campaign: { ...s.campaign, started: true } }));
    addResource(Money, legacy * 50);
  };
  return {
    state,
    share,
    canAnswerEvent: civic.canAnswer,
    answerEvent: (choice: "a" | "b") => batch(() => civic.answer(choice)),
    employed: () => !!shared()?.employed,
    bank,
    prosperity,
    netWorth,
    logistics,
    fabrication,
    council,
    government,
    residents,
    waiting,
    settling,
    crew,
    setWork: (work: DistrictSnapshot["work"]) => set((s) => ({ ...s, work })),
    found,
    builder,
    permits,
    science,
    investor,
    engineer,
    management,
    succession,
    auction,
    arrivals,
    nextTenants,
    annex,
    visit,
    center,
    bookmark,
    local,
    site,
    fund,
    crests,
    ordinanceCost,
    canLegislate,
    setOrdinance,
    wondersUnlocked,
    fundWonder,
    housing,
    deliverTender,
    respond,
    resolveInvoice,
    creditTerms,
    spoilage,
    academy,
    learned,
    perk,
    offered,
    selectPerk,
    study,
    learn,
    planResearch,
    seminar,
    teach,
    royaltyRate,
    bookCost,
    canMaster,
    specialize,
    publish,
    licensePatent,
    canTrial,
    fieldTrial,
    tutor,
    freightRate,
    exportRate,
    startFair,
    fairTargets,
    nextLegacy,
    company,
    register,
    hire,
    hired,
    toggleBenefit,
    setProfitShare,
    payroll,
    bidFor,
    projectDelivery,
    supply,
    restore: (snapshot: DistrictSnapshot) => set(snapshot),
    advance,
    capacity,
    has,
    build,
    manage,
    equip,
    setCap,
    maintain,
    zone,
    upgradeCost,
    move,
    production,
    cost,
    isOpen,
    land,
    draft,
    pricePlan,
    sketch,
    unplan,
    discard,
    construct,
    pave,
    paveStone,
    links,
    roadCost,
    canDispatch,
    dispatch,
    quoteTrade,
    trade,
    partnerQuote,
    partnerTrade,
    setPartnerOrder,
    unlocked,
    event,
    untilTide,
    setRoute,
    invest,
    choose,
    inherit,
    depots: () => count("depot"),
  };
};
