import { boroughOf, boroughs, type Borough } from "../economy/metropolis";
import { boardDirective } from "../economy/finance";
import { railEnabled } from "../economy/logistics";
import type { GameSnapshot } from "../routes/game/createGame";
import type { Command } from "./commands";
import { isEmployed, knowledgeCatalog, type ContractsState, type DealAction } from "./contracts";
import type { Seat } from "./seats";

export const founderStats = (d: GameSnapshot["district"]) => ({
  earned: d.earned,
  deliveries: d.deliveries,
  plotsCount: Object.keys(d.plots).length,
  publications: d.academy.manuals.length + d.academy.books.length + d.academy.papers.length,
});
export function publicFounder(seat: Seat, p: GameSnapshot, chair: Seat | null, online: boolean) {
  const { company, network, plots, roads, metro } = p.district;
  const labor: Record<Borough, number> = { riverside: 0, foundry: 0, uptown: 0, heights: 0 };
  for (const area of boroughs) labor[area] = Math.floor(metro.population[area] / 3);
  for (const [cell, s] of Object.entries(network.shops))
    if (!s.partner?.hire && !["vacant", "owner", "machine"].includes(s.shift)) labor[boroughOf(+cell)]--;
  return {
    seat,
    name: p.actor.meta.name,
    online,
    isChair: seat === chair,
    ...founderStats(p.district),
    company: company.name,
    boards: boroughs.map((b) => boardDirective(p.district.finance, b)),
    catalog: knowledgeCatalog(p, online),
    plots,
    roads,
    railway: railEnabled(p.district),
    trips: network.trips,
    shops: network.shops,
    labor,
  };
}
type Peer = ReturnType<typeof publicFounder>;
export type WorldView = {
  player: GameSnapshot;
  peers: Peer[];
  contracts: ContractsState;
  chair: Seat | null;
  creditor: Seat | null;
  otherMoney: number;
  breakUntil: number;
};
export function neighborhood(seat: Seat, peers: Peer[], player: GameSnapshot, book: ContractsState) {
  const labor: Record<Borough, number> = { riverside: 0, foundry: 0, uptown: 0, heights: 0 };
  for (const p of peers) for (const b of boroughs) labor[b] += p.labor[b];
  return {
    ventureBuff:
      book.venture?.until && book.venture.pledges[seat]
        ? { project: book.venture.project, until: book.venture.until }
        : null,
    occupied: new Set(peers.flatMap((p) => Object.keys(p.plots).map(Number))),
    roads: peers.flatMap((p) => p.roads),
    labor,
    employed: isEmployed(book, seat),
    otherShops: peers.reduce((n, p) => n + Object.keys(p.shops).filter((i) => !p.plots[+i].paused).length, 0),
    publicShift: true,
    directed: (b: Borough, policy: "growth" | "supply") => peers.some((p) => p.boards[boroughs.indexOf(b)] === policy),
    stores: null,
    government: true,
    deliveries: Math.max(player.district.deliveries, ...peers.map((p) => p.deliveries)),
  };
}
export type WorldAction =
  | { kind: "commands"; commands: Command[] }
  | { kind: "deal"; action: DealAction }
  | { kind: "break" | "comfort" | "sleep" | "interrupt" | "recover" };
