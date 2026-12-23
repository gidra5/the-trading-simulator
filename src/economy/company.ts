import type { Resource } from "./inventory";
import type { Cargo } from "./district";

export const roles = ["engineer", "agent", "dispatcher"] as const;
export type Role = (typeof roles)[number];
export const wages = { engineer: 9, agent: 5, dispatcher: 8 };
export const projects = ["metro", "hospital", "bridge"] as const;
export type Project = (typeof projects)[number];
export const bids: Record<Project, { cargo: Cargo; payment: number; deposit: number; cycles: number }> = {
  metro: { cargo: { Tools: 18, Commodities: 30 }, payment: 850, deposit: 180, cycles: 18 },
  hospital: { cargo: { Food: 50, Medicine: 25 }, payment: 750, deposit: 150, cycles: 15 },
  bridge: { cargo: { Engines: 12, Tools: 24, Commodities: 42 }, payment: 2600, deposit: 500, cycles: 24 },
};
export const newCompany = () => ({
  name: "",
  staff: [] as Role[],
  wins: { metro: 0, hospital: 0, bridge: 0 },
  failed: 0,
  strikes: 0,
  project: null as Project | null,
  deadline: 0,
  remaining: {} as Cargo,
  payment: 0,
  deposit: 0,
});

export function progressBid(project: Project, wins: number) {
  const bid = bids[project];
  const scale = 1 + 0.5 * wins;
  const cargo: Cargo = {};
  for (const [g, n] of Object.entries(bid.cargo)) cargo[g as Exclude<Resource, Resource.Money>] = Math.ceil(n * scale);
  return { ...bid, cargo, payment: Math.round(bid.payment * scale), deposit: Math.round(bid.deposit * scale) };
}
