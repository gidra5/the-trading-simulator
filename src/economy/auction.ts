import { batch } from "solid-js";
import { createRng } from "../rng";
import { basePrice, goods, type Cargo, type DistrictSnapshot, type Good } from "./district";
import type { InventoryState } from "./inventory";
import { createTradeDesk, newBook, validBook, type Exchange } from "./tradeDesk";
import { neighborPrice } from "./neighbors";

export const products = ["radio", "tonic", "chronometer", "express", "pullman"] as const;
export type Product = (typeof products)[number];
export const catalog: Record<Product, { cargo: Cargo; opening: number }> = {
  radio: { cargo: { Commodities: 12, Tools: 5 }, opening: 185 },
  tonic: { cargo: { Food: 16, Medicine: 6 }, opening: 145 },
  chronometer: { cargo: { Tools: 10, Engines: 1 }, opening: 310 },
  express: { cargo: { Commodities: 10, Tools: 6, Engines: 2 }, opening: 520 },
  pullman: { cargo: { Commodities: 18, Medicine: 6, Tools: 8, Engines: 3 }, opening: 780 },
};

const bidders = ["grand", "emery", "west", "york"] as const;
type Bid = { bidder: (typeof bidders)[number]; amount: number };
const favorites: Record<Product, Bid["bidder"]> = {
  radio: "grand",
  tonic: "emery",
  chronometer: "grand",
  express: "west",
  pullman: "west",
};
type Sale = Bid & { product: Product; promoted: boolean };
type Listing = { product: Product; closes: number; promoted: boolean; reserve: number; bids: Bid[] };
export const auctionCycles = 8;
export const newAuction = () => ({
  live: null as Listing | null,
  sold: { radio: 0, tonic: 0, chronometer: 0, express: 0, pullman: 0 },
  recent: [] as Sale[],
  nextSwap: 0,
  swaps: 0,
  book: newBook(),
});
type Auction = ReturnType<typeof newAuction>;

const limited = (product: Product) => product === "express" || product === "pullman";
const collected = (sold: Auction["sold"]) => products.filter((id) => sold[id] > 0).length;
const openingBid = (product: Product, featured: boolean, sold: Auction["sold"]) =>
  Math.round(catalog[product].opening * (featured ? 1.25 : 1) * (collected(sold) === products.length ? 1.15 : 1));
const reservePrice = (opening: number) => Math.round(opening * 1.25);

export function validAuction(state: Auction) {
  const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
  const validBid = (b: Bid) => bidders.includes(b?.bidder) && count(b.amount) && b.amount > 0 && b.amount <= 3500;
  const { live, sold, recent } = state;
  return (
    Object.keys(sold).length === products.length &&
    products.every((id) => count(sold[id]) && (!limited(id) || sold[id] + Number(live?.product === id) <= 4)) &&
    count(state.nextSwap) &&
    count(state.swaps) &&
    validBook(state.book) &&
    recent.length ===
      Math.min(
        4,
        products.reduce((sum, id) => sum + sold[id], 0),
      ) &&
    recent.every(
      (s) => validBid(s) && products.includes(s.product) && sold[s.product] > 0 && typeof s.promoted === "boolean",
    ) &&
    (live === null ||
      (products.includes(live.product) &&
        typeof live.promoted === "boolean" &&
        count(live.closes) &&
        Array.isArray(live.bids) &&
        live.bids.length > 0 &&
        live.bids.length <= auctionCycles &&
        [false, true].some((featured) => live.bids[0]?.amount === openingBid(live.product, featured, sold)) &&
        (live.reserve === 0 || live.reserve === reservePrice(live.bids[0].amount)) &&
        live.bids.every(
          (bid, i) =>
            validBid(bid) &&
            (live.promoted || bid.bidder !== "york") &&
            (!i || (bid.amount > live.bids[i - 1].amount && bid.bidder !== live.bids[i - 1].bidder)),
        )))
  );
}

