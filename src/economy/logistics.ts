import { hasTechnology } from "./knowledge";
import { dynastyCrests } from "./campaign";
import { boardDirective } from "./finance";
import { forecast } from "./weather";
import { batch, createMemo } from "solid-js";
import { landStock, validSources, workLand, type Crop, type Sources } from "./sources";
import { validCell, worldDistance as distance, worldId, worldMax, worldMin, worldPosition } from "./world";
import { basePrice, goods, plans, type Building, type Cargo, type DistrictSnapshot, type Good } from "./district";
import { boroughOf, boroughs, offsetOf, type Borough } from "./metropolis";
import { neighborsByBorough, reservedCash } from "./neighbors";
import { adjoining, side, type Terrain } from "./terrain";
import { Resource, type InventoryState } from "./inventory";

type Site = { i: number; firm: Borough; kind: Building };
type Line = { from: number; to: number; good: Good; express: boolean };
export const expressCost = 35;
const travel = ["commute", "return", "freight", "contract", "transfer", "rail"] as const;
type Trip = {
  path: number[];
  express: boolean;
  kind: (typeof travel)[number];
  start: number;
  due: number;
  good: Good | null;
  units: number;
  destination: number | null;
};
const shifts = ["owner", "vacant", "home", "commute", "working", "return", "machine"] as const;
export const wageBands = [0, 1, 2] as const;
type Band = (typeof wageBands)[number];
type Shop = {
  // Room-only reservation. Never trust a saved solo city's claimed employment.
  partner?: { hire: number; cents: number; earned: number; outbound: number; imports: Partial<Record<Good, number>> };
  wageBand: Band;
  shift: (typeof shifts)[number];
  until: number;
  input: Cargo;
  output: number;
  batches: number;
};
export const newNetwork = () => ({
  sites: [] as Site[],
  lines: [] as Line[],
  trips: [] as Trip[],
  shops: {} as Record<number, Shop>,
  sources: {} as Sources,
  recruiting: false,
  hauled: 0,
  purchases: 0,
  wages: 0,
});
type Network = ReturnType<typeof newNetwork>;
type Production = { amount: number; cargo: Cargo; output: Good };
type Options = {
  read: () => DistrictSnapshot;
  write: (network: Network) => void;
  inventory: InventoryState;
  roads: () => Set<number>;
  land: (i: number) => Terrain;
  free: (i: number) => boolean;
  capacity: () => number;
  wage: () => number;
  rewardRaise: () => void;
  takeBelt: () => void;
  seed: () => number;
  rapid: () => boolean;
  labor: (area: Borough) => number;
  automation: () => boolean;
  post: (kind: "wages" | "build" | "neighbor", amount: number) => boolean;
  firms: (firms: DistrictSnapshot["neighbors"]["firms"]) => void;
};
const railAxis = (value: number, anchor: number) =>
  anchor +
  96 *
    Math.max(
      Math.ceil((worldMin - anchor) / 96),
      Math.min(Math.floor((worldMax - anchor) / 96), Math.round((value - anchor) / 96)),
    );
const terminals = boroughs.map((area) => offsetOf(area) + 11 * side + 16);
type Plots = DistrictSnapshot["plots"];
export const railTerminals = (plots: Plots) => [
  ...terminals,
  ...Object.entries(plots).flatMap(([i, p]) => (p.kind === "yard" && !p.paused ? [+i] : [])),
];
const nearestStation = (i: number, hubs: number[]) => {
  const { x, y } = worldPosition(i);
  let nearest = worldId(railAxis(x, 16), railAxis(y, 11));
  for (const at of hubs) if (distance(i, at) < distance(i, nearest)) nearest = at;
  return nearest;
};
const range = 192;
export const railEnabled = (d: DistrictSnapshot) =>
  d.campaign.mode === "builder" || hasTechnology(d.academy, "switchyard");
const longHaul = (from: number, to: number) => distance(from, to) > range;
const trainTime = (a: number, b: number, terminal: number) =>
  Math.max(1, 2 + Math.ceil(Math.log2(1 + distance(a, b) / 96)) - Number(terminal > 0));
