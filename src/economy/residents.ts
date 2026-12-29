import { seasonAt } from "./weather";
import { batch } from "solid-js";
import { reserves, classes, comfortGoods, tierGoods, families, type Circulation, type Sector } from "./circulation";
import type { createCouncil } from "./council";
import { basePrice, goods, rawGoods, type RawGood, plans, type DistrictSnapshot, type Good } from "./district";
import { recipes } from "./fabrication";
import { Resource, type InventorySnapshot, type InventoryState } from "./inventory";
import { clamp } from "../utils";

const { Food, Commodities, Medicine } = Resource;
type Essential = typeof Food | typeof Medicine;
export const staples = [Food, Medicine] as const;
const skilledPrice = 2;
type Comfort = (typeof comfortGoods)[number];
export const lifestyleTier = (prosperity: number) =>
  prosperity < 55 ? "essentials" : prosperity < 80 ? "comfortable" : "affluent";
const catalog: Record<keyof typeof tierGoods, readonly Comfort[]> = {
  essentials: tierGoods.essentials,
  comfortable: [...tierGoods.essentials, ...tierGoods.comfortable],
  affluent: comfortGoods,
};
type Purchase = Essential | Comfort | "clinic" | "college";
type Sale = (item: Purchase, amount: number, buyer: (typeof families)[number]) => void;
export type Storefront = { offer: (item: Purchase) => number; reserve: Sale };

export function privateProviders(plots: DistrictSnapshot["plots"]) {
  const active = Object.values(plots).filter((p) => !p.paused);
  return {
    clinic: active.some((p) => p.kind === "clinic"),
    college: active.some((p) => p.kind === "college"),
  };
}

// The room settles peer receipts after shopping. Reserve each unit now so
// the next family sees the same availability as in a local store.
export function storefront(inventory: InventorySnapshot, district: DistrictSnapshot, fulfill: Sale): Storefront {
  const { stand } = inventory.circulation;
  const stock = { ...inventory.resources };
  const lots = { ...district.fabrication.lots };
  const { clinic, college } = privateProviders(district.plots);
  return {
    offer(item) {
      if (item === "clinic") return clinic ? 6 : Infinity;
      if (item === "college") return college ? 10 : Infinity;
      if (item === Food || item === Medicine)
        return stand[item] && stock[item] >= stand.reserve + 1 ? stand[item] : Infinity;
      const lot = lots[item];
      if (!stand.craftRetail || !lot || lot.units < 2) return Infinity;
      return Math.max(1, Math.round((recipes[item].price * lot.grade) / 100));
    },
    reserve(item, amount, buyer) {
      if (item === Food || item === Medicine) stock[item]--;
      else if (item !== "clinic" && item !== "college") {
        const lot = lots[item]!;
        lots[item] = { ...lot, units: lot.units - 1 };
      }
      fulfill(item, amount, buyer);
    },
  };
}

// Deliveries to the three yards become supplies for the region. Merchants only
// commission new production when short. Raw materials grow back on actual plots.
const replenishment: Record<RawGood, number> = { Food: 38, Commodities: 26, Stone: 22, Iron: 16, Copper: 10 };
function restock(c: Circulation) {
  const { plots, delivery } = c.state();
  const renewed = { ...plots };
  for (const g of rawGoods) renewed[g] = Math.min(reserves[g], plots[g] + replenishment[g]);
  c.update({ plots: renewed });
  const outgoing = { ...delivery };
  for (const g of goods) {
    const units = Math.min(outgoing[g], 8, Math.max(0, c.target(g) - c.available(g)));
    if (units && c.transfer("wholesale", "freight", basePrice[g] * units)) {
      outgoing[g] -= units;
      c.move(g, units, "freight");
    }
    const used = Math.min(outgoing[g], 2);
    if (used) {
      outgoing[g] -= used;
      c.note("freight", "orders", g, used);
    }
  }
  c.update({ delivery: outgoing });
  for (const g of rawGoods) {
    const units = Math.min(32, Math.floor(c.state().plots[g]), Math.max(0, c.target(g) - c.available(g)));
    if (!units || !c.transfer("wholesale", "industry", units * basePrice[g])) continue;
    c.harvest(g, units, "industry");
    c.move(g, units, "industry");
    c.transfer("industry", "employers", units);
  }
  const supplied = { ...c.state().supplied };
  for (const building of ["clinic", "forge", "works"] as const) {
    const { inputs, output } = plans[building];
    if (!output) continue;
    let runs = Math.min(4, c.target(output) - c.available(output));
    let bill = 0;
    for (const g of goods)
      if (inputs[g]) {
        runs = Math.min(runs, Math.floor(c.available(g) / inputs[g]!));
        bill += inputs[g]! * basePrice[g];
      }
    const gross = runs * basePrice[output];
    if (runs <= 0 || c.balance("industry") < runs * (bill + 1) || c.balance("wholesale") < gross) continue;
    c.transfer("industry", "wholesale", bill * runs);
    for (const g of goods) if (inputs[g]) c.move(g, -inputs[g]! * runs, "factory");
    c.transfer("industry", "employers", runs);
    c.move(output, runs, "factory");
    supplied[output] += runs;
    c.transfer("wholesale", "industry", gross);
  }
  c.update({ supplied });
}

