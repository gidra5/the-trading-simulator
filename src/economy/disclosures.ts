import { createRng } from "../rng";
import type { DistrictSnapshot } from "./district";
import { boroughs, type Borough } from "./metropolis";

const phases = ["sealed", "exposed", "released", "disclosed", "hearing", "confessed", "cleared", "banned"] as const;
export type Bulletin = {
  borough: Borough;
  phase: (typeof phases)[number];
  news: "award" | "recall";
  release: number;
  entry: number;
  close: number;
  standing: number;
};
export function validBulletin(b: Bulletin | null) {
  if (b === null) return true;
  if (!b || !boroughs.includes(b.borough) || !phases.includes(b.phase) || !["award", "recall"].includes(b.news))
    return false;
  const price = (n: number) => Number.isInteger(n) && n >= 100 && n <= 540;
  const invested =
    b.phase === "exposed" ||
    b.phase === "hearing" ||
    b.phase === "confessed" ||
    b.phase === "cleared" ||
    b.phase === "banned";
  return (
    Number.isSafeInteger(b.release) &&
    (b.phase === "disclosed" ? b.release >= 0 : b.release > 0) &&
    Number.isInteger(b.standing) &&
    Math.abs(b.standing) <= 2 &&
    (invested ? price(b.entry) : b.entry === 0) &&
    (b.phase === "sealed" || b.phase === "exposed" ? b.close === 0 : price(b.close))
  );
}

const deposit = 20;
const disclosureFee = 3;
const refund = 16;
const hearingLength = 5;
const penaltyLength = 24;
const effectLength = 12;
const sessions = 36;
const exposure = (b: Bulletin) => 60 - 10 * b.standing;
const direction = (b: Bulletin) => (b.news === "award" ? 1 : -1);
const net = (b: Bulletin) => Math.max(-deposit, Math.min(36, direction(b) * (b.close - b.entry)));

// Nothing happens unless the player opens a file. Real positions in an
// issuer prevent access, and an unopened tip never affects a quoted price.
export function createDisclosures(
  state: () => DistrictSnapshot,
  seed: () => number,
  eligible: () => boolean,
  cash: () => number,
  base: (id: Borough) => number,
  post: (bulletin: Bulletin, amount: number, netIncome: number) => void,
) {
  const current = () => state().finance.bulletin;
  const now = () => state().cycle;
  const pause = (b: Bulletin) =>
    b.phase === "hearing" || (b.phase === "banned" && now() < b.release + hearingLength + penaltyLength);
  const blocked = (id: Borough) => {
    const b = current();
    return !!b && (pause(b) || (b.borough === id && (b.phase === "sealed" || b.phase === "exposed")));
  };
  const enabled = () =>
    eligible() &&
    (!!current() ||
      state().campaign.mode === "builder" ||
      (state().orientation >= 20 &&
        (state().finance.income >= 1 || state().stage > 0 || !!state().work.deals.Investment)));
  const ready = () => enabled() && (!current() || now() >= current()!.release + sessions);
  const candidates = () => {
    const f = state().finance;
    return state().metro.open.filter(
      (id) =>
        state().neighbors.firms[id].active &&
        !f.holdings[id] &&
        !f.futures.some((p) => p.borough === id) &&
        !f.options.some((p) => p.borough === id) &&
        !(f.venture?.borough === id && f.venture.sold === null),
    );
  };
  const open = () => {
    if (!ready()) return;
    const available = candidates();
    if (!available.length) return;
    const rng = createRng(seed() + now() * 4093);
    const borough = available[Math.floor(rng.sample() * available.length)];
    const mark = base(borough);
    // Keep room for the surprise even at the ends of the quote band.
    const news = mark < 130 || (mark <= 510 && rng.sample() < 0.5) ? "award" : "recall";
    post(
      { borough, news, phase: "sealed", release: now() + 6, entry: 0, close: 0, standing: current()?.standing ?? 0 },
      0,
      0,
    );
  };
  const announcement = (b: Bulletin, raw: number) => Math.min(540, Math.max(100, raw + direction(b) * 24));
  const mark = (id: Borough) => {
    const b = current();
    const raw = base(id);
    return b?.borough === id && now() >= b.release && now() < b.release + effectLength ? announcement(b, raw) : raw;
  };
  const answer = (b: Bulletin, action: "publish" | "trade" | "confess") => {
    if (current() !== b || !eligible()) return;
    if (action === "confess") {
      if (b.phase !== "hearing") return;
      post({ ...b, phase: "confessed" }, refund, refund - deposit);
      return;
    }
    if (b.phase !== "sealed" || now() >= b.release) return;
    if (action === "publish") {
      post(
        {
          ...b,
          phase: "disclosed",
          release: now(),
          close: announcement(b, base(b.borough)),
          standing: Math.min(2, b.standing + 1),
        },
        disclosureFee,
        disclosureFee,
      );
    } else if (cash() >= deposit) {
      post({ ...b, phase: "exposed", entry: mark(b.borough) }, -deposit, 0);
    }
  };
  const tick = () => {
    const b = current();
    if (!b || now() < b.release) return;
    if (b.phase === "sealed" || b.phase === "exposed") {
      post({ ...b, phase: b.phase === "sealed" ? "released" : "hearing", close: mark(b.borough) }, 0, 0);
    } else if (b.phase === "hearing" && now() >= b.release + hearingLength) {
      const guilty = createRng(seed() + b.release * 191 + boroughs.indexOf(b.borough)).sample() * 100 < exposure(b);
      const change = guilty ? -deposit : net(b);
      post(
        { ...b, phase: guilty ? "banned" : "cleared", standing: Math.max(-2, b.standing - (guilty ? 2 : 1)) },
        deposit + change,
        change,
      );
    }
  };
  const held = () => (current()?.phase === "exposed" || current()?.phase === "hearing" ? deposit : 0);
  return {
    enabled,
    ready,
    candidates,
    open,
    mark,
    blocked,
    answer,
    tick,
    held,
    net,
    exposure,
    deposit,
    refund,
    disclosureFee,
    hearingLength,
    penaltyLength,
    effectLength,
    sessions,
  };
}
