import { openBooks } from "../economy/opening";
import type { CirculationSnapshot } from "../economy/circulation";
import { createRoot } from "solid-js";
import { ProgressionNode } from "../progression/data";
import {
  createDistrict,
  buildings,
  charters,
  goods,
  cycleMs,
  type DistrictSnapshot,
  type Plan,
  type Good,
  type Charter,
} from "../economy/district";
import { createInventory, Resource, type Inventory } from "../economy/inventory";
import { projects, roles, type Project, type Role } from "../economy/company";
import { techs, opportunities, type Technology, type Perk } from "../economy/knowledge";
import { boroughs, metropolisComplete, type Expansion } from "../economy/metropolis";
import { validCell } from "../economy/world";

export const maxSites = 160;
export const maxRoads = 240;
export const seats = ["red", "blue", "gold", "green"] as const;
export type Seat = (typeof seats)[number];
export const jobs = ["papers", "yard", "library"] as const;
export const signals = ["look", "staff", "supply", "thanks"] as const;
export type Action =
  | { kind: "build"; at: number; plan: Plan }
  | { kind: "upgrade" | "remove" | "pause" | "employ" | "automate" | "tend"; at: number }
  | { kind: "pay"; at: number; band: 0 | 1 | 2 }
  | { kind: "connect"; at: number; to: number | null }
  | { kind: "move"; at: number; to: number }
  | { kind: "dispatch"; order: number; due: number; reward: number }
  | { kind: "invest" | "recruit" | "supply" | "fair" }
  | { kind: "annex" | "fund"; area: Expansion }
  | { kind: "bid"; project: Project }
  | { kind: "shift"; job: (typeof jobs)[number] }
  | { kind: "hire"; role: Role }
  | { kind: "learn"; tech: Technology }
  | { kind: "perk"; perk: Perk }
  | { kind: "charter"; charter: Charter }
  | { kind: "sale" | "purchase"; good: Good; units: number; price: number }
  | { kind: "export"; good: Good; reserve: number | null }
  | { kind: "signal"; at: number; signal: (typeof signals)[number] }
  | { kind: "speed"; speed: number };
type Entry = {
  seat: Seat;
  kind: Action["kind"];
  cycle: number;
  at: number | null;
  signal: (typeof signals)[number] | null;
};
const member = () => ({ shifts: 0, lastShift: -1, builds: 0, deliveries: 0 });
export type City = {
  seed: number;
  district: DistrictSnapshot;
  stock: Inventory;
  circulation: CirculationSnapshot;
  speed: number;
  team: Record<Seat, ReturnType<typeof member>>;
  log: Entry[];
  towerAt: number | null;
  finishedAt: number | null;
};
export function createOffice(seed: number) {
  const inv = createInventory();
  const d = createDistrict(
    inv,
    () => seed,
    () => 1,
    (node) => node === ProgressionNode.Entrepreneur,
  );
  return { d, inv };
}
export function startCity(seed: number): City {
  return createRoot((dispose) => {
    const { d, inv } = createOffice(seed);
    d.found("classic", "Union Company");
    inv.addResource(Resource.Money, 180);
    const city = {
      seed,
      district: d.state(),
      stock: inv.resources(),
      circulation: inv.circulation.state(),
      speed: 2,
      team: { red: member(), blue: member(), gold: member(), green: member() },
      log: [],
      towerAt: null,
      finishedAt: null,
    };
    dispose();
    return city;
  });
}