export function railLink(from: number, to: number, hubs: number[], terminal: number) {
  if (!longHaul(from, to)) return null;
  const start = nearestStation(from, hubs),
    end = nearestStation(to, hubs);
  return { start, end, cycles: trainTime(start, end, terminal) };
}
const signed = (s: Shop) => s.shift !== "vacant" && s.shift !== "owner" && s.shift !== "machine";
export const binLimit = 24;
export function warehouseLimit(d: DistrictSnapshot, depots: number, vaults: number) {
  const base =
    48 +
    (dynastyCrests(d.campaign.ancestors).includes("magnate") ? 20 : 0) +
    (d.academy.perks.includes("survey") ? 50 : 0) +
    (d.work.deals.Entrepreneur === "partner" ? 36 : 0) +
    60 * (d.metro.open.length - 1) +
    (hasTechnology(d.academy, "containers") ? 120 : 72) * depots +
    (hasTechnology(d.academy, "coldStorage") ? 140 : 90) * vaults +
    d.stage * 24 +
    Math.min(d.company.wins.hospital, 10) * 10;
  return Math.floor(base * (1 + 0.25 * d.metro.wonders.reserve));
}
const product = (d: DistrictSnapshot, from: number) => {
  const site = d.network.sites.find((s) => s.i === from);
  if (site) return neighborsByBorough[site.firm].output;
  const p = d.plots[from];
  return p ? plans[p.kind].output : null;
};
function accepts(d: DistrictSnapshot, from: number, to: number) {
  if (from === to || (distance(from, to) > range && !railEnabled(d))) return false;
  const good = product(d, from);
  const p = d.plots[to];
  if (!good || d.network.shops[from]?.partner?.outbound || d.network.shops[to]?.partner?.imports?.[good]) return false;
  if (p) return p.kind === "depot" || !!plans[p.kind].inputs[good];
  const buyer = d.network.sites.find((s) => s.i === to);
  return !!buyer && neighborsByBorough[buyer.firm].input === good && !!d.plots[from];
}
export function validNetwork(d: DistrictSnapshot) {
  const n = d.network;
  const count = (i: number) => Number.isSafeInteger(i) && i >= 0;
  const index = validCell;
  return (
    [n.hauled, n.purchases].every(count) &&
    n.wages >= 0 &&
    validSources(n.sources, d.cycle) &&
    new Set(n.sites.map((s) => s.i)).size === n.sites.length &&
    n.sites.every(
      (s) =>
        index(s.i) &&
        boroughs.includes(s.firm) &&
        boroughOf(s.i) === s.firm &&
        d.neighbors.firms[s.firm].active &&
        plans[s.kind]?.output === neighborsByBorough[s.firm].output &&
        !d.plots[s.i] &&
        !d.roads.includes(s.i) &&
        !d.blueprint.some((p) => p.i === s.i),
    ) &&
    new Set(n.lines.map((l) => l.from)).size === n.lines.length &&
    n.lines.every(
      (l) =>
        typeof l.express === "boolean" &&
        index(l.from) &&
        index(l.to) &&
        accepts(d, l.from, l.to) &&
        l.good === product(d, l.from),
    ) &&
    Object.entries(n.shops).every(
      ([i, s]) =>
        index(+i) &&
        String(+i) === i &&
        d.plots[+i] &&
        plans[d.plots[+i]!.kind].output &&
        s.partner === undefined &&
        shifts.includes(s.shift) &&
        wageBands.includes(s.wageBand) &&
        count(s.until) &&
        count(s.output) &&
        count(s.batches) &&
        Object.entries(s.input).every(
          ([k, v]) => goods.some((g) => g === k && plans[d.plots[+i]!.kind].inputs[g]) && count(v),
        ),
    ) &&
    Object.values(n.shops).filter((s) => s.shift === "owner").length <= 1 &&
    Object.entries(d.plots).every(([i, p]) => !plans[p.kind].output || !!n.shops[+i]) &&
    n.trips.every(
      (t) =>
        travel.includes(t.kind) &&
        typeof t.express === "boolean" &&
        count(t.start) &&
        t.start <= d.cycle &&
        count(t.due) &&
        t.due > t.start &&
        count(t.units) &&
        t.path.length >= 2 &&
        t.path.length <= side * side &&
        (t.kind === "rail"
          ? // A private terminal may have been moved or removed since departure.
            t.path.length === 2 &&
            t.path.every(index) &&
            t.due - t.start >= trainTime(t.path[0], t.path[1], d.metro.wonders.transcontinental) &&
            railEnabled(d)
          : t.path.every((p, i) => index(p) && (!i || adjoining(t.path[i - 1]).includes(p)))) &&
        (t.kind === "return" || t.kind === "commute"
          ? t.good === null && t.units === 1
          : goods.includes(t.good!) && t.units > 0) &&
        (t.destination === null ||
          (index(t.destination) &&
            (d.plots[t.destination]?.kind === "depot" ||
              !!n.shops[t.destination] ||
              n.sites.some((s) => s.i === t.destination)))),
    )
  );
}

