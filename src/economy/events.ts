import { createRng } from "../rng";
import { clamp } from "../utils";
import type { Sector } from "./circulation";
import type { DistrictSnapshot } from "./district";
import { Resource, type InventoryState } from "./inventory";
import { boroughs } from "./metropolis";

export const civicKinds = [
  "fluOutbreak",
  "railStrike",
  "expoBid",
  "harvestSurplus",
  "creditCrunch",
  "energyBoom",
] as const;
type Kind = (typeof civicKinds)[number];
type Choice = "a" | "b";
type Decision = { kind: Kind; choice: Choice; cycle: number };
const duration = (kind: Kind, choice: Choice) => {
  if (kind === "railStrike") return choice === "a" ? 12 : 8;
  if (kind === "fluOutbreak" || (choice === "a" && (kind === "expoBid" || kind === "energyBoom"))) return 12;
  return 0;
};
export const newCivicEvent = () => ({
  active: null as Kind | null,
  effect: null as { kind: Kind; choice: Choice; until: number } | null,
  next: 24,
  history: [] as Decision[],
});
type CivicEvent = ReturnType<typeof newCivicEvent>;

const eventAt = (seed: number, cycle: number) =>
  civicKinds[Math.floor(createRng(seed + cycle).sample() * civicKinds.length)];
export function tickEvent(event: CivicEvent, cycle: number, deliveries: number, seed: number): CivicEvent {
  if (event.effect && cycle >= event.effect.until) return { ...event, effect: null };
  if (event.active || cycle < event.next || deliveries < 2) return event;
  const active = eventAt(seed, cycle);
  return { ...event, active, next: cycle + 24 };
}

const costs: Record<Kind, [number, Sector]> = {
  fluOutbreak: [30, "employers"],
  railStrike: [25, "households"],
  expoBid: [40, "employers"],
  harvestSurplus: [20, "wholesale"],
  creditCrunch: [35, "bank"],
  energyBoom: [28, "industry"],
};

export function createEvents(
  state: () => DistrictSnapshot,
  inventory: InventoryState,
  capacity: () => number,
  relate: (bloc: keyof DistrictSnapshot["council"]["legitimacy"], amount: number) => void,
  sentiment: (delta: number) => void,
  study: (points: number) => void,
  resolve: (event: CivicEvent, neighbors: DistrictSnapshot["neighbors"], decision: Decision) => void,
) {
  const { resources, circulation } = inventory;
  const { Medicine, Tools, Food } = Resource;
  const payment = (kind: Kind, choice: Choice): [number, Sector] => {
    if (choice === "b") return [kind === "harvestSurplus" ? 15 : 0, "households"];
    if (kind === "fluOutbreak" && resources().Medicine >= 4) return [0, "employers"];
    if (kind === "energyBoom" && resources().Tools >= 2) return [0, "industry"];
    return costs[kind];
  };
  const canAnswer = (choice: Choice) => {
    const kind = state().civicEvent.active;
    if (!kind || resources().Money < payment(kind, choice)[0]) return false;
    return (
      kind !== "harvestSurplus" ||
      choice === "b" ||
      (circulation.available(Food) >= 10 && resources().Food + 10 <= capacity())
    );
  };
  const prosperity = (delta: number) =>
    circulation.update({
      residents: circulation.state().residents.map((h) => ({ ...h, prosperity: clamp(h.prosperity + delta, 0, 100) })),
    });
  const answer = (choice: Choice) => {
    const { cycle, civicEvent, neighbors } = state();
    const kind = civicEvent.active;
    if (!kind || !canAnswer(choice)) return;
    const [cost, sector] = payment(kind, choice);
    if (!inventory.transferCash(sector, -cost)) return;
    const a = choice === "a";
    let firms = neighbors.firms;
    switch (kind) {
      case "fluOutbreak":
        if (a && !cost) {
          inventory.removeResource(Medicine, 4);
          circulation.note("wallet", "table", Medicine, 4);
          circulation.update({
            consumed: { ...circulation.state().consumed, Medicine: circulation.state().consumed.Medicine + 4 },
          });
        }
        relate("labor", a ? 4 : -2);
        if (a) relate("mainStreet", 4);
        prosperity(a ? 6 : -4);
        break;
      case "railStrike":
        if (a) circulation.wage(cost);
        relate(a ? "labor" : "industry", a ? 3 : 2);
        break;
      case "expoBid":
        if (a) {
          sentiment(0.35);
          study(15);
          relate("mainStreet", 4);
          relate("industry", 4);
        }
        break;
      case "harvestSurplus":
        if (a) {
          circulation.move(Food, -10, "wallet");
          inventory.addResource(Food, 10);
        } else {
          prosperity(8);
          relate("labor", 3);
          relate("mainStreet", 3);
        }
        break;
      case "creditCrunch":
        sentiment(a ? 0.25 : -0.18);
        relate("industry", a ? 4 : -1);
        if (a) {
          relate("mainStreet", 4);
          firms = { ...firms };
          for (const b of boroughs) {
            const firm = firms[b];
            if (firm.active && firm.trust < 4)
              firms[b] = { ...firm, trust: firm.trust + 1, backstops: firm.backstops + 1 };
          }
        }
        break;
      case "energyBoom":
        if (!a) sentiment(0.15);
        else if (!cost) {
          inventory.removeResource(Tools, 2);
          circulation.note("wallet", "factory", Tools, 2);
        }
    }
    const decision = { cycle, kind, choice };
    const turns = duration(kind, choice);
    resolve(
      {
        active: null,
        effect: turns ? { kind, choice, until: cycle + turns } : null,
        next: cycle + 24,
        history: [decision, ...civicEvent.history.slice(0, 11)],
      },
      { ...neighbors, firms },
      decision,
    );
  };
  return { canAnswer, answer };
}

export function validCivicEvent(d: DistrictSnapshot, seed: number) {
  const { cycle, civicEvent } = d;
  const { active, effect, next, history } = civicEvent;
  if (Object.keys(civicEvent).length !== 4) return false;
  if (!Number.isSafeInteger(next) || next < 24 || next > cycle + 24 || history.length > 12) return false;
  if (
    !history.every(
      (h, i) =>
        h &&
        Object.keys(h).length === 3 &&
        civicKinds.includes(h.kind) &&
        (h.choice === "a" || h.choice === "b") &&
        Number.isSafeInteger(h.cycle) &&
        h.cycle >= 24 &&
        h.cycle <= (i ? history[i - 1].cycle - 24 : cycle),
    )
  )
    return false;
  const last = history[0];
  if (active !== null) return active === eventAt(seed, next - 24) && effect === null && next >= (last?.cycle ?? 0) + 48;
  if (next !== (last?.cycle ?? 0) + 24) return false;
  if (!last) return effect === null;
  const until = last.cycle + duration(last.kind, last.choice);
  return until <= cycle
    ? effect === null
    : effect !== null &&
        Object.keys(effect).length === 3 &&
        effect.kind === last.kind &&
        effect.choice === last.choice &&
        effect.until === until;
}
