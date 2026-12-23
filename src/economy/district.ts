import { batch, createMemo, createSignal } from "solid-js";
import { newCompany, wages, progressBid, type Role, type Project } from "./company";
import { clamp } from "../utils";
import { createRng } from "../rng";
import { Resource, type InventoryState } from "./inventory";

const { Food, Commodities, Medicine, Tools, Engines, Money } = Resource;
export const goods = [Food, Commodities, Medicine, Tools, Engines] as const;
export type Good = (typeof goods)[number];
export type Cargo = Partial<Record<Good, number>>;
export const buildings = ["farm", "mill", "clinic", "forge", "works", "turbine", "depot"] as const;
export type Building = (typeof buildings)[number];
type Facility = { kind: Building; level: number; paused: boolean; paid: number };
type Recipe = { unlock: number; cost: number; inputs: Cargo; output: Good | null; units: number };
export const plans: Record<Building, Recipe> = {
  farm: { unlock: 0, cost: 32, inputs: {}, output: Food, units: 3 },
  mill: { unlock: 0, cost: 36, inputs: {}, output: Commodities, units: 2 },
  clinic: { unlock: 1, cost: 80, inputs: { Food: 2 }, output: Medicine, units: 1 },
  forge: { unlock: 2, cost: 125, inputs: { Commodities: 2 }, output: Tools, units: 1 },
  depot: { unlock: 3, cost: 165, inputs: {}, output: null, units: 0 },
  turbine: { unlock: 5, cost: 270, inputs: {}, output: null, units: 0 },
  works: { unlock: 7, cost: 480, inputs: { Tools: 2, Medicine: 1 }, output: Engines, units: 1 },
};
export const charters = ["maker", "merchant", "broker"] as const;
export type Charter = (typeof charters)[number];
const basePrice = { Food: 3, Commodities: 5, Medicine: 12, Tools: 18, Engines: 80 };
const events = ["picnic", "repairs", "fever", "expedition", "regatta"] as const;
const towns = ["orchard", "quarry", "station"] as const;
type Town = (typeof towns)[number];
type Contract = { town: Town; cargo: Cargo; reward: number; due: number };
type Sale = { reserve: number; floor: number };
type Ledger = {
  cycle: number;
  amount: number;
  kind:
    | "wages"
    | "bid"
    | "award"
    | "refund"
    | "sale"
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
const plotOrder = [5, 6, 9, 10, 1, 2, 4, 7, 8, 11, 0, 3];
const emptyRound = { deadline: 0, delivered: 0, produced: 0, exports: 0 };
const initial = () => ({
  league: { ...emptyRound, round: 0, misses: 0 },
  company: newCompany(),
  cycle: 0,
  deliveries: 0,
  stage: 0,
  legacy: 0,
  charter: null as Charter | null,
  plots: Array<Facility | null>(12).fill(null),
  contracts: [] as Contract[],
  routes: {} as Partial<Record<Good, Sale>>,
  pressure: { Food: 0, Commodities: 0, Medicine: 0, Tools: 0, Engines: 0 },
  ledger: [] as Ledger[],
  relationships: { orchard: 0, quarry: 0, station: 0 },
  sentiment: 0,
  earned: 0,
  produced: 0,
  expired: 0,
  lastDispatch: -1,
  streak: 0,
});
export type DistrictSnapshot = ReturnType<typeof initial>;

const adjacent = (a: number, b: number) =>
  Math.abs((a % 4) - (b % 4)) + Math.abs(Math.floor(a / 4) - Math.floor(b / 4)) === 1;
export const createDistrict = (inventory: InventoryState, seed: () => number, quote: () => number) => {
  const [state, set] = createSignal(initial());
  const { resources, addResource, removeResource } = inventory;
  const count = (kind: Building) => state().plots.filter((p) => p?.kind === kind && !p.paused).length;
  const capacity = createMemo(
    () => 48 + 72 * count("depot") + state().stage * 24 + Math.min(state().company.wins.hospital, 10) * 10,
  );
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
      league.deadline = 0;
    }
    set((s) => ({ ...s, league }));
  };
  const nextLegacy = () => state().legacy + 1 + fair().round;
  const has = (cargo: Cargo) => goods.every((g) => resources()[g] >= (cargo[g] ?? 0));
  const consume = (cargo: Cargo) => {
    for (const g of goods) if (cargo[g]) removeResource(g, cargo[g]!);
  };
  const log = (kind: Ledger["kind"], amount: number) => {
    addResource(Money, amount);
    set((s) => ({
      ...s,
      earned: s.earned + Math.max(0, kind === "salvage" || kind === "refund" ? 0 : amount),
      ledger: [{ cycle: s.cycle, amount, kind }, ...s.ledger.slice(0, 29)],
    }));
  };
  const unlocked = (g: Good) => buildings.some((b) => plans[b].output === g && plans[b].unlock <= state().deliveries);
  const tide = createMemo(() => Math.floor(state().cycle / cyclesPerTide));
  const event = createMemo(() => {
    const available = goods.filter(unlocked);
    const index = ((seed() % available.length) + tide()) % available.length;
    return { name: events[index], good: goods[index] };
  });
  const untilTide = () => (tide() + 1) * cyclesPerTide;
  const company = () => state().company;
  const updateCompany = (change: Partial<ReturnType<typeof newCompany>>) =>
    set((s) => ({ ...s, company: { ...s.company, ...change } }));
  const shiftSentiment = (delta: number) => set((s) => ({ ...s, sentiment: clamp(s.sentiment + delta, -0.6, 0.6) }));
  const hired = (role: Role) => company().staff.includes(role);
  const register = (name: string) => {
    if (!company().name && state().deliveries >= 4 && name.trim()) updateCompany({ name: name.trim().slice(0, 32) });
  };
  const hire = (role: Role) => {
    if (!company().name) return;
    const staff = company().staff;
    updateCompany({ staff: hired(role) ? staff.filter((r) => r !== role) : [...staff, role] });
  };
  const payroll = () => company().staff.reduce((sum, r) => sum + wages[r], 0);
  const bidFor = (project: Project) =>
    batch(() => {
      const c = company();
      const offer = progressBid(project, c.wins[project]);
      if (!c.name || c.project || resources().Money < offer.deposit || (project === "bridge" && !unlocked(Engines)))
        return;
      log("bid", -offer.deposit);
      updateCompany({
        project,
        deadline: state().cycle + offer.cycles,
        remaining: offer.cargo,
        payment: offer.payment,
        deposit: offer.deposit,
      });
    });
  const supply = () =>
    batch(() => {
      const c = company();
      if (!c.project) return;
      const remaining = { ...c.remaining };
      for (const g of goods) {
        if (!remaining[g]) continue;
        const units = Math.min(Math.floor(resources()[g]), remaining[g]!);
        removeResource(g, units);
        remaining[g]! -= units;
        if (!remaining[g]) delete remaining[g];
      }
      if (Object.keys(remaining).length) {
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
    const base = basePrice[g] * (event().good === g ? 1.65 : 1) * index;
    const multiplier = buying ? (hired("agent") ? 1.26 : 1.45) : state().charter === "merchant" ? 1.15 : 1;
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
      if (!unlocked(g) || amount <= 0 || (buying ? resources()[g] + amount > capacity() : resources()[g] < amount))
        return;
      const { units, price, pressure } = quoteTrade(g, amount, kind);
      if (!units || (buying && resources().Money < price)) return;
      addResource(g, buying ? units : -units);
      log(kind, buying ? -price : price);
      if (kind === "route") score("exports", units);
      set((s) => ({
        ...s,
        pressure: { ...s.pressure, [g]: pressure },
      }));
    });
  const makeContract = (town: Town): Contract => {
    const { deliveries, cycle, relationships, expired } = state();
    const rng = createRng(seed() + cycle + deliveries * 197 + expired * 53 + towns.indexOf(town) * 117);
    const pool = goods.filter(unlocked);
    const favorite = pool[(towns.indexOf(town) + deliveries) % pool.length];
    const g = rng.sample() < 0.5 ? favorite : pool[Math.floor(rng.sample() * pool.length)];
    const cargo: Cargo = { [g]: Math.ceil(((25 + Math.min(deliveries, 24) * 8) * (1 + rng.sample())) / basePrice[g]) };
    cargo[g] = Math.min(cargo[g]!, 36);
    if (deliveries >= 4 && favorite !== g) cargo[favorite] = Math.ceil(36 / basePrice[favorite]);
    const value = goods.reduce((v, item) => v + (cargo[item] ?? 0) * basePrice[item], 0);
    return {
      town,
      cargo,
      reward: Math.ceil(value * (1.55 + Math.min(relationships[town], 10) * 0.05)),
      due: cycle + 14 + Math.min(10, company().wins.metro) + Math.floor(rng.sample() * 10),
    };
  };
  const dispatch = (contract: Contract) =>
    batch(() => {
      if (!state().contracts.includes(contract) || !has(contract.cargo)) return;
      consume(contract.cargo);
      const { town } = contract;
      const s = state();
      const streak = s.lastDispatch >= 0 && s.cycle - s.lastDispatch <= 6 ? Math.min(s.streak + 1, 5) : 1;
      set({
        ...s,
        deliveries: s.deliveries + 1,
        streak,
        lastDispatch: s.cycle,
        relationships: { ...s.relationships, [town]: s.relationships[town] + 1 },
      });
      score("delivered", 1);
      shiftSentiment(0.2);
      log("order", Math.round(contract.reward * (1 + (streak - 1) * 0.1)));
      const contracts = towns
        .slice(0, Math.min(3, state().deliveries + 1))
        .map((t) => state().contracts.find((c) => c !== contract && c.town === t) ?? makeContract(t));
      set((s) => ({ ...s, contracts }));
    });
  const isOpen = (i: number) => plotOrder.indexOf(i) < Math.min(12, 4 + state().deliveries + state().stage);
  const first = () => state().plots.every((p) => !p) && state().deliveries === 0;
  const cost = (kind: Building) => (first() ? 0 : plans[kind].cost);
  const changePlot = (i: number, plot: Facility | null) => set((s) => ({ ...s, plots: s.plots.with(i, plot) }));
  const build = (i: number, kind: Building) =>
    batch(() => {
      const paid = cost(kind);
      if (!isOpen(i) || state().plots[i] || state().deliveries < plans[kind].unlock || resources().Money < paid) return;
      log("build", -paid);
      changePlot(i, { kind, paid, level: 1, paused: false });
      if (!state().deliveries && state().plots.filter(Boolean).length === 1) {
        const g = plans[kind].output!;
        set((s) => ({
          ...s,
          contracts: [{ town: "orchard", cargo: { [g]: plans[kind].units * 2 }, reward: 55, due: 0 }],
        }));
      }
    });
  const upgradeCost = (p: Facility) => plans[p.kind].cost * p.level * 2;
  const manage = (i: number, action: "pause" | "upgrade" | "remove") =>
    batch(() => {
      const p = state().plots[i];
      if (!p) return;
      if (action === "remove") {
        log("salvage", Math.floor(p.paid * 0.65));
        changePlot(i, null);
      } else if (action === "pause") changePlot(i, { ...p, paused: !p.paused });
      else {
        const amount = upgradeCost(p);
        if (!plans[p.kind].output || p.level >= 3 || resources().Money < amount) return;
        log("build", -amount);
        changePlot(i, { ...p, level: p.level + 1, paid: p.paid + amount });
      }
    });
  const move = (from: number, to: number) =>
    batch(() => {
      if (!isOpen(to)) return;
      const a = state().plots[from];
      changePlot(from, state().plots[to]);
      changePlot(to, a);
    });
  const production = (i: number) => {
    const p = state().plots[i];
    if (!p) return null;
    const { output, units, inputs } = plans[p.kind];
    if (!output) return null;
    const nearby = state().plots.filter((q, j) => q && !q.paused && adjacent(i, j));
    const power = nearby.some((q) => q?.kind === "turbine");
    const connected = nearby.some((q) => q && plans[q.kind].output && inputs[plans[q.kind].output!]);
    const cargo: Cargo = {};
    for (const g of goods) if (inputs[g]) cargo[g] = inputs[g]! * p.level;
    const amount =
      units * p.level +
      Number(power) +
      Number(hired("engineer") && Object.keys(inputs).length > 0) +
      Number(connected) +
      Number(state().charter === "maker" && !Object.keys(inputs).length);
    const status = p.paused
      ? "paused"
      : !has(cargo)
        ? "waiting"
        : resources()[output] + amount > capacity()
          ? "full"
          : "running";
    return { amount, output, cargo, status, connected, power } as const;
  };
  const setRoute = (g: Good, rule: Sale | null) => {
    if (!count("depot")) return;
    const routes = { ...state().routes };
    if (rule) routes[g] = rule;
    else delete routes[g];
    set((s) => ({ ...s, routes }));
  };
  const step = () => {
    const pressure = { ...state().pressure };
    for (const g of goods) pressure[g] *= 0.9;
    set((s) => ({ ...s, cycle: s.cycle + 1, pressure, sentiment: s.sentiment * 0.75 }));
    const c = company();
    if (c.project && c.deadline <= state().cycle) {
      updateCompany({ project: null, failed: c.failed + 1, remaining: {} });
      shiftSentiment(-0.25);
    }
    const pay = payroll();
    if (pay > 0) {
      if (resources().Money >= pay) log("wages", -pay);
      else updateCompany({ staff: [], strikes: c.strikes + 1 });
    }
    const contracts = state().contracts.map((c) => {
      if (!c.due || c.due > state().cycle) return c;
      shiftSentiment(-0.12);
      set((s) => ({ ...s, expired: s.expired + 1 }));
      return makeContract(c.town);
    });
    let produced = 0;
    for (let i = 0; i < 12; i++) {
      const run = production(i);
      if (run?.status !== "running") continue;
      consume(run.cargo);
      addResource(run.output, run.amount);
      produced += run.amount;
    }
    set((s) => ({ ...s, produced: s.produced + produced, contracts }));
    score("produced", produced);
    if (hired("dispatcher") && state().cycle % 3 === 0) {
      const ready = contracts.filter((c) => has(c.cargo)).sort((a, b) => a.due - b.due)[0];
      if (ready) dispatch(ready);
    }
    if (count("depot"))
      for (const g of goods) {
        const rule = state().routes[g];
        if (rule)
          trade(
            g,
            Math.min(
              count("depot") * (4 + Math.min(10, company().wins.bridge)),
              Math.floor(resources()[g] - rule.reserve),
            ),
            "route",
          );
      }
    if (fair().deadline && state().cycle >= fair().deadline)
      set((s) => ({ ...s, league: { ...s.league, deadline: 0, misses: s.league.misses + 1 } }));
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
      consume(stage.cargo);
      log("project", -stage.cash);
      set((s) => ({ ...s, stage: s.stage + 1 }));
    });
  const choose = (charter: Charter) => {
    if (state().deliveries >= 2 && !state().charter) set((s) => ({ ...s, charter }));
  };
  const inherit = (legacy: number) => {
    set((s) => ({ ...s, legacy }));
    addResource(Money, legacy * 50);
  };
  return {
    state,
    startFair,
    fairTargets,
    nextLegacy,
    company,
    register,
    hire,
    hired,
    payroll,
    bidFor,
    supply,
    restore: (snapshot: DistrictSnapshot) => set(snapshot),
    advance,
    capacity,
    has,
    build,
    manage,
    upgradeCost,
    move,
    production,
    cost,
    isOpen,
    dispatch,
    quoteTrade,
    trade,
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
