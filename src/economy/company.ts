import { batch } from "solid-js";
import type { Cargo, Good, DistrictSnapshot } from "./district";

export const companyBenefits = ["healthPlan", "trainingStipend"] as const;
type Benefit = (typeof companyBenefits)[number];
export const profitShares = [0, 5, 10] as const;
export const roles = ["engineer", "agent", "dispatcher"] as const;
export type Role = (typeof roles)[number];
export const wages = { engineer: 9, agent: 5, dispatcher: 8 };
export const projects = ["metro", "hospital", "bridge"] as const;
export type Project = (typeof projects)[number];
const bids: Record<Project, { cargo: Cargo; payment: number; deposit: number; cycles: number }> = {
  metro: { cargo: { Tools: 18, Commodities: 30 }, payment: 850, deposit: 180, cycles: 18 },
  hospital: { cargo: { Food: 50, Medicine: 25 }, payment: 750, deposit: 150, cycles: 15 },
  bridge: { cargo: { Engines: 12, Tools: 24, Commodities: 42 }, payment: 2600, deposit: 500, cycles: 24 },
};
const jobs = {
  dispatcher: { cost: 0, cycles: 2, fee: 7 },
  agent: { cost: 6, cycles: 4, fee: 21 },
  engineer: { cost: 20, cycles: 5, fee: 42 },
};
type Booking = { start: number; due: number; cost: number; payment: number; priority: boolean };
const newCrew = () => ({
  bookings: { dispatcher: null, engineer: null, agent: null } as Record<Role, Booking | null>,
  completed: { dispatcher: 0, engineer: 0, agent: 0 },
  net: 0,
});
type Crew = ReturnType<typeof newCrew>;
const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
export const validCrew = (crew: Crew) =>
  count(crew.net) &&
  roles.every((role) => {
    const booking = crew.bookings[role];
    return (
      count(crew.completed[role]) &&
      (booking === null ||
        (!!booking &&
          count(booking.start) &&
          count(booking.due) &&
          booking.due > booking.start &&
          booking.cost === jobs[role].cost &&
          count(booking.payment) &&
          booking.payment >= booking.cost &&
          typeof booking.priority === "boolean"))
    );
  });
export const newCompany = () => ({
  name: "",
  staff: [] as Role[],
  benefits: [] as Benefit[],
  profitShare: 0 as (typeof profitShares)[number],
  wins: { metro: 0, hospital: 0, bridge: 0 },
  failed: 0,
  strikes: 0,
  project: null as Project | null,
  deadline: 0,
  remaining: {} as Cargo,
  payment: 0,
  deposit: 0,
  crew: newCrew(),
});

export function createCrew(
  state: () => DistrictSnapshot,
  update: (change: Partial<ReturnType<typeof newCompany>>) => void,
  cash: () => number,
  log: (kind: "wages" | "award", amount: number) => boolean,
  management: () => boolean,
) {
  const crew = () => state().company.crew;
  const completed = () => roles.reduce((total, role) => total + crew().completed[role], 0);
  const capacity = () => 1 + Number(completed() >= 4) + Number(completed() >= 10);
  const active = () => roles.filter((role) => !!crew().bookings[role]).length;
  const quote = (role: Role): Booking => {
    const { cost, fee, cycles } = jobs[role];
    const start = state().cycle;
    const priority = roles[Math.floor(start / 4) % roles.length] === role;
    const experience = Math.min(5, crew().completed[role]);
    const multiplier = state().work.deals.Management === "partner" ? 1.25 : 1;
    const payment = cost + Math.round(fee * multiplier * (1 + experience * 0.1 + (priority ? 0.5 : 0)));
    return {
      start,
      due: start + cycles - Number(state().academy.mastery.Management === "mentor"),
      payment,
      cost,
      priority,
    };
  };
  const canAssign = (role: Role) =>
    management() &&
    !!state().company.name &&
    !crew().bookings[role] &&
    active() < capacity() &&
    cash() >= jobs[role].cost;
  const assign = (role: Role) =>
    batch(() => {
      if (!canAssign(role)) return;
      const booking = quote(role);
      if (booking.cost && !log("wages", -booking.cost)) return;
      update({ crew: { ...crew(), bookings: { ...crew().bookings, [role]: booking } } });
    });
  const tick = () => {
    for (const role of roles) {
      const current = crew();
      const booking = current.bookings[role];
      if (!booking || state().cycle < booking.due) continue;
      if (!log("award", booking.payment)) continue;
      update({
        crew: {
          bookings: { ...current.bookings, [role]: null },
          completed: { ...current.completed, [role]: current.completed[role] + 1 },
          net: current.net + booking.payment - booking.cost,
        },
      });
    }
  };
  return { quote, assign, canAssign, tick, capacity, active, completed };
}

export function progressBid(project: Project, wins: number) {
  const bid = bids[project];
  const scale = 1 + 0.5 * wins;
  const cargo: Cargo = {};
  for (const [g, n] of Object.entries(bid.cargo)) cargo[g as Good] = Math.ceil(n * scale);
  return { ...bid, cargo, payment: Math.round(bid.payment * scale), deposit: Math.round(bid.deposit * scale) };
}
