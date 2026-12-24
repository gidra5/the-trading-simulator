import { createRng } from "../rng";
import { clamp } from "../utils";

// Numbered runs use a workshop lot once. The channel fixes the print run,
// price and number of possible customers before any goods leave the shelf.
export const signatures = [
  "bread",
  "cake",
  "remedy",
  "blanket",
  "lens",
  "weekly",
  "atlas",
  "camera",
  "radio",
  "tram",
] as const;
export type Signature = (typeof signatures)[number];
export const channels = ["window", "press", "air"] as const;
export type Channel = (typeof channels)[number];
const offers = {
  window: { size: 4, visits: 6, cost: 0, rate: 1.5, interest: 78 },
  press: { size: 6, visits: 9, cost: 1, rate: 2, interest: 60 },
  air: { size: 8, visits: 12, cost: 3, rate: 2.7, interest: 42 },
};
export const opening = (item: Signature, channel: Channel, grade: number, regular: number, cycle: number) => ({
  item,
  channel,
  grade,
  regular,
  cycle,
  visits: 0,
  sold: 0,
  income: 0,
  markedDown: false,
});
type Edition = ReturnType<typeof opening>;
export const newBrand = () => ({ loyalty: 0, serial: 0, soldOut: [] as Signature[], current: null as Edition | null });
type Brand = ReturnType<typeof newBrand>;
export const houseTarget = 4;
export const terms = (issue: Edition, brand: Brand, hot: boolean) => {
  const ad = offers[issue.channel];
  const chance =
    ad.interest +
    Math.floor((issue.grade - 100) / 2) +
    brand.loyalty * 4 +
    (hot ? 10 : 0) +
    (issue.markedDown ? 20 : 0);
  return {
    size: ad.size,
    visits: ad.visits,
    cost: ad.cost * issue.regular,
    price: Math.round(
      issue.regular * ad.rate * (brand.soldOut.length >= houseTarget ? 1.1 : 1) * (issue.markedDown ? 0.75 : 1),
    ),
    clearance: Math.round(issue.regular * 0.25),
    chance: clamp(chance, 5, 95),
    closed: issue.sold === ad.size || issue.visits === ad.visits,
  };
};
export const validBrand = (brand: Brand) => {
  const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
  if (!count(brand.serial) || !count(brand.loyalty) || brand.loyalty > Math.min(5, brand.serial)) return false;
  const { soldOut } = brand;
  if (
    !Array.isArray(soldOut) ||
    soldOut.length > Math.min(signatures.length, brand.serial) ||
    new Set(soldOut).size !== soldOut.length ||
    !soldOut.every((item) => signatures.includes(item))
  )
    return false;
  const e = brand.current;
  if (e === null) return true;
  if (!signatures.includes(e.item) || !channels.includes(e.channel) || !brand.serial) return false;
  return (
    count(e.cycle) &&
    count(e.regular) &&
    e.regular > 0 &&
    count(e.grade) &&
    e.grade >= 60 &&
    e.grade <= 150 &&
    count(e.visits) &&
    e.visits <= offers[e.channel].visits &&
    count(e.sold) &&
    e.sold <= Math.min(offers[e.channel].size, e.visits) &&
    count(e.income) &&
    typeof e.markedDown === "boolean"
  );
};

// One visitor every two cycles. Nothing rolls again on a reload or when
// the player switches tabs. Unsold numbered stock clears at the deadline.
export function visit(brand: Brand, cycle: number, hot: boolean) {
  const issue = brand.current;
  if (!issue || cycle < issue.cycle + 2 * (issue.visits + 1)) return;
  const offer = terms(issue, brand, hot);
  if (offer.closed) return;
  const rng = createRng(brand.serial * 1531 + issue.cycle * 31 + issue.visits * 101);
  const bought = Number(rng.sample() * 100 < offer.chance);
  const visits = issue.visits + 1;
  const sold = issue.sold + bought;
  const clearance = visits === offer.visits ? offer.size - sold : 0;
  const amount = bought * offer.price + clearance * offer.clearance;
  const change = sold === offer.size ? 1 : clearance > offer.size / 2 ? -1 : 0;
  return {
    brand: {
      ...brand,
      soldOut:
        sold === offer.size && !brand.soldOut.includes(issue.item) ? [...brand.soldOut, issue.item] : brand.soldOut,
      loyalty: clamp(brand.loyalty + change, 0, 5),
      current: { ...issue, visits, sold, income: issue.income + amount },
    },
    units: bought + clearance,
    amount,
  };
}
