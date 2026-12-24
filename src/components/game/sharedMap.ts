import { goods, plans, type DistrictSnapshot } from "../../economy/district";
import { binLimit } from "../../economy/logistics";
import type { WorldView } from "../../partners/common";
import { dealTraffic, type ContractsState } from "../../partners/contracts";

type Peer = WorldView["peers"][number] & { online: boolean };
const colors = { red: "#fd8872", blue: "#75caff", gold: "#ffc55d", green: "#6be1ab" };
export type MapFounder = Peer & { label: string; color: string; sites: number[] };

// The map sees all the streets and crews. Ownership, operating controls and
// the set of sites the local economy can produce from stay with that founder.
export function sharedMapView(district: DistrictSnapshot, peers: readonly Peer[], book: ContractsState | null) {
  const owners = new Map<number, MapFounder>();
  const founders: MapFounder[] = [];
  const traffic = book ? dealTraffic(book) : [];
  if (!peers.length && !traffic.length)
    return { founders, owners, plots: district.plots, roads: district.roads, network: district.network };
  const plots = { ...district.plots };
  const roads = [...district.roads];
  const shops = { ...district.network.shops };
  const trips = [...district.network.trips];
  for (const peer of peers) {
    const buildings = Object.keys(peer.plots).map(Number);
    const sites = buildings.length ? buildings : peer.roads;
    const owner = { ...peer, label: peer.company || peer.name, color: colors[peer.seat], sites };
    if (sites.length) founders.push(owner);
    for (const i of buildings) {
      owners.set(i, owner);
      plots[i] = peer.plots[i];
      if (peer.shops[i]) shops[i] = peer.shops[i];
    }
    for (const i of peer.roads) owners.set(i, owner);
    roads.push(...peer.roads);
    trips.push(...peer.trips);
  }
  trips.push(...traffic);
  return { founders, owners, plots, roads, network: { ...district.network, shops, trips } };
}

export function sharedStatus(owner: MapFounder, i: number) {
  const plot = owner.plots[i];
  if (plot.paused) return "paused";
  const plan = plans[plot.kind];
  if (!plan.output) return "running";
  if (plot.wear >= 100) return "waiting";
  const shop = owner.shops[i];
  if (!shop || (shop.shift !== "owner" && shop.shift !== "working" && shop.shift !== "machine")) return "waiting";
  for (const g of goods) if ((shop.input[g] ?? 0) < (plan.inputs[g] ?? 0) * plot.level) return "waiting";
  if (shop.output + plot.level * plan.units > binLimit) return "full";
  return "running";
}