export function createResidents(
  inventory: InventoryState,
  read: () => DistrictSnapshot,
  council: ReturnType<typeof createCouncil>,
  revenue: (cash: number) => void,
  take: (item: Comfort, units: number) => void,
) {
  const c = inventory.circulation;
  const price = (g: Essential) => Math.ceil(basePrice[g] * c.factor(g) * (1 + read().pressure[g]) * 1.15);
  const post = (field: Essential | "reserve", value: number) => {
    const limit = field === "reserve" ? 100 : field === Food ? 20 : 50;
    if (!Number.isInteger(value) || value < 0 || value > limit || c.state().stand[field] === value) return;
    c.update({ stand: { ...c.state().stand, [field]: value } });
  };
  const relief = () =>
    batch(() => {
      const cycle = read().cycle;
      if (c.state().relief > cycle || inventory.resources().Food < families.length) return;
      inventory.removeResource(Food, families.length);
      const residents = c.state().residents.map((r, i) => {
        c.note("wallet", families[i], Food, 1);
        return { ...r, food: r.food + 1, prosperity: Math.min(100, r.prosperity + 4) };
      });
      c.update({ residents, relief: cycle + 12 });
      council.relate("labor", 2);
      council.relate("mainStreet", 1);
    });
  const negotiated = () => read().cycle < c.state().bargaining;
  const bargain = () => {
    if (c.state().influence < 4 || negotiated()) return;
    c.update({ bargaining: read().cycle + 24, influence: c.state().influence - 4, strike: null });
    council.relate("labor", 2);
    council.relate("industry", -1);
  };
  const hall = () => Object.values(read().plots).some((p) => p.kind === "hall" && !p.paused);
  const settlement = () => (hall() ? 5 : 8);
  const settleStrike = () =>
    batch(() => {
      const cost = settlement();
      if (c.strike() === null || !inventory.transferCash("households", -cost)) return;
      const residents = c.state().residents.map((h, i) => {
        if (classes[i] !== "labor") return h;
        const share = Math.ceil((cost - i) / 3);
        c.external("households", families[i], -share);
        return { ...h, cash: h.cash + share, income: h.income + share };
      });
      c.update({ residents, strike: null });
      council.relate("labor", 1);
    });
  const organize = () => {
    const { network, plots, cycle, work, council: office } = read();
    const floor = office.code.wages;
    const hired = Object.entries(network.shops).filter(
      ([id, s]) => !plots[+id]?.paused && !s.partner?.hire && !["owner", "vacant", "machine"].includes(s.shift),
    );
    const { residents, influence } = c.state();
    const qualified = hired.length >= 4 || work.shifts.papers + work.shifts.freight + work.shifts.library >= 30;
    const weak = residents.slice(0, 3).some((h) => h.short || h.prosperity < 35);
    const periodic = cycle % 12 === 0;
    const power = clamp(influence + (periodic ? Number(qualified) + Number(hall()) : 0), 0, 12);
    const pickets = hired.filter(([, s]) => s.shift === "working" && s.until > cycle + 1 && s.wageBand <= floor);
    if (
      c.strike() !== null ||
      office.activeCharter === "welfareCompact" ||
      read().company.profitShare >= 5 ||
      !periodic ||
      cycle < 24 ||
      floor === 2 ||
      !weak ||
      negotiated() ||
      hired.length < 4 ||
      !pickets.length
    ) {
      c.update({ influence: power });
      return;
    }
    const [at] = pickets[(cycle / 12) % pickets.length];
    c.update({ strike: +at, walkouts: c.state().walkouts + 1, influence: Math.min(12, power + 1) });
  };
  const craftRetail = (enabled: boolean) => {
    const { stand } = c.state();
    if (stand.craftRetail !== enabled) c.update({ stand: { ...stand, craftRetail: enabled } });
  };
  const fulfillSale: Sale = (item, amount, buyer) => {
    const stand = { ...c.state().stand };
    if (item === "clinic") stand.visits++;
    else if (item === "college") stand.tuition++;
    else if (item === Food || item === Medicine) inventory.removeResource(item, 1);
    else {
      take(item, 1);
      stand.crafted++;
    }
    // Pair both legs at fulfillment so a later dividend cannot spend a peer's receipt.
    c.external("households", buyer, amount);
    revenue(amount);
    c.update({ stand: { ...stand, sales: stand.sales + 1, revenue: stand.revenue + amount } });
  };
  const tick = (competitors: Storefront[] | null) => {
    const { cycle, council: office } = read();
    const struck = c.strike();
    if (struck !== null) {
      const worker = read().network.shops[struck];
      if (
        !worker ||
        worker.partner?.hire ||
        ["machine", "owner", "vacant"].includes(worker.shift) ||
        read().plots[struck].paused ||
        office.code.wages === 2
      ) {
        c.update({ strike: null });
      } else if (worker.wageBand > office.code.wages) {
        c.update({ strike: null });
        council.relate("labor", 1);
      } else if (cycle % 4 === 0) council.relate("labor", -1);
    }
    if (cycle % 4) return;
    if (!competitors) return organize();
    const stores = [storefront(inventory.snapshot(), read(), fulfillSale), ...competitors];
    const cheapest = (item: Purchase) =>
      stores.reduce((best, shop) => (shop.offer(item) < best.offer(item) ? shop : best));
    const s = c.state(),
      consumed = { ...s.consumed },
      shortage = { ...s.shortage };
    const residents = s.residents.map((h) => ({ ...h }));
    for (const g of goods) shortage[g] = 0;
    const dividend = Math.min(8, Math.floor(s.payday / 3));
    const prosperity = Number(office.publicJobs >= 3) + (office.activeCharter === "welfareCompact" ? 3 : 0);
    // Rotate the queue each payday so a shortage never falls on the same family by array order.
    for (let n = 0; n < families.length; n++) {
      const i = (n + cycle / 4) % families.length,
        id = families[i],
        bloc = classes[i],
        h = residents[i];
      const receive = (source: Sector, wages: number) => {
        if (wages && c.external(source, id, -wages)) {
          h.cash += wages;
          h.income += wages;
        }
      };
      if (council.served(bloc, "education")) h.skilled = true;
      if (bloc === "labor") {
        receive(
          "employers",
          Math.ceil((3 + (i === 2 ? 1 : 0)) * council.wageFactor()) +
            (negotiated() ? 2 : 0) +
            (h.skilled ? skilledPrice : 0),
        );
        receive("households", dividend);
      } else if (bloc === "mainStreet") {
        // Owner-operators must purchase their own timber before a tool sale.
        const cost = basePrice.Commodities * 2,
          offer = basePrice.Tools;
        if (
          h.cash >= cost &&
          c.available(Commodities) >= 2 &&
          c.balance("wholesale") >= offer &&
          c.available(Resource.Tools) < c.target(Resource.Tools)
        ) {
          c.move(Commodities, -2, id);
          c.external("wholesale", id, cost);
          h.cash -= cost;
          h.spent += cost;
          c.move(Resource.Tools, 1, id);
          receive("wholesale", offer);
        } else receive("employers", h.skilled ? 8 : 5);
      } else receive("industry", read().produced ? 12 : 7);
      const purchase = (item: Purchase, reserve: number, ceiling: number) => {
        const seller = cheapest(item);
        const bill = seller.offer(item);
        if (bill > ceiling || h.cash < bill + reserve) return false;
        h.cash -= bill;
        h.spent += bill;
        if (item !== "clinic" && item !== "college") c.note("wallet", id, item, 1);
        seller.reserve(item, bill, id);
        return true;
      };
      const buy = (g: Essential) => {
        const ask = price(g);
        if (!purchase(g, 0, c.available(g) ? ask : Infinity)) {
          if (h.cash < ask || !c.available(g)) {
            shortage[g]++;
            return;
          }
          h.cash -= ask;
          h.spent += ask;
          c.external("wholesale", id, ask);
          c.move(g, -1, id);
        }
        if (g === Food) h.food++;
        else h.medicine++;
      };
      if (h.food < 2) buy(Food);
      const ate = h.food > 0;
      if (ate) {
        h.food--;
        h.meals++;
        consumed.Food++;
        c.note(id, "table", Food, 1);
      }
      const needsCare = (cycle / 4 + i) % 5 === 0;
      const clinic = needsCare && (council.served(bloc, "health") || purchase("clinic", 0, Infinity));
      if (needsCare && !clinic && !h.medicine) buy(Medicine);
      const treated = clinic || h.medicine > 0;
      if (needsCare && treated) {
        if (!clinic) {
          h.medicine--;
          consumed.Medicine++;
          c.note(id, "table", Medicine, 1);
        }
        h.visits++;
      }
      const missed = !ate || (needsCare && !treated);
      h.short = missed ? h.short + 1 : 0;
      h.prosperity = clamp(h.prosperity + prosperity + (missed ? -9 : needsCare ? 3 : 1), 0, 100);
      if (missed && cycle >= 24) council.relate(bloc, -1);
      if (!h.skilled && purchase("college", 6, Infinity)) h.skilled = true;
      if (missed) continue;
      const unlocked = catalog[lifestyleTier(h.prosperity)];
      const start =
        seasonAt(cycle, read().campaign.mode) === "winter"
          ? unlocked.indexOf("blanket")
          : (cycle / 4 + i) % unlocked.length;
      for (let j = 0; j < unlocked.length; j++) {
        const item = unlocked[(start + j) % unlocked.length];
        if (!purchase(item, 6, Infinity)) continue;
        const luxury = tierGoods.affluent.some((good) => good === item);
        h.prosperity = Math.min(100, h.prosperity + (luxury ? 8 : 5));
        council.relate(bloc, 1);
        break;
      }
    }
    c.update({ residents, consumed, shortage, payday: 0 });
    restock(c);
    organize();
  };
  return {
    post,
    price,
    relief,
    bargain,
    settlement,
    settleStrike,
    lobby: council.lobby,
    negotiated,
    craftRetail,
    tick,
    fulfillSale,
  };
}
