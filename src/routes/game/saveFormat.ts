import { alertDirections, maxPriceAlerts, validAlertPrice } from "../../settings/settings";
import { validCivicEvent } from "../../economy/events";
import { validChronicle } from "../../economy/chronicle";
import { validCirculation } from "../../economy/circulation";
import { validFabrication } from "../../economy/fabrication";
import { validNetwork } from "../../economy/logistics";
import { validCouncil } from "../../economy/council";
import { jobs } from "../../economy/jobs";
import { validHousehold } from "../../economy/household";
import { validStory } from "../../economy/story";
import { validCell } from "../../economy/world";
import { landAt, developable } from "../../economy/terrain";
import { validCampaign } from "../../economy/campaign";
import { validAuction } from "../../economy/auction";
import { exchangeStock, orderCapacity, validRecurring, validBrokerage } from "../../economy/account";
import { policies, validInvestment } from "../../economy/finance";
import { partnerSides, validNeighbors } from "../../economy/neighbors";
import {
  opportunities,
  techs,
  program,
  theories,
  materialSkill,
  validSubject,
  validTeachingSubject,
  type Materials,
} from "../../economy/knowledge";
import { boroughs, boroughOf, levelOf, ordinances, wonders } from "../../economy/metropolis";
import { companyBenefits, profitShares, projects, roles, validCrew } from "../../economy/company";
import {
  cycleMs,
  buildings,
  plans,
  shopGear,
  stockCaps,
  charters,
  goods,
  stages,
  type Cargo,
} from "../../economy/district";
import { priceScaleKinds, quotePriceKinds } from "../../market";
import { compareOrders, type RestingOrder } from "../../market/order";
import { careerPaths, progressionGraph, ProgressionNode } from "../../progression/data";
import { marketRegimes, simulationEventTypes } from "../../simulation/types";
import { encodings, type Store } from "../../storage/interface";
import type { GameSnapshot } from "./state";

// A save is a data file from outside the game. Check its structure before touching
// the live simulation, including values used to drive loops and index recipes.
export const saveFormat = "capital-city/7";
export type SaveFile = GameSnapshot & { format: typeof saveFormat };

const matchesShape = (value: unknown, example: unknown): boolean => {
  if (example === null) return value !== undefined;
  if (typeof example === "number") return Number.isFinite(value);
  if (Array.isArray(example)) return Array.isArray(value);
  if (typeof example !== "object") return typeof example === typeof value;
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.entries(example).every(([key, child]) => matchesShape((value as Record<string, unknown>)[key], child))
  );
};

const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
const positive = (n: number) => Number.isFinite(n) && n > 0;
const knownGood = (key: string) => goods.some((good) => good === key);
const validCargo = (cargo: Cargo) =>
  matchesShape(cargo, {}) && Object.entries(cargo).every(([key, units]) => knownGood(key) && count(units) && units > 0);

const ledgerKinds = [
  "loan",
  "repayment",
  "bond",
  "maturity",
  "dividend",
  "equity",
  "listing",
  "tax",
  "neighbor",
  "annex",
  "street",
  "auction",
  "rent",
  "retail",
  "tuition",
  "royalties",
  "patent",
  "wages",
  "bid",
  "award",
  "refund",
  "sale",
  "advert",
  "order",
  "route",
  "purchase",
  "build",
  "salvage",
  "project",
];
const validSites = (d: SaveFile["district"], seed: number) => {
  const usable = (i: number) => validCell(i) && d.metro.open.includes(boroughOf(i)) && developable(landAt(seed, i));
  return (
    d.network.sites.every((s) => usable(s.i)) &&
    Object.keys(d.plots).every((i) => i === String(+i) && usable(+i)) &&
    new Set(d.blueprint.map((x) => x.i)).size === d.blueprint.length &&
    d.blueprint.every(
      ({ i, kind }) =>
        count(i) && usable(i) && !d.plots[i] && !d.roads.includes(i) && (kind === "road" || buildings.includes(kind)),
    ) &&
    new Set(d.roads).size === d.roads.length &&
    d.roads.every((i) => count(i) && usable(i) && !d.plots[i])
  );
};
const validMaterials = (materials: Materials, valid: typeof validSubject) =>
  Object.entries<string[]>(materials).every(
    ([tree, ids]) => new Set(ids).size === ids.length && ids.every((id) => valid({ tree, id })),
  );