export function createAuction(
  read: () => DistrictSnapshot,
  write: (auction: Auction) => void,
  inventory: InventoryState,
  log: (amount: number) => boolean,
  seed: () => number,
  capacity: () => number,
  engineer: () => boolean,
  exchange: Exchange,
) {
  const { resources, addResource, removeResource } = inventory;
  const current = () => read().auction;
  const unlocked = () => read().deliveries >= 8 || read().campaign.mode === "builder" || engineer();
  const deskOpen = () => unlocked() || exchange.trader();
  const paperRate = () => (read().charter === "merchant" ? 40 : 60);
  const editions = () => (read().charter === "maker" ? 4 : 3);
  const nextShow = () => (Math.floor(read().cycle / 12) + 1) * 12;
  const featured = () => products[(seed() + Math.floor(read().cycle / 12)) % products.length];
  const opening = (product: Product) => openingBid(product, featured() === product, current().sold);
  const canList = (product: Product, promoted: boolean) =>
    unlocked() &&
    !current().live &&
    inventory.circulation.balance("auction") >= opening(product) &&
    (!limited(product) || current().sold[product] < editions()) &&
    (!promoted || resources().Money >= paperRate()) &&
    goods.every((g) => resources()[g] >= (catalog[product].cargo[g] ?? 0));
  const list = (product: Product, promoted: boolean, reserve: boolean) =>
    batch(() => {
      if (!canList(product, promoted) || (promoted && !log(-paperRate()))) return;
      for (const g of goods) {
        const units = catalog[product].cargo[g];
        if (units) removeResource(g, units);
      }
      const amount = opening(product);
      const bidder = bidders[(seed() + read().cycle) % 3];
      write({
        ...current(),
        live: {
          product,
          promoted,
          closes: read().cycle + auctionCycles,
          reserve: reserve ? reservePrice(amount) : 0,
          bids: [{ bidder, amount }],
        },
      });
    });

  const canClose = () => {
    const { live } = current();
    return !!live && live.closes - read().cycle <= auctionCycles / 2 && live.bids.at(-1)!.amount >= live.reserve;
  };
  const close = () =>
    batch(() => {
      const { live, sold, recent } = current();
      if (!live || (read().cycle < live.closes && !canClose())) return;
      const { product, promoted, bids } = live;
      const leader = bids.at(-1)!;
      // Other founders can clear the auction house's cash between bid
      // and settlement. Return the consignment if the bid cannot be paid.
      if (leader.amount < live.reserve || !log(leader.amount)) {
        const { cargo } = catalog[product];
        for (const g of goods) if (cargo[g]) addResource(g, cargo[g]!);
        write({ ...current(), live: null });
        return;
      }
      write({
        ...current(),
        live: null,
        sold: { ...sold, [product]: sold[product] + 1 },
        recent: [{ ...leader, product, promoted }, ...recent.slice(0, 3)],
      });
    });

  // One binding bid at opening. Each round a different house may raise it.
  // Draw from the city seed and clock so closing a save cannot reroll the room.
  const bidding = () => {
    const { live } = current();
    if (!live) return;
    const { cycle } = read();
    const { product, promoted, closes, bids } = live;
    const leader = bids.at(-1)!;
    if (cycle >= closes) return close();
    const rng = createRng(seed() + closes * 31 + cycle * 79);
    const candidates = bidders.filter((id) => id !== leader.bidder && (promoted || id !== "york"));
    const bidder =
      promoted && cycle === closes - auctionCycles + 1
        ? "york"
        : candidates[Math.floor(rng.sample() * candidates.length)];
    const favorite = favorites[product] === bidder;
    if (!favorite && bidder !== "york" && rng.sample() < (live.reserve ? 0.2 : 0.3)) return;
    const premium = bidder === "york" ? 0.18 : favorite ? 0.12 : 0.07;
    const amount = leader.amount + Math.round(bids[0].amount * (premium + rng.sample() * 0.05));
    if (amount > inventory.circulation.balance("auction")) return;
    write({ ...current(), live: { ...live, bids: [...bids, { bidder, amount }] } });
  };

  // Barter uses the local relative prices, without the cash market's markup.
  // Every pair shares the same cooldown.
  const swapCycles = () => (read().academy.mastery.Trading === "specialist" ? 2 : 4);
  const fee = () => (read().charter === "broker" ? 10 : 11);
  const value = (g: Good) =>
    Math.round(
      100 *
        inventory.circulation.factor(g) *
        basePrice[g] *
        (1 + read().pressure[g]) *
        neighborPrice(read().neighbors, g),
    );
  const quote = (give: Good, take: Good, units: number) => {
    const cost = Math.ceil((units * value(take) * fee()) / (10 * value(give)));
    if (!deskOpen() || read().cycle < current().nextSwap) return { cost, status: "closed" } as const;
    if (give === take) return { cost, status: "same" } as const;
    if (!Number.isInteger(units) || units < 1 || units > 10) return { cost, status: "invalid" } as const;
    if (inventory.circulation.available(take) < units) return { cost, status: "empty" } as const;
    if (resources()[give] < cost) return { cost, status: "short" } as const;
    if (resources()[take] + units > capacity()) return { cost, status: "full" } as const;
    return { cost, status: "ready" } as const;
  };
  const swap = (give: Good, take: Good, units: number) =>
    batch(() => {
      const { cost, status } = quote(give, take, units);
      if (status !== "ready") return;
      inventory.circulation.move(give, cost, "wallet");
      inventory.circulation.move(take, -units, "wallet");
      removeResource(give, cost);
      addResource(take, units);
      write({ ...current(), nextSwap: read().cycle + swapCycles(), swaps: current().swaps + 1 });
    });
  const desk = createTradeDesk(
    read,
    (book) => write({ ...current(), book }),
    inventory,
    capacity,
    deskOpen,
    { quote, swap, value, fee },
    exchange,
  );
  return {
    desk,
    swapCycles,
    tick() {
      bidding();
      desk.tick();
    },
    limited,
    patronage: () => collected(current().sold),
    paperRate,
    editions,
    featured,
    nextShow,
    opening,
    canList,
    list,
    canClose,
    close,
    quote,
    swap,
  };
}