export function freightJourney(from: number, to: number, streets: Set<number>, land: (i: number) => Terrain) {
  const via = new Map([[from, from]]);
  for (const [at] of via) {
    for (const next of adjoining(at)) {
      if (via.has(next)) continue;
      if (next === to) {
        const path = [to, at];
        while (path.at(-1) !== from) path.push(via.get(path.at(-1)!)!);
        if (path.length > side * side) break;
        return { path: path.reverse(), express: true };
      }
      if (streets.has(next)) via.set(next, at);
    }
  }
  const path = [from];
  const end = worldPosition(to);
  let { x, y } = worldPosition(from);
  while (x !== end.x || y !== end.y) {
    const step = Math.sign(end.x - x);
    if (step && (y === end.y || land(worldId(x + step, y)) !== "water")) x += step;
    else y += Math.sign(end.y - y);
    path.push(worldId(x, y));
  }
  return { path, express: false };
}

type Journey = ReturnType<typeof freightJourney>;
const travelTime = ({ path, express }: Journey, rapid: boolean) =>
  Math.ceil((path.length - 1) / ((express ? 14 : 5) + (rapid ? 5 : 0)));

export function cartDuration(route: Journey, plots: Plots, rapid: boolean, snow: boolean, transitAct: boolean) {
  const { path, express } = route;
  const nearYard = (i: number) =>
    !!plots[i] &&
    !!plans[plots[i].kind].output &&
    adjoining(i).some((j) => plots[j]?.kind === "yard" && !plots[j].paused);
  const fast = nearYard(path[0]) || nearYard(path.at(-1)!);
  return Math.max(
    1,
    travelTime(route, rapid) + Number(snow && !express) - Number(fast) - Number(express && transitAct),
  );
}