const validDistrict = ({ district: d, time, settings, actor }: SaveFile, shape: GameSnapshot) =>
  count(d.cycle) &&
  Math.abs(d.cycle - Math.floor(time.time / cycleMs)) <= 1 &&
  validCivicEvent(d, settings.seed) &&
  validChronicle(d) &&
  count(d.stage) &&
  d.stage <= stages.length &&
  count(d.deliveries) &&
  count(d.legacy) &&
  Object.values(d.trucks).every(count) &&
  validFabrication(d.fabrication) &&
  validNetwork(d) &&
  validCouncil(d.council) &&
  count(d.orientation) &&
  d.orientation <= 20 &&
  policies.includes(d.finance.policy) &&
  count(d.finance.debt) &&
  validInvestment(d.finance) &&
  validCrew(d.company.crew) &&
  Array.isArray(d.company.benefits) &&
  d.company.benefits.every((benefit) => companyBenefits.includes(benefit)) &&
  new Set(d.company.benefits).size === d.company.benefits.length &&
  profitShares.includes(d.company.profitShare) &&
  (!!d.company.name || (!d.company.benefits.length && !d.company.profitShare)) &&
  validStory(d.work.story, d.cycle) &&
  validHousehold(d.work.household) &&
  d.work.household.shifts <= jobs.reduce((sum, id) => sum + d.work.shifts[id], 0) &&
  (d.work.duty === null || jobs.includes(d.work.duty)) &&
  jobs.every((j) => count(d.work.shifts[j])) &&
  Object.entries(d.work.deals).every(
    ([key, choice]) => careerPaths.some((id) => id === key) && (choice === "cash" || choice === "partner"),
  ) &&
  count(d.work.healthyCycles) &&
  d.work.healthyCycles <= d.cycle &&
  d.work.honors.every((id) => careerPaths.includes(id)) &&
  new Set(d.work.honors).size === d.work.honors.length &&
  count(d.finance.bondDue) &&
  boroughs.every((b) => count(d.finance.holdings[b]) && d.finance.holdings[b] <= 10 && count(d.finance.sales[b])) &&
  validNeighbors(d.neighbors) &&
  validAuction(d.auction) &&
  validCampaign(d.campaign) &&
  d.campaign.finish <= d.cycle &&
  d.metro.open.includes("riverside") &&
  d.metro.bookmarks.length <= 16 &&
  d.metro.bookmarks.every(
    (b) => validCell(b.i) && typeof b.name === "string" && b.name.trim().length > 0 && b.name.length <= 32,
  ) &&
  new Set(d.metro.bookmarks.map((b) => b.i)).size === d.metro.bookmarks.length &&
  validCell(d.metro.center) &&
  d.metro.current === boroughOf(d.metro.center) &&
  d.metro.open.every((area) => boroughs.includes(area)) &&
  new Set(d.metro.open).size === d.metro.open.length &&
  boroughs.every(
    (b) => count(levelOf(d, b)) && levelOf(d, b) <= 3 && count(d.metro.production[b]) && count(d.metro.population[b]),
  ) &&
  Object.values(d.metro.sites).every((c) => c === null || validCargo(c)) &&
  Object.keys(d.metro.ordinances).length === boroughs.length &&
  boroughs.every((b) => {
    const policy = d.metro.ordinances[b];
    return policy === null || (d.metro.open.includes(b) && ordinances.includes(policy));
  }) &&
  Object.keys(d.metro.wonders).length === wonders.length &&
  wonders.every((w) => [0, 1, 2].includes(d.metro.wonders[w])) &&
  // Scholar and Observatory can combine to award 1.875 points per unit.
  count(d.academy.points * 8) &&
  count(d.academy.engineering * 8) &&
  count(d.academy.deskUntil) &&
  d.academy.deskUntil <= d.cycle + 1 &&
  validMaterials(d.academy.references, validSubject) &&
  validMaterials(d.academy.lessons, validTeachingSubject) &&
  d.academy.theories.every((id) => theories.includes(id)) &&
  new Set(d.academy.theories).size === d.academy.theories.length &&
  d.academy.papers.every((id) => d.academy.theories.includes(id)) &&
  new Set(d.academy.papers).size === d.academy.papers.length &&
  d.academy.manuals.every((id) => materialSkill(id) && actor.progression.completed.includes(id)) &&
  new Set(d.academy.manuals).size === d.academy.manuals.length &&
  count(d.academy.trialUntil) &&
  d.academy.trialUntil <= d.cycle + 8 &&
  Object.entries(d.academy.licenses).every(
    ([area, tech]) =>
      boroughs.some((b) => b === area && d.neighbors.firms[b].active && d.neighbors.firms[b].licensed) &&
      d.academy.books.includes(tech),
  ) &&
  d.academy.tech.every((k) => techs.includes(k)) &&
  new Set(d.academy.tech).size === d.academy.tech.length &&
  new Set(d.academy.books).size === d.academy.books.length &&
  d.academy.plan.every((k) => techs.includes(k)) &&
  (!d.academy.plan.length || d.academy.plan.join() === program(d.academy.plan.at(-1)!, d.academy.tech).join()) &&
  d.academy.books.every((k) => d.academy.tech.includes(k)) &&
  d.academy.perks.every((k) => opportunities.includes(k)) &&
  validSites(d, settings.seed) &&
  Math.abs(d.sentiment) <= 0.6 &&
  Object.values(d.league).every(count) &&
  Object.values(d.company.wins).every(count) &&
  d.company.staff.every((role) => roles.includes(role)) &&
  (d.company.project === null || projects.includes(d.company.project)) &&
  validCargo(d.company.remaining) &&
  Object.values(d.plots).every(
    (p) =>
      buildings.includes(p?.kind) &&
      (p.cap === null || (stockCaps.includes(p.cap) && !!plans[p.kind].output)) &&
      (p.gear === null || (shopGear.includes(p.gear) && !!plans[p.kind].output)) &&
      [1, 2, 3].includes(p.level) &&
      count(p.wear) &&
      p.wear <= 100 &&
      typeof p.paused === "boolean" &&
      Number.isFinite(p.paid),
  ) &&
  (d.charter === null || charters.includes(d.charter)) &&
  d.contracts.every(
    (c) =>
      typeof c?.town === "string" &&
      Object.hasOwn(shape.district.relationships, c.town) &&
      validCargo(c.cargo) &&
      Object.keys(c.cargo).length > 0 &&
      positive(c.reward) &&
      count(c.due),
  ) &&
  Object.entries(d.routes).every(
    ([key, rule]) =>
      knownGood(key) &&
      Number.isFinite(rule?.reserve) &&
      rule.reserve >= 0 &&
      Number.isFinite(rule.floor) &&
      rule.floor >= 0,
  ) &&
  Object.entries(d.partnerOrders).every(
    ([area, side]) => d.metro.open.some((b) => b === area) && partnerSides.includes(side),
  ) &&
  d.ledger.every((entry) => ledgerKinds.includes(entry?.kind) && count(entry.cycle) && Number.isFinite(entry.amount));

