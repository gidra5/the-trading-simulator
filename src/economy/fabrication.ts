import { batch } from "solid-js";
import { goods, type Cargo, type DistrictSnapshot } from "./district";
import { Resource, type InventoryState } from "./inventory";
import type { Technology } from "./knowledge";
import { Need, type createNeeds } from "./needs";
export const trades = ["bakery", "laboratory", "railshop"] as const;
type Trade = (typeof trades)[number];
export const items = [
  "flour",
  "bread",
  "preserves",
  "herbs",
  "solvent",
  "soap",
  "remedy",
  "plate",
  "coil",
  "meter",
  "tram",
] as const;
type Item = (typeof items)[number];
type Ingredients = Partial<Record<Item, number>>;
type Recipe = { trade: Trade; goods: Cargo; parts: Ingredients; yield: number; price: number; tech: Technology | null };
export const recipes: Record<Item, Recipe> = {
  flour: { trade: "bakery", goods: { Food: 3 }, parts: {}, yield: 2, price: 5, tech: null },
  bread: { trade: "bakery", goods: { Food: 1 }, parts: { flour: 1 }, yield: 2, price: 6, tech: null },
  preserves: {
    trade: "bakery",
    goods: { Food: 4, Commodities: 1 },
    parts: { flour: 1 },
    yield: 3,
    price: 13,
    tech: "coldStorage",
  },
  herbs: { trade: "laboratory", goods: { Food: 3 }, parts: {}, yield: 3, price: 4, tech: null },
  solvent: {
    trade: "laboratory",
    goods: { Medicine: 1, Commodities: 1 },
    parts: { herbs: 1 },
    yield: 2,
    price: 14,
    tech: "chemistry",
  },
  soap: {
    trade: "laboratory",
    goods: { Food: 2 },
    parts: { herbs: 1, solvent: 1 },
    yield: 3,
    price: 13,
    tech: "chemistry",
  },
  remedy: {
    trade: "laboratory",
    goods: { Medicine: 3 },
    parts: { herbs: 2, solvent: 2 },
    yield: 2,
    price: 59,
    tech: "sanitation",
  },
  plate: { trade: "railshop", goods: { Tools: 1, Commodities: 3 }, parts: {}, yield: 3, price: 13, tech: null },
  coil: { trade: "railshop", goods: { Tools: 2 }, parts: { plate: 2 }, yield: 2, price: 42, tech: "electrics" },
  meter: {
    trade: "railshop",
    goods: { Tools: 2 },
    parts: { coil: 1, plate: 2 },
    yield: 1,
    price: 154,
    tech: "electrics",
  },
  tram: {
    trade: "railshop",
    goods: { Engines: 4, Tools: 5 },
    parts: { meter: 2, coil: 2, plate: 3 },
    yield: 1,
    price: 1290,
    tech: "assembly",
  },
};
const provisions = ["bread", "preserves", "soap", "remedy"] as const;
type Provision = (typeof provisions)[number];
const recovery: Record<Provision, [Need, number][]> = {
  bread: [
    [Need.Food, 42],
    [Need.Stress, 6],
  ],
  preserves: [
    [Need.Food, 32],
    [Need.Health, 12],
  ],
  soap: [
    [Need.Stress, 30],
    [Need.Health, 6],
  ],
  remedy: [
    [Need.Health, 65],
    [Need.Stress, 12],
  ],
};
type Lot = { units: number; grade: number; made: number };
export const newFabrication = () => ({
  lots: {} as Partial<Record<Item, Lot>>,
  line: null as Item | null,
  specialty: null as Trade | null,
  sold: 0,
  revenue: 0,
  tools: 0,
});
type Fabrication = ReturnType<typeof newFabrication>;
export const validFabrication = (b: Fabrication) => {
  const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
  return (
    count(b.sold) &&
    count(b.tools) &&
    b.tools <= 3 &&
    count(b.revenue) &&
    (b.specialty === null || trades.includes(b.specialty)) &&
    (b.line === null || items.includes(b.line)) &&
    Object.entries(b.lots).every(
      ([k, l]) => items.some((i) => i === k) && count(l.units) && count(l.made) && l.grade >= 60 && l.grade <= 150,
    )
  );
};
export function createFabrication(
  read: () => DistrictSnapshot,
  write: (b: Fabrication) => void,
  inventory: InventoryState,
  log: (kind: "sale", amount: number) => void,
  unlocked: () => boolean,
  capacity: () => number,
  canAutomate: () => boolean,
) {
  const bench = () => read().fabrication;
  const lot = (i: Item) => bench().lots[i] ?? { units: 0, grade: 100, made: 0 };
  const change = (patch: Partial<Fabrication>) => write({ ...bench(), ...patch });
  const learned = (tech: Technology) => read().academy.tech.includes(tech);
  const requiredTech = (i: Item): Technology | null => {
    const r = recipes[i];
    for (const p of items)
      if (r.parts[p]) {
        const missing = requiredTech(p);
        if (missing) return missing;
      }
    return r.tech && !learned(r.tech) ? r.tech : null;
  };
  const known = (i: Item) => !requiredTech(i);
  const possible = (i: Item) => {
    const r = recipes[i];
    return (
      unlocked() &&
      known(i) &&
      lot(i).units + r.yield <= capacity() &&
      goods.every((g) => inventory.resources()[g] >= (r.goods[g] ?? 0)) &&
      items.every((p) => lot(p).units >= (r.parts[p] ?? 0))
    );
  };
  const batches = (trade: Trade) => items.reduce((sum, i) => sum + (recipes[i].trade === trade ? lot(i).made : 0), 0);
  const grade = (i: Item, automated: boolean) => {
    const r = recipes[i];
    if (automated) return 100;
    const ingredients = items.filter((p) => r.parts[p]);
    const input = ingredients.length ? ingredients.reduce((sum, p) => sum + lot(p).grade, 0) / ingredients.length : 100;
    return Math.min(
      150,
      Math.round(
        85 +
          (input - 100) / 2 +
          5 * bench().tools +
          Math.min(25, batches(r.trade)) +
          Number(bench().specialty === r.trade) * 15,
      ),
    );
  };
  const make = (i: Item, automated: boolean) =>
    batch(() => {
      if (!possible(i)) return;
      const r = recipes[i],
        old = lot(i),
        lots = { ...bench().lots };
      const quality = grade(i, automated);
      for (const g of goods) if (r.goods[g]) inventory.removeResource(g, r.goods[g]!);
      for (const p of items) if (r.parts[p]) lots[p] = { ...lot(p), units: lot(p).units - r.parts[p]! };
      const units = old.units + r.yield;
      lots[i] = { units, grade: Math.round((old.grade * old.units + quality * r.yield) / units), made: old.made + 1 };
      change({ lots });
    });
  const demand = () => items[Math.floor(read().cycle / 12) % items.length];
  const price = (i: Item) => Math.round(((recipes[i].price * lot(i).grade) / 100) * (demand() === i ? 1.35 : 1));
  const take = (i: Item, units: number) =>
    change({ lots: { ...bench().lots, [i]: { ...lot(i), units: lot(i).units - units } } });
  const supplies = () => provisions.filter((i) => lot(i).units > 0);
  const benefits = (i: Provision) =>
    recovery[i].map(([need, base]) => ({ need, amount: Math.round((base * lot(i).grade) / 100) }));
  const use = (i: Provision, person: ReturnType<typeof createNeeds>) =>
    batch(() => {
      if (!lot(i).units || person.dead()) return;
      const effects = benefits(i).filter(({ need }) => person.underflowedNeeds().includes(need));
      if (!effects.length) return;
      take(i, 1);
      const before = person.needs();
      for (const { need, amount } of effects) person.fulfillNeed(need, amount);
      return effects.map(({ need }) => ({ need, amount: Math.floor(person.needs()[need]) - Math.floor(before[need]) }));
    });
  const sell = (i: Item) =>
    batch(() => {
      const qty = lot(i).units;
      if (!qty) return;
      const amount = qty * price(i);
      take(i, qty);
      change({ sold: bench().sold + qty, revenue: bench().revenue + amount });
      log("sale", amount);
    });
  const tune = () =>
    batch(() => {
      const tools = bench().tools;
      if (!unlocked() || tools >= 3 || inventory.resources().Tools < 2 * (tools + 1)) return;
      inventory.removeResource(Resource.Tools, 2 * (tools + 1));
      change({ tools: tools + 1 });
    });
  const specialize = (trade: Trade) => {
    if (!bench().specialty && batches(trade) >= 8) change({ specialty: trade });
  };
  const assign = (i: Item) => {
    if (bench().line === i) change({ line: null });
    else if (known(i) && canAutomate() && unlocked()) change({ line: i });
  };
  // A single packing bench works back from the ordered product. Each cycle
  // does one real batch, including any intermediate operation that is short.
  const next = (i: Item): Item => {
    const part = items.find((p) => lot(p).units < (recipes[i].parts[p] ?? 0));
    return part ? next(part) : i;
  };
  const tick = () => {
    const i = bench().line;
    if (!i || !canAutomate() || lot(i).units + recipes[i].yield > capacity()) return;
    const job = next(i);
    if (!possible(job)) return;
    make(job, true);
  };
  return {
    bench,
    lot,
    requiredTech,
    possible,
    known,
    batches,
    grade,
    craft: (i: Item) => make(i, false),
    demand,
    price,
    supplies,
    benefits,
    use,
    sell,
    tune,
    specialize,
    assign,
    next,
    tick,
    canAutomate,
    unlocked,
  };
}
