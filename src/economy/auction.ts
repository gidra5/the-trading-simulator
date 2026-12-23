import { batch } from "solid-js";
import { createRng } from "../rng";
import { basePrice, goods, type Cargo, type DistrictSnapshot, type Good } from "./district";
import type { InventoryState } from "./inventory";
import { createTradeDesk, newBook, validBook, type Exchange } from "./tradeDesk";
import { neighborPrice } from "./neighbors";

export const products = ["radio", "tonic", "express"] as const;
export type Product = (typeof products)[number];
export const catalog: Record<Product, { cargo: Cargo; opening: number }> = {
  radio: { cargo: { Commodities: 12, Tools: 5 }, opening: 185 },
  tonic: { cargo: { Food: 16, Medicine: 6 }, opening: 145 },
  express: { cargo: { Commodities: 10, Tools: 6, Engines: 2 }, opening: 520 },
};

const bidders = ["grand", "emery", "west", "york"] as const;
type Bid = { bidder: (typeof bidders)[number]; amount: number };
type Sale = Bid & { product: Product; promoted: boolean };
type Listing = { product: Product; closes: number; promoted: boolean; bids: Bid[] };
export const auctionCycles = 8;
export const newAuction = () => ({
  live: null as Listing | null,
  sold: { radio: 0, tonic: 0, express: 0 },
  recent: [] as Sale[],
  nextSwap: 0,
  swaps: 0,
  book: newBook(),
});
type Auction = ReturnType<typeof newAuction>;

export function validAuction(state: Auction) {
  const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
  const validBid = (b: Bid) => bidders.includes(b?.bidder) && count(b.amount) && b.amount > 0 && b.amount <= 2000;
  const { live, sold, recent } = state;
  return (
    products.every((id) => count(sold[id])) &&
    sold.express + Number(live?.product === "express") <= 4 &&
    count(state.nextSwap) &&
    count(state.swaps) &&
    validBook(state.book) &&
    recent.length === Math.min(4, sold.radio + sold.tonic + sold.express) &&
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
        [catalog[live.product].opening, Math.round(catalog[live.product].opening * 1.25)].includes(
          live.bids[0]?.amount,
        ) &&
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
  const opening = (product: Product) => Math.round(catalog[product].opening * (featured() === product ? 1.25 : 1));
  const canList = (product: Product, promoted: boolean) =>
    unlocked() &&
    !current().live &&
    inventory.circulation.balance("auction") >= opening(product) &&
    (product !== "express" || current().sold.express < editions()) &&
    (!promoted || resources().Money >= paperRate()) &&
    goods.every((g) => resources()[g] >= (catalog[product].cargo[g] ?? 0));
  const list = (product: Product, promoted: boolean) =>
    batch(() => {
      if (!canList(product, promoted) || (promoted && !log(-paperRate()))) return;
      for (const g of goods) {
        const units = catalog[product].cargo[g];
        if (units) removeResource(g, units);
      }
      const bidder = bidders[(seed() + read().cycle) % 3];
      write({
        ...current(),
        live: {
          product,
          promoted,
          closes: read().cycle + auctionCycles,
          bids: [{ bidder, amount: opening(product) }],
        },
      });
    });

  const canClose = () => {
    const { live } = current();
    return !!live && live.closes - read().cycle <= auctionCycles / 2;
  };
  const close = () =>
    batch(() => {
      const { live, sold, recent } = current();
      if (!live || !canClose()) return;
      const { product, promoted, bids } = live;
      const leader = bids.at(-1)!;
      // Other founders can clear the auction house's cash between bid
      // and settlement. Return the consignment if the bid cannot be paid.
      if (!log(leader.amount)) {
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
    const favorite = products.indexOf(product) === bidders.indexOf(bidder);
    if (!favorite && bidder !== "york" && rng.sample() < 0.3) return;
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