function validProgression(p: GameSnapshot["actor"]["progression"]) {
  const { completed, scheduler, metrics } = p;
  if (!Object.values(metrics).every((n) => n >= 0)) return false;
  if (!completed.length) return !scheduler.nodes.length && Object.values(metrics).every((n) => n === 0);
  if (completed[0] !== ProgressionNode.Handwork && completed[0] !== ProgressionNode.Crafting) return false;
  const seen = new Set<ProgressionNode>();
  for (const n of [...completed, ...scheduler.nodes]) {
    if (
      typeof n !== "string" ||
      !Object.hasOwn(progressionGraph, n) ||
      seen.has(n) ||
      !progressionGraph[n].requirements.every((prior) => seen.has(prior))
    )
      return false;
    seen.add(n);
  }
  return true;
}

const validActivity = ({ simulation, orchestrator }: SaveFile, shape: GameSnapshot) => {
  const events = orchestrator.marketParameterEffectInstances;
  if (
    !events?.every(
      (event) =>
        matchesShape(event?.effects, shape.orchestrator.marketParameterEffects) &&
        Number.isFinite(event.startsInMs) &&
        (event.halfLifeMs === null || positive(event.halfLifeMs)) &&
        typeof event.capitalFlowApplied === "boolean",
    )
  )
    return false;

  // Budget for the maximum regime and news multiplier (e), even before
  // the next transition. Also reject excessive scheduled shocks on import.
  return (
    marketRegimes.includes(orchestrator.regime) &&
    positive(simulation.trendPrice) &&
    [-1, 0, 1].includes(simulation.institution) &&
    simulation.excitedInterest.length === simulationEventTypes.length &&
    simulationEventTypes.every((kind, i) => {
      const base = orchestrator.marketModelSettings.publicInterest[kind];
      const excited = simulation.excitedInterest[i];
      const boost = events.reduce((sum, event) => sum + Math.max(0, event.effects.publicInterest[kind]), 0);
      const peak = base * Math.exp(Math.max(1, boost)) + excited;
      return base >= 0 && Number.isFinite(excited) && excited >= 0 && peak < 100_000;
    })
  );
};