// Requests express game actions. Only the server determines the result.
function apply(office: ReturnType<typeof createOffice>, city: City, seat: Seat, a: Action) {
  const { d, inv } = office;
  const before = d.state(),
    stock = inv.resources(),
    at = "at" in a ? a.at : null;
  const n = d.logistics;
  if ("at" in a && !validCell(a.at)) return false;
  const player = city.team[seat];
  switch (a.kind) {
    case "build":
      if (a.plan === "road") {
        if (before.roads.length >= maxRoads || before.roads.includes(a.at)) return false;
        d.pave(a.at);
      } else {
        if (!buildings.includes(a.plan) || Object.keys(before.plots).length >= maxSites) return false;
        d.build(a.at, a.plan);
      }
      if (d.state() !== before) player.builds++;
      break;
    case "remove":
      if (before.roads.includes(a.at)) {
        d.pave(a.at);
        break;
      }
      d.manage(a.at, "remove");
      break;
    case "upgrade":
    case "pause":
      d.manage(a.at, a.kind);
      break;
    case "employ":
      n.employ(a.at);
      break;
    case "tend":
      n.tend(a.at);
      break;
    case "pay":
      n.setWage(a.at, a.band);
      break;
    case "automate":
      n.automate(a.at);
      break;
    case "recruit":
      n.recruit();
      break;
    case "move":
      if (!validCell(a.to) || a.to === a.at) return false;
      d.move(a.at, a.to);
      break;
    case "connect":
      if (!n.shop(a.at) && !n.site(a.at)) return false;
      if (a.to !== null && !validCell(a.to)) return false;
      if (a.to === null && !n.line(a.at)) return false;
      n.connect(a.at, a.to);
      break;
    case "dispatch": {
      if (!Number.isInteger(a.order)) return false;
      const order = before.contracts[a.order];
      if (!order || order.due !== a.due || order.reward !== a.reward || !d.canDispatch(order)) return false;
      d.dispatch(order);
      player.deliveries++;
      break;
    }
    case "sale":
    case "purchase":
      if (
        !goods.includes(a.good) ||
        ![1, 5, 10, 20].includes(a.units) ||
        d.quoteTrade(a.good, a.units, a.kind).price !== a.price
      )
        return false;
      d.trade(a.good, a.units, a.kind);
      break;
    case "export":
      if (
        !goods.includes(a.good) ||
        (a.reserve !== null && (!Number.isInteger(a.reserve) || a.reserve < 0 || a.reserve > d.capacity()))
      )
        return false;
      d.setRoute(a.good, a.reserve === null ? null : { reserve: a.reserve, floor: 0 });
      break;
    case "shift": {
      if (!jobs.includes(a.job) || player.lastShift >= before.cycle) return false;
      if (a.job === "library") d.study(6);
      else if (a.job === "papers") {
        if (!inv.transferCash("employers", 8)) return false;
      } else {
        const g = Resource.Commodities;
        if (stock[g] + 2 > d.capacity() || !inv.circulation.move(g, -2, "wallet")) return false;
        inv.addResource(g, 2);
      }
      player.shifts++;
      player.lastShift = before.cycle;
      break;
    }
    case "charter":
      if (!charters.includes(a.charter)) return false;
      d.choose(a.charter);
      break;
    case "perk":
      if (!opportunities.includes(a.perk)) return false;
      d.selectPerk(a.perk);
      break;
    case "fair":
      d.startFair();
      break;
    case "invest":
      d.invest();
      break;
    case "fund":
    case "annex":
      if (!boroughs.slice(1).includes(a.area)) return false;
      if (a.kind === "fund") d.fund(a.area);
      else d.annex(a.area);
      break;
    case "learn":
      if (!techs.includes(a.tech)) return false;
      d.learn(a.tech);
      break;
    case "hire":
      if (!roles.includes(a.role)) return false;
      d.hire(a.role);
      break;
    case "bid":
      if (!projects.includes(a.project)) return false;
      d.bidFor(a.project);
      break;
    case "supply":
      d.supply();
      break;
    case "speed":
      if (seat !== "red" || ![0, 1, 2, 4, 8].includes(a.speed) || a.speed === city.speed) return false;
      city.speed = a.speed;
      break;
    case "signal":
      if (!signals.includes(a.signal) || at === null) return false;
      break;
    default:
      return false;
  }
  if (a.kind !== "speed" && a.kind !== "signal" && d.state() === before && inv.resources() === stock) return false;
  const item: Entry = { kind: a.kind, seat, cycle: before.cycle, at, signal: a.kind === "signal" ? a.signal : null };
  city.log = [item, ...city.log.slice(0, 19)];
  if (d.state().stage === 3) city.towerAt ??= before.cycle;
  if (metropolisComplete(d.state())) city.finishedAt ??= before.cycle;
  return true;
}

export function simulate(city: City, cycles: number, seat: Seat, action: Action | null) {
  return createRoot((dispose) => {
    try {
      const office = createOffice(city.seed);
      const { d, inv } = office;
      // Cities stay active while a new client is deployed. Initialize the
      // optional businesses that arrived after the first shared cities.
      city.district.work.household ??= d.state().work.household;
      city.district.fabrication.brand ??= d.state().fabrication.brand;
      city.circulation ??= openBooks(city.district, city.stock.Money, 0);
      d.restore(city.district);
      inv.restore({ resources: city.stock, circulation: city.circulation });
      if (cycles) d.advance((d.state().cycle + cycles) * cycleMs);
      const accepted =
        action !== null && typeof action === "object" && !Array.isArray(action) && apply(office, city, seat, action);
      if (!d.company().name && d.permits() >= 4) d.register("Union Company");
      city.district = d.state();
      city.stock = inv.resources();
      city.circulation = inv.circulation.state();
      return accepted;
    } finally {
      dispose();
    }
  });
}