export function createLogistics(o: Options) {
  const { read, write, inventory, post } = o;
  const plots = createMemo(() => read().plots);
  const hubs = createMemo(() => railTerminals(plots()));
  const station = (i: number) => nearestStation(i, hubs());
  const network = () => read().network;
  const shop = (i: number) => network().shops[i];
  const site = (i: number) => network().sites.find((s) => s.i === i);
  const lines = () => network().lines;
  const line = (i: number) => lines().find((l) => l.from === i);
  const available = (area: Borough) => {
    const residents = read().metro.population[area];
    const hired = Object.entries(network().shops).filter(
      ([i, s]) => boroughOf(+i) === area && !s.partner?.hire && signed(s),
    ).length;
    return Math.max(
      0,
      12 +
        Math.floor(residents / 3) +
        read().council.code.immigration * 3 +
        o.labor(area) -
        hired -
        read().council.publicJobs,
    );
  };
  const setShop = (i: number, s: Shop) => write({ ...network(), shops: { ...network().shops, [i]: s } });
  const openingShift = (area: Borough) => {
    if (!Object.values(network().shops).some((s) => s.shift === "owner")) return "owner";
    return network().recruiting && available(area) ? "home" : "vacant";
  };
  const open = (i: number) => {
    setShop(i, {
      wageBand: 0,
      shift: openingShift(boroughOf(i)),
      until: 0,
      input: {},
      output: 0,
      batches: 0,
    });
  };
  const employ = (i: number) => {
    const s = shop(i);
    if (!s || s.partner?.hire || s.shift === "owner" || s.shift === "machine") return;
    if (s.shift === "vacant" && !available(boroughOf(i))) return;
    const shift = s.shift === "vacant" ? "home" : "vacant";
    if (inventory.circulation.strike() === i) inventory.circulation.update({ strike: null });
    write({
      ...network(),
      recruiting: shift === "vacant" ? false : network().recruiting,
      trips: network().trips.filter((t) => t.good || t.destination !== i),
      shops: { ...network().shops, [i]: { ...s, shift, until: 0 } },
    });
  };
  const fillVacancies = () => {
    for (const [i, s] of Object.entries(network().shops))
      if (s.shift === "vacant" && available(boroughOf(+i))) employ(+i);
  };
  const recruit = () =>
    batch(() => {
      write({ ...network(), recruiting: !network().recruiting });
      if (network().recruiting) fillVacancies();
    });
  const canAutomate = (i: number) => plots()[i]?.gear === "robot" || o.automation();
  const removeRobot = (i: number) => {
    const s = shop(i);
    if (s.shift === "machine" && !o.automation()) setShop(i, { ...s, shift: "vacant", until: 0 });
  };
  const automate = (i: number) =>
    batch(() => {
      const s = shop(i);
      if (
        !s ||
        s.shift === "machine" ||
        !canAutomate(i) ||
        inventory.resources().Engines < 2 ||
        inventory.resources().Money < 150
      )
        return;
      if (!post("build", -150)) return;
      inventory.removeResource(Resource.Engines, 2);
      if (inventory.circulation.strike() === i) inventory.circulation.update({ strike: null });
      const machine = { ...s, shift: "machine" as const, until: 0 };
      if (s.partner?.hire) machine.partner = { ...s.partner, hire: 0, cents: 0, earned: 0 };
      write({
        ...network(),
        trips: network().trips.filter((t) => t.good || t.destination !== i),
        shops: { ...network().shops, [i]: machine },
      });
    });
  const connect = (from: number, to: number | null) => {
    if ((line(from)?.to ?? null) === to || (to !== null && !accepts(read(), from, to))) return false;
    const rest = lines().filter((l) => l.from !== from);
    if (to !== null) rest.push({ from, to, good: product(read(), from)!, express: line(from)?.express ?? false });
    write({ ...network(), lines: rest });
    return true;
  };
  const upgradeLine = (from: number) =>
    batch(() => {
      const current = line(from);
      if (!current || current.express) return;
      if (read().fabrication.lots.belt?.units) o.takeBelt();
      else if (!post("build", -expressCost)) return;
      write({ ...network(), lines: lines().map((l) => (l === current ? { ...l, express: true } : l)) });
    });
  // Check both sides of a swap before moving any jobs, cargo or lines.
  type MoveIssue = { reason: "workers"; area: Borough } | { reason: "range" | "inTransit" };
  const relocate = (a: number, b: number | null): MoveIssue | null => {
    const n = network();
    const address = (i: number) => (i === a ? b : i === b ? a : i);
    if (b !== null) {
      const staffed = (i: number) => !!n.shops[i] && signed(n.shops[i]);
      if (boroughOf(a) !== boroughOf(b) && staffed(a) !== staffed(b)) {
        const area = boroughOf(staffed(a) ? b : a);
        if (!available(area)) return { reason: "workers", area };
      }
      if (!railEnabled(read())) {
        if (n.lines.some((l) => distance(address(l.from)!, address(l.to)!) > range)) return { reason: "range" };
        // A disconnected supply line can still have freight on the road.
        if (
          n.trips.some(
            (t) =>
              t.good &&
              (t.destination === a || t.destination === b) &&
              distance(t.path.at(-1)!, address(t.destination)!) > range,
          )
        )
          return { reason: "inTransit" };
      }
    }
    const shops = { ...n.shops };
    delete shops[a];
    if (b !== null) delete shops[b];
    for (const [i, s] of Object.entries(n.shops)) {
      if (+i !== a && +i !== b) continue;
      const dest = address(+i);
      if (dest === null) {
        for (const g of goods) if (s.input[g]) inventory.addResource(g, s.input[g]!);
        if (s.output) inventory.addResource(product(read(), +i)!, s.output);
      } else {
        const moved = { ...s };
        delete moved.partner;
        shops[dest] = signed(s) ? { ...moved, shift: s.partner?.hire ? "vacant" : "home", until: 0 } : moved;
      }
    }
    const lines = n.lines.flatMap((l) => {
      const from = address(l.from),
        to = address(l.to);
      return from === null || to === null ? [] : [{ ...l, from, to }];
    });
    const trips = n.trips.flatMap((t) => {
      if (t.destination === null || (t.destination !== a && t.destination !== b)) return [t];
      return t.good ? [{ ...t, destination: address(t.destination) }] : [];
    });
    const strike = inventory.circulation.strike();
    if (strike !== null && (strike === a || strike === b)) inventory.circulation.update({ strike: address(strike) });
    write({ ...n, shops, lines, trips });
    return null;
  };
  const settle = () => {
    const d = read(),
      sites = [...network().sites];
    for (const area of d.metro.open) {
      const firm = d.neighbors.firms[area];
      if (!firm.active || sites.filter((s) => s.firm === area).length >= Math.ceil(firm.level / 2)) continue;
      const base = offsetOf(area) + side * 11 + 17;
      const spot = Array.from({ length: side * side }, (_, k) => offsetOf(area) + k)
        .filter((i) => o.free(i) && !d.plots[i] && !d.blueprint.some((x) => x.i === i))
        .sort((a, b) => distance(a, base) - distance(b, base))[0];
      if (spot === undefined) continue;
      const kind = ({ riverside: "clinic", foundry: "forge", uptown: "farm", heights: "works" } as const)[area];
      sites.push({ i: spot, firm: area, kind });
    }
    if (sites.length !== network().sites.length) write({ ...network(), sites });
  };
  // Walk only the connected road network. A public footpath or ferry
  // covers the direct distance when there is no practical express street.
  let streets: Set<number> | undefined;
  const routes = new Map<string, { path: number[]; express: boolean }>();
  const journey = (from: number, to: number) => {
    if (streets !== o.roads()) {
      streets = o.roads();
      routes.clear();
    }
    const key = from + "/" + to;
    if (routes.has(key)) return routes.get(key)!;
    const result = freightJourney(from, to, streets, o.land);
    routes.set(key, result);
    return result;
  };
  const snow = createMemo(() => forecast(o.seed(), read().cycle, read().campaign.mode).sky === "snow");
  const duration = (route: Journey, express: boolean) =>
    Math.max(
      1,
      cartDuration(route, plots(), o.rapid(), snow(), read().council.activeCharter === "transitAct") - Number(express),
    );
  const transit = (from: number, to: number) => {
    const link = railLink(from, to, hubs(), read().metro.wonders.transcontinental);
    const express = line(from)?.express ?? false;
    if (!link) return { rail: false, cycles: duration(journey(from, to), express) };
    return {
      rail: true,
      cycles: duration(journey(from, link.start), express) + link.cycles + duration(journey(link.end, to), express),
    };
  };
  const wageFloor = () => read().council.code.wages;
  const wage = (band: Band) => Math.round(o.wage() * 100 + Math.max(0, band - wageFloor()) * 20) / 100;
  const rate = (i: number) => {
    const s = shop(i);
    if (!s || !signed(s)) return 0;
    return s.partner?.hire ? Math.max(s.partner.cents / 100, o.wage()) : wage(s.wageBand);
  };
  const setWage = (i: number, band: Band) => {
    const s = shop(i);
    if (!s || s.partner?.hire || !signed(s) || !wageBands.includes(band) || band < wageFloor() || s.wageBand === band)
      return;
    setShop(i, { ...s, wageBand: band });
    if (inventory.circulation.strike() === i && band > wageFloor()) {
      inventory.circulation.update({ strike: null });
      o.rewardRaise();
    }
  };
  const source = (i: number) => {
    const kind = read().plots[i]?.kind;
    if (kind !== "farm" && kind !== "mill" && kind !== "forge") return null;
    return { i, ...landStock(network().sources, o.seed(), i, o.land(i), kind, read().cycle, read().campaign.mode) };
  };
  const tending = (kind: Crop) => {
    const item = kind === "forge" ? Resource.Tools : Resource.Food;
    const units = kind === "forge" ? 1 : 2;
    return { item, units, available: inventory.resources()[item] >= units && inventory.resources().Commodities >= 1 };
  };
  const tend = (i: number) =>
    batch(() => {
      const field = source(i);
      if (!field || field.tended || field.stock === field.capacity) return;
      const { item, units, available } = tending(field.kind);
      if (!available) return;
      inventory.removeResource(item, units);
      inventory.removeResource(Resource.Commodities, 1);
      inventory.circulation.note("wallet", "land", item, units);
      inventory.circulation.note("wallet", "land", Resource.Commodities, 1);
      const sources = { ...network().sources };
      workLand(sources, field, "tend");
      write({ ...network(), sources });
    });
  const price = (id: Borough, buy: boolean) => {
    const plan = neighborsByBorough[id];
    const trust = read().neighbors.firms[id].trust;
    const quote = Math.round(
      basePrice[buy ? plan.output : plan.input] * (buy ? 1.18 - trust * 0.05 : 0.9 + trust * 0.05),
    );
    return buy && boardDirective(read().finance, id) === "supply" ? Math.round(quote * 0.85) : quote;
  };
  const capped = (i: number, output: Good) => {
    const { cap } = plots()[i];
    return cap !== null && !line(i) && !shop(i).partner?.outbound && inventory.resources()[output] >= cap;
  };
  const reason = (i: number, run: Production, s = shop(i), field = source(i)) => {
    if (!s) return "vacant";
    if (capped(i, run.output)) return "capped";
    if (plots()[i].wear >= 100) return "maintenance";
    if (s.shift !== "working" && s.shift !== "owner" && s.shift !== "machine") return s.shift;
    if (
      s.shift === "working" &&
      !s.partner?.hire &&
      wageFloor() < 2 &&
      s.wageBand <= wageFloor() &&
      inventory.circulation.strike() === i
    )
      return "strike";
    if (field && field.stock < run.amount) return field.kind === "forge" ? "depleted" : "regrowing";
    if (inventory.resources().Money < rate(i)) return "wages";
    if (goods.some((g) => (s.input[g] ?? 0) < (run.cargo[g] ?? 0))) return "inputs";
    if (s.output + run.amount > binLimit) return "blocked";
    if (!line(i) && !s.partner?.outbound && inventory.resources()[run.output] + run.amount > o.capacity())
      return "full";
    return "running";
  };
  const tick = (active: number[], recipe: (i: number, working: boolean) => Production | null) => {
    if (network().recruiting) fillVacancies();
    const d = read(),
      now = d.cycle;
    const n = { ...network(), trips: [] as Trip[], shops: { ...network().shops }, sources: { ...network().sources } };
    for (const [i, s] of Object.entries(n.shops)) n.shops[+i] = { ...s, input: { ...s.input } };
    const firms = { ...d.neighbors.firms };
    for (const id of d.metro.open) firms[id] = { ...firms[id] };
    const production = { ...d.metro.production };
    let produced = 0;
    const completed = new Set<number>();
    const go = (
      from: number,
      to: number,
      kind: Trip["kind"],
      destination: number | null,
      good: Good | null,
      units: number,
      express: boolean,
    ) => {
      if (good && longHaul(from, to)) {
        destination = to;
        to = station(from);
        kind = "transfer";
      }
      const route = journey(from, to);
      const due = now + (good ? duration(route, express) : travelTime(route, o.rapid()));
      n.trips.push({ kind, express, path: route.path, start: now, due, good, units, destination });
      return due;
    };
    const nearest = (i: number, kind: "homes" | "depot") => {
      let best = station(i);
      for (const at of active) if (d.plots[at]?.kind === kind && distance(at, i) < distance(best, i)) best = at;
      return best;
    };
    for (const t of network().trips) {
      if (t.due > now) {
        n.trips.push(t);
        continue;
      }
      const { units, good } = t;
      if (!good) continue;
      const stop = t.path.at(-1)!;
      // If the original customer is now beyond cart range, store the
      // shipment in shared storage instead of starting an unlicensed train.
      const i = t.destination !== null && !railEnabled(d) && longHaul(stop, t.destination) ? null : t.destination;
      // Each manifest advances from a local collection cart to the train
      // and then a delivery cart. A million-block trip needs just two stops.
      if (i !== null && (t.kind === "transfer" || t.kind === "rail")) {
        const a = t.path.at(-1)!,
          b = station(i);
        if (a === b) go(a, i, "freight", i, good, units, t.express);
        else
          n.trips.push({
            ...t,
            kind: "rail",
            path: [a, b],
            start: now,
            due: now + trainTime(a, b, d.metro.wonders.transcontinental),
          });
        continue;
      }
      // Finish the current leg at its real stop before forwarding a load
      // to a relocated customer. Long diversions must also use the train.
      if (i !== null && stop !== i) {
        go(stop, i, t.kind, i, good, units, t.express);
        continue;
      }
      if (i === null || d.plots[i]?.kind === "depot") {
        const space = Math.max(0, Math.floor(o.capacity() - inventory.resources()[good]));
        const landed = Math.min(space, units);
        if (landed) inventory.addResource(good, landed);
        if (landed < units) n.trips.push({ ...t, units: units - landed, due: now + 1 });
        n.hauled += landed;
      } else {
        const buyer = site(i);
        if (buyer) firms[buyer.firm].raw += units;
        else {
          const s = n.shops[i];
          s.input[good] = (s.input[good] ?? 0) + units;
        }
        n.hauled += units;
      }
    }
    // A neighbor needs floor space and crews on site. One crew per site
    // can run two batches. Its buying, shift and selling windows are staggered.
    const workforce = { riverside: 0, foundry: 0, uptown: 0, heights: 0 };
    for (const { i, firm } of n.sites) {
      const phase = (now + boroughs.indexOf(firm) + o.seed()) % 4;
      const home = nearest(i, "homes");
      if (!n.trips.some((t) => t.destination === i && !t.good)) {
        if (phase === 0) go(home, i, "commute", i, null, 1, false);
        if (phase === 3) go(i, home, "return", i, null, 1, false);
      }
      if (phase !== 1 || !n.trips.some((t) => t.destination === i && !t.good)) workforce[firm] += 2;
    }
    const inbound = (i: number | null, g: Good) =>
      n.trips.reduce(
        (a, t) =>
          a +
          (t.good === g &&
          (t.destination === i || (i === null && t.destination !== null && d.plots[t.destination]?.kind === "depot"))
            ? t.units
            : 0),
        0,
      );
    const room = (i: number, g: Good) => {
      const target = n.shops[i];
      return target
        ? binLimit - (target.input[g] ?? 0) - inbound(i, g)
        : Math.floor(o.capacity() - inventory.resources()[g]) - inbound(null, g);
    };
    for (const { from, to, good, express } of lines()) {
      const seller = site(from);
      if (!seller || d.plots[to]?.paused) continue;
      const block = firms[seller.firm];
      const cost = price(seller.firm, true);
      const qty = Math.min(
        express ? 12 : 6,
        block.stock,
        room(to, good),
        Math.floor(inventory.resources().Money / cost),
      );
      if (qty <= 0) continue;
      post("neighbor", -qty * cost);
      block.stock -= qty;
      block.sold += qty;
      block.cash += qty * cost;
      n.purchases += qty;
      go(from, to, "contract", to, good, qty, express);
    }
    for (const [key, s] of Object.entries(n.shops)) {
      const i = +key;
      const paused = d.plots[i]!.paused;
      if (s.shift === "commute" && s.until <= now) {
        s.shift = "working";
        s.until = now + 8;
      }
      if (s.shift === "working" && (s.until <= now || paused)) {
        s.shift = "return";
        s.until = go(i, nearest(i, "homes"), "return", i, null, 1, false);
      }
      if (s.shift === "return" && s.until <= now) s.shift = "home";
      if (paused || s.shift === "vacant") continue;
      if (s.shift === "home") {
        s.shift = "commute";
        s.until = go(nearest(i, "homes"), i, "commute", i, null, 1, false);
      }
      const run = recipe(i, s.shift === "working");
      if (!run) continue;
      const { cargo, output, amount } = run;
      const depot = nearest(i, "depot");
      if (!capped(i, output))
        for (const g of goods) {
          if (!cargo[g] || s.partner?.imports[g] || lines().some((l) => l.to === i && l.good === g)) continue;
          const ready = (s.input[g] ?? 0) + inbound(i, g);
          if (ready >= cargo[g]! * 2) continue;
          const units = Math.min(cargo[g]! * 3 - ready, Math.floor(inventory.resources()[g]));
          if (units <= 0) continue;
          inventory.removeResource(g, units);
          go(depot, i, "freight", i, g, units, false);
        }
      const field = source(i);
      if (reason(i, run, s, field) === "running") {
        if (field) {
          workLand(n.sources, field, amount);
          inventory.circulation.note("land", "factory", output, amount);
        }
        const pay = rate(i);
        if (pay && s.partner?.hire) {
          inventory.payContractor(pay);
          s.partner = { ...s.partner, earned: s.partner.earned + Math.round(pay * 100) };
        } else if (pay) post("wages", -pay);
        n.wages += pay;
        for (const g of goods) if (cargo[g]) s.input[g]! -= cargo[g]!;
        s.output += amount;
        s.batches++;
        if (d.plots[i].level > 1) completed.add(i);
        produced += amount;
        production[boroughOf(i)] += amount;
      }
      if (!s.output || s.partner?.outbound) continue;
      const route = line(i);
      const to = route?.to ?? depot;
      const express = route?.express ?? false;
      const buyer = site(to);
      if (buyer) {
        const id = buyer.firm;
        const block = firms[id];
        const reserve = reservedCash(d.neighbors, id);
        const cost = price(id, false);
        const qty = Math.min(
          express ? 12 : 6,
          s.output,
          Math.floor((block.cash - reserve) / cost),
          binLimit - block.raw - inbound(to, output),
        );
        if (qty <= 0) continue;
        block.cash -= qty * cost;
        post("neighbor", qty * cost);
        go(i, to, "contract", to, output, qty, express);
        s.output -= qty;
      } else if (!d.plots[to]?.paused) {
        const limit = longHaul(i, to) || journey(i, to).express || o.rapid() ? 16 : 8;
        const qty = Math.min(s.output, room(to, output), binLimit, express ? limit * 2 : limit);
        if (qty <= 0) continue;
        if (s.shift === "owner" && !route) {
          inventory.addResource(output, qty);
          n.hauled += qty;
        } else go(i, to, "freight", route || d.plots[to]?.kind === "depot" ? to : null, output, qty, express);
        s.output -= qty;
      }
    }
    o.firms(firms);
    write(n);
    return { production, produced, workforce, completed };
  };
  return {
    tick,
    open,
    settle,
    site,
    shop,
    available,
    openingShift,
    employ,
    recruit,
    rate,
    wage,
    setWage,
    source,
    tending,
    tend,
    connect,
    upgradeLine,
    line,
    price,
    automate,
    canAutomate,
    removeRobot,
    reason,
    relocate,
    transit,
    railway: () => railEnabled(read()),
    targets: (from: number) =>
      [
        ...Object.keys(network().shops).map(Number),
        ...network().sites.map((s) => s.i),
        ...Object.entries(read().plots).flatMap(([i, p]) => (p.kind === "depot" ? [+i] : [])),
      ].filter((to) => accepts(read(), from, to)),
  };
}