const sides = ["buy", "sell"] as const;
const orderKinds = ["submitted", "partial-fill", "filled", "canceled", "liquidation", "stop", "target"];
const validMarket = ({ market, simulation, actor: { account }, orchestrator, time }: SaveFile) => {
  const { checkpoint, history } = market.orderBook;
  const validOrder = (order: RestingOrder) =>
    count(order?.id) && order.id < market.nextOrderId && positive(order.size) && positive(order.price);
  const { exitPlan } = account;
  return (
    count(market.nextOrderId) &&
    checkpoint.kind === "snapshot" &&
    count(checkpoint.revision) &&
    checkpoint.timestamp >= 0 &&
    checkpoint.timestamp <= time.time &&
    sides.every(
      (side) =>
        checkpoint.orderBook[side].every(
          (order, i, orders) => validOrder(order) && (i === 0 || compareOrders(orders[i - 1], side, order) < 0),
        ) &&
        simulation.ownedOrders.orders[side].every(
          (order) => validOrder(order) && order.side === side && Number.isFinite(order.createdAt),
        ),
    ) &&
    history.every(
      (delta, i) =>
        delta?.kind === "delta" &&
        delta.revision === checkpoint.revision + i + 1 &&
        Number.isFinite(delta.timestamp) &&
        delta.timestamp >= (i === 0 ? checkpoint.timestamp : history[i - 1].timestamp) &&
        delta.timestamp <= time.time &&
        Array.isArray(delta.changes) &&
        delta.changes.every(
          (change) =>
            sides.includes(change?.side) &&
            validOrder(change.order) &&
            (change.kind === "add" ||
              change.kind === "remove" ||
              (change.kind === "partial-fill" && positive(change.prevSize))),
        ),
    ) &&
    count(account.orderUpgrades) &&
    count(account.profitablePositions) &&
    Number.isFinite(account.realized) &&
    Number.isFinite(account.costBasis) &&
    Number.isFinite(account.positionBasis) &&
    (account.portfolio.Stock !== 0 || account.positionBasis === 0) &&
    account.orderUpgrades <= 72 &&
    account.activeOrders.length <= orderCapacity(account.orderUpgrades) &&
    validRecurring(account.recurring) &&
    account.activeOrders.every(
      (order) =>
        validOrder(order) &&
        sides.includes(order.side) &&
        positive(order.initialSize) &&
        Number.isFinite(order.createdAt),
    ) &&
    account.orderHistory.entries.every(
      (e) =>
        orderKinds.includes(e?.kind) &&
        sides.includes(e.side) &&
        count(e.orderId) &&
        Number.isFinite(e.pnl) &&
        Number.isFinite(e.timestamp) &&
        positive(e.size) &&
        Number.isFinite(e.cost) &&
        (e.price === null || Number.isFinite(e.price)),
    ) &&
    (exitPlan === null ||
      ((exitPlan.trail === null || (positive(exitPlan.trail) && exitPlan.trail < 100)) &&
        Number.isFinite(exitPlan.low) &&
        Number.isFinite(exitPlan.high) &&
        [null, "stop", "target"].includes(exitPlan.triggered))) &&
    (orchestrator.orderSelectionDistribution === "normal" || orchestrator.orderSelectionDistribution === "uniform") &&
    [orchestrator.orderPriceDistribution, orchestrator.orderSizeDistribution].every(
      (kind) => kind === "normal" || kind === "uniform" || kind === "lognormal",
    )
  );
};

export const validSave = (data: SaveFile, shape: GameSnapshot): boolean => {
  if (data?.format !== saveFormat || !matchesShape(data, shape)) return false;
  const { actor, settings, time } = data;
  return (
    settings.priceAlerts.length <= maxPriceAlerts &&
    settings.priceAlerts.every(
      (alert) =>
        Number.isSafeInteger(alert?.id) &&
        alert.id > 0 &&
        alertDirections.includes(alert.direction) &&
        validAlertPrice(alert.price) &&
        typeof alert.triggered === "boolean" &&
        Object.keys(alert).length === 4,
    ) &&
    new Set(settings.priceAlerts.map((alert) => alert.id)).size === settings.priceAlerts.length &&
    encodings.includes(settings.autosaveEncoding) &&
    priceScaleKinds.includes(settings.priceScale) &&
    priceScaleKinds.includes(settings.heatmapNormalization) &&
    priceScaleKinds.includes(settings.histogramNormalization) &&
    quotePriceKinds.includes(settings.quotePriceKind) &&
    [settings.effectsVolume, settings.musicVolume, settings.masterVolume].every((v) => v >= 0 && v <= 100) &&
    settings.simulationSpeed >= 1 &&
    settings.simulationSpeed <= 8 &&
    settings.orderBookFanout >= 2 &&
    settings.orderBookLevels >= 1 &&
    settings.orderBookLevels <= 12 &&
    settings.deltaSnapshotInterval >= 1 &&
    settings.candleInterval >= 100 &&
    settings.candleInterval <= 60_000 &&
    settings.histogramFanout >= 2 &&
    settings.histogramFanout <= 64 &&
    settings.histogramPriceReference > 0 &&
    settings.histogramWindowFraction > 0 &&
    settings.autosaveIntervalMinutes >= 0.25 &&
    settings.autosaveIntervalMinutes <= 5 &&
    (settings.lastSaveAt === null || typeof settings.lastSaveAt === "string") &&
    count(settings.seed) &&
    count(data.rng.state) &&
    time.time >= 0 &&
    time.time <= Number.MAX_SAFE_INTEGER &&
    actor.sleep.wakeAt - time.time <= 120_000 &&
    validDistrict(data, shape) &&
    goods.every((g) => actor.inventory.resources[g] >= 0) &&
    validBrokerage(
      actor.account,
      { Money: actor.inventory.circulation.balances.exchange, Stock: exchangeStock(actor.account.portfolio.Stock) },
      data.simulation,
    ) &&
    validCirculation(
      actor.inventory.circulation,
      data.district,
      actor.inventory.resources.Money,
      actor.account.portfolio.Money,
    ) &&
    validProgression(actor.progression) &&
    validActivity(data, shape) &&
    validMarket(data)
  );
};

export const versionedStore = (store: Store<SaveFile>): Store<GameSnapshot> => ({
  save: (data) => store.save({ ...data, format: saveFormat }),
  load: store.load,
});
