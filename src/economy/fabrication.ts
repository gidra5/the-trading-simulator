import type { createInstitute } from "./institute";
import { batch } from "solid-js";
import { newBrand, opening, terms, validBrand, visit, type Channel, type Signature } from "./editions";
import { baseValue, goods, type Cargo, type DistrictSnapshot } from "./district";
import { Resource, type InventoryState } from "./inventory";
import type { Technology } from "./knowledge";
import { Need, type createNeeds } from "./needs";
export const trades = ["bakery", "laboratory", "mill", "foundry", "printingHouse", "railshop"] as const;
type Trade = (typeof trades)[number];
export const items = [
  "flour",
  "bread",
  "preserves",
  "cream",
  "cake",
  "packedLunch",
  "herbs",
  "solvent",
  "soap",
  "remedy",
  "dressing",
  "fieldKit",
  "cotton",
  "yarn",
  "canvas",
  "blanket",
  "overalls",
  "belt",
  "ore",
  "sand",
  "charcoal",
  "ingot",
  "glass",
  "gear",
  "lens",
  "bearing",
  "pulp",
  "paper",
  "ink",
  "weekly",
  "atlas",
  "camera",
  "photobook",
  "plate",
  "coil",
  "meter",
  "tram",
  "dynamo",
  "lathe",
  "radio",
  "robot",
] as const;
export type Item = (typeof items)[number];
export type Ingredients = Partial<Record<Item, number>>;
type Recipe = { trade: Trade; goods: Cargo; parts: Ingredients; yield: number; price: number; tech: Technology | null };
export const recipes: Record<Item, Recipe> = {
  flour: { trade: "bakery", goods: { Food: 3 }, parts: {}, yield: 2, price: 6, tech: null },
  bread: { trade: "bakery", goods: { Food: 1 }, parts: { flour: 1 }, yield: 2, price: 6, tech: null },
  preserves: {
    trade: "bakery",
    goods: { Food: 4, Commodities: 1 },
    parts: { flour: 1 },
    yield: 3,
    price: 13,
    tech: "coldStorage",
  },
  cream: { trade: "bakery", goods: { Food: 4 }, parts: {}, yield: 3, price: 6, tech: "coldStorage" },
  cake: {
    trade: "bakery",
    goods: {},
    parts: { flour: 2, cream: 1, preserves: 1 },
    yield: 2,
    price: 27,
    tech: "agronomy",
  },
  packedLunch: {
    trade: "bakery",
    goods: {},
    parts: { bread: 2, preserves: 1, paper: 1 },
    yield: 2,
    price: 24,
    tech: "dietary",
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
  dressing: {
    trade: "laboratory",
    goods: { Medicine: 1 },
    parts: { yarn: 1, herbs: 2 },
    yield: 3,
    price: 16,
    tech: "sanitation",
  },
  fieldKit: {
    trade: "laboratory",
    goods: { Medicine: 2 },
    parts: { remedy: 1, dressing: 2, canvas: 1, glass: 1 },
    yield: 1,
    price: 224,
    tech: "antibiotics",
  },
  cotton: { trade: "mill", goods: { Food: 3, Commodities: 1 }, parts: {}, yield: 4, price: 5, tech: null },
  yarn: { trade: "mill", goods: {}, parts: { cotton: 2 }, yield: 3, price: 4, tech: "textiles" },
  canvas: { trade: "mill", goods: {}, parts: { yarn: 3 }, yield: 2, price: 8, tech: "textiles" },
  blanket: { trade: "mill", goods: {}, parts: { yarn: 3, canvas: 1 }, yield: 1, price: 29, tech: "textiles" },
  overalls: {
    trade: "mill",
    goods: {},
    parts: { canvas: 2, yarn: 1, plate: 1 },
    yield: 1,
    price: 52,
    tech: "textiles",
  },
  belt: { trade: "mill", goods: {}, parts: { canvas: 2, ingot: 1 }, yield: 2, price: 26, tech: "machining" },
  ore: { trade: "foundry", goods: { Iron: 3 }, parts: {}, yield: 4, price: 8, tech: null },
  sand: { trade: "foundry", goods: { Stone: 4, Food: 1 }, parts: {}, yield: 3, price: 5, tech: null },
  charcoal: { trade: "foundry", goods: { Commodities: 3 }, parts: {}, yield: 3, price: 7, tech: null },
  ingot: { trade: "foundry", goods: {}, parts: { ore: 3, charcoal: 1 }, yield: 2, price: 23, tech: "metallurgy" },
  glass: { trade: "foundry", goods: {}, parts: { sand: 2, charcoal: 1 }, yield: 2, price: 13, tech: "glassworks" },
  gear: { trade: "foundry", goods: {}, parts: { ingot: 1, plate: 1 }, yield: 2, price: 29, tech: "precision" },
  lens: { trade: "foundry", goods: {}, parts: { glass: 2, solvent: 1 }, yield: 2, price: 35, tech: "precision" },
  bearing: {
    trade: "foundry",
    goods: {},
    parts: { gear: 2, solvent: 1, ingot: 1 },
    yield: 2,
    price: 69,
    tech: "precision",
  },
  pulp: { trade: "printingHouse", goods: { Commodities: 2, Food: 1 }, parts: {}, yield: 3, price: 6, tech: null },
  paper: { trade: "printingHouse", goods: {}, parts: { pulp: 2 }, yield: 3, price: 6, tech: "printing" },
  ink: { trade: "printingHouse", goods: {}, parts: { herbs: 1, charcoal: 1 }, yield: 3, price: 6, tech: "printing" },
  weekly: { trade: "printingHouse", goods: {}, parts: { paper: 2, ink: 1 }, yield: 2, price: 10, tech: "printing" },
  atlas: {
    trade: "printingHouse",
    goods: {},
    parts: { paper: 3, ink: 2, canvas: 1 },
    yield: 1,
    price: 48,
    tech: "printing",
  },
  camera: {
    trade: "printingHouse",
    goods: {},
    parts: { lens: 2, gear: 1, plate: 2 },
    yield: 1,
    price: 194,
    tech: "precision",
  },
  photobook: {
    trade: "printingHouse",
    goods: {},
    parts: { paper: 3, ink: 2, camera: 1, canvas: 1 },
    yield: 4,
    price: 62,
    tech: "syndication",
  },
  plate: { trade: "railshop", goods: { Iron: 4, Commodities: 1 }, parts: {}, yield: 3, price: 16, tech: null },
  coil: { trade: "railshop", goods: { Copper: 4 }, parts: { plate: 2 }, yield: 2, price: 46, tech: "electrics" },
  meter: {
    trade: "railshop",
    goods: { Tools: 2 },
    parts: { coil: 1, plate: 2 },
    yield: 1,
    price: 170,
    tech: "electrics",
  },
  tram: {
    trade: "railshop",
    goods: { Engines: 4, Tools: 5 },
    parts: { meter: 2, coil: 2, plate: 3 },
    yield: 1,
    price: 1580,
    tech: "assembly",
  },
  dynamo: {
    trade: "railshop",
    goods: { Engines: 1 },
    parts: { coil: 2, gear: 2, bearing: 1 },
    yield: 1,
    price: 425,
    tech: "powerGrid",
  },
  lathe: {
    trade: "railshop",
    goods: { Engines: 1 },
    parts: { bearing: 2, plate: 3, belt: 1 },
    yield: 1,
    price: 470,
    tech: "precision",
  },
  radio: {
    trade: "railshop",
    goods: {},
    parts: { coil: 1, glass: 1, meter: 1, canvas: 1 },
    yield: 1,
    price: 335,
    tech: "powerGrid",
  },
  robot: {
    trade: "railshop",
    goods: { Engines: 2 },
    parts: { dynamo: 1, bearing: 3, lens: 2, meter: 2 },
    yield: 1,
    price: 1830,
    tech: "robotics",
  },
};
// Consume existing ingredients before filling their own stock targets. A plan for
// bread and flour can then finish even when the last flour batch fills the shelf.
const depth = (item: Item): number => 1 + Math.max(0, ...(Object.keys(recipes[item].parts) as Item[]).map(depth));
const targetOrder = [...items].sort((a, b) => depth(b) - depth(a));

// Allocate each intermediate batch across its yield, including parts left for later batches.
export function rawBatchCost(item: Item): number {
  const { goods, parts } = recipes[item];
  let cost = baseValue(goods);
  for (const part of items) {
    const units = parts[part];
    if (units) cost += (units * rawBatchCost(part)) / recipes[part].yield;
  }
  return cost;
}

const provisions = [
  "bread",
  "preserves",
  "soap",
  "remedy",
  "cake",
  "packedLunch",
  "blanket",
  "dressing",
  "fieldKit",
  "weekly",
  "photobook",
] as const;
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
  cake: [
    [Need.Food, 30],
    [Need.Stress, 42],
  ],
  packedLunch: [
    [Need.Food, 70],
    [Need.Sleep, 25],
  ],
  blanket: [
    [Need.Sleep, 60],
    [Need.Stress, 18],
  ],
  dressing: [[Need.Health, 30]],
  fieldKit: [
    [Need.Health, 95],
    [Need.Sleep, 24],
    [Need.Stress, 30],
  ],
  weekly: [[Need.Stress, 36]],
  photobook: [
    [Need.Stress, 85],
    [Need.Sleep, 25],
  ],
};
const machines = ["overalls", "atlas", "tram", "dynamo", "lathe", "robot"] as const;
type Machine = (typeof machines)[number];
const commissions = [
  { customer: "kitchen", asks: { bread: 6, herbs: 2 }, pay: 84 },
  { customer: "shelter", asks: { blanket: 2, preserves: 3 }, pay: 260 },
  { customer: "school", asks: { weekly: 4, atlas: 2 }, pay: 385 },
  { customer: "infirmary", asks: { dressing: 3, soap: 2, fieldKit: 2 }, pay: 925 },
  { customer: "station", asks: { tram: 1, overalls: 2, meter: 1 }, pay: 2875 },
  { customer: "exposition", asks: { robot: 1, radio: 2, photobook: 4 }, pay: 5250 },
] as const;
type Lot = { units: number; grade: number; made: number };
export const newFabrication = () => ({
  brand: newBrand(),
  installed: [] as Machine[],
  missions: { completed: 0 },
  lots: {} as Partial<Record<Item, Lot>>,
  line: null as Item | null,
  progress: 0,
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
    b.progress >= 0 &&
    b.progress < 1 &&
    validBrand(b.brand) &&
    count(b.missions.completed) &&
    new Set(b.installed).size === b.installed.length &&
    b.installed.every((i) => machines.includes(i)) &&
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
  log: (kind: "sale" | "advert", amount: number) => boolean,
  unlocked: () => boolean,
  capacity: () => number,
  canAutomate: () => boolean,
  institute: ReturnType<typeof createInstitute>,
) {
  const bench = () => read().fabrication;
  const lot = (i: Item) => bench().lots[i] ?? { units: 0, grade: 100, made: 0 };
  const change = (patch: Partial<Fabrication>) => write({ ...bench(), ...patch });
  const fields: Record<Trade, Technology> = {
    bakery: "dietary",
    laboratory: "chemistry",
    mill: "textiles",
    foundry: "metallurgy",
    printingHouse: "printing",
    railshop: "machining",
  };
  const effects = (i: Item) =>
    institute.expertise().effects({ tree: "engineering", id: recipes[i].tech ?? fields[recipes[i].trade] });
  const requiredTech = (i: Item): Technology | null => {
    const r = recipes[i];
    for (const p of items)
      if (r.parts[p]) {
        const missing = requiredTech(p);
        if (missing) return missing;
      }
    return r.tech && !institute.applies(r.tech) ? r.tech : null;
  };
  const known = (i: Item) => !requiredTech(i);
  const installed = (i: Machine) => bench().installed.includes(i);
  const stockLimit = () => capacity() + (installed("tram") ? 60 : 0);
  const full = (i: Item) => lot(i).units + recipes[i].yield > stockLimit();
  const possible = (i: Item) => {
    const r = recipes[i];
    return (
      unlocked() &&
      known(i) &&
      !full(i) &&
      goods.every((g) => inventory.resources()[g] >= (r.goods[g] ?? 0)) &&
      items.every((p) => lot(p).units >= (r.parts[p] ?? 0))
    );
  };
  const batches = (trade: Trade) => items.reduce((sum, i) => sum + (recipes[i].trade === trade ? lot(i).made : 0), 0);
  const designs = (trade: Trade) => items.filter((i) => recipes[i].trade === trade && lot(i).made).length;
  const mastery = (trade: Trade) => {
    if (batches(trade) >= 24 && designs(trade) >= 3) return "master";
    return batches(trade) >= 12 ? "skilled" : "apprentice";
  };
  const grade = (i: Item, automated: boolean) => {
    const r = recipes[i];
    const training = read().company.benefits.includes("trainingStipend") ? 8 : 0;
    const finish = (base: number) => Math.min(150, Math.max(60, Math.round(base * (1 + effects(i).quality))));
    if (automated)
      return finish(100 + (mastery(r.trade) === "master" ? 15 : 0) + (installed("lathe") ? 10 : 0) + training);
    const ingredients = items.filter((p) => r.parts[p]);
    const input = ingredients.length ? ingredients.reduce((sum, p) => sum + lot(p).grade, 0) / ingredients.length : 100;
    return finish(
      85 +
        training +
        (installed("overalls") ? 5 : 0) +
        (input - 100) / 2 +
        5 * bench().tools +
        Math.min(25, batches(r.trade)) +
        Number(bench().specialty === r.trade) * 15,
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
      if (!automated) institute.practice(6);
    });
  const demand = () => items[Math.floor(read().cycle / 12) % items.length];
  const brand = () => bench().brand;
  const price = (i: Item) => {
    const premium = { apprentice: 0, skilled: 0.1, master: 0.2 }[mastery(recipes[i].trade)];
    const factor = 1 + premium + brand().loyalty * 0.02 + (installed("atlas") ? 0.1 : 0) + (demand() === i ? 0.35 : 0);
    const quality = lot(i).units ? lot(i).grade : grade(i, false);
    return Math.round((recipes[i].price * quality * factor) / 100);
  };
  const take = (i: Item, units: number) =>
    change({ lots: { ...bench().lots, [i]: { ...lot(i), units: lot(i).units - units } } });
  const returnItem = (i: Item, units: number) => {
    const current = lot(i);
    change({
      lots: {
        ...bench().lots,
        [i]: { ...current, units: current.units + units, grade: current.units ? current.grade : 100 },
      },
    });
  };
  const supplies = () => provisions.filter((i) => lot(i).units > 0);
  const provision = (item: Item) => provisions.find((p) => p === item);
  const machine = (item: Item) => machines.find((p) => p === item);
  const install = (item: Machine) =>
    batch(() => {
      if (!unlocked() || installed(item) || !lot(item).units) return;
      take(item, 1);
      change({ installed: [...bench().installed, item] });
    });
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
  const recordSale = (qty: number, amount: number) => {
    if (!log("sale", amount)) return false;
    change({ sold: bench().sold + qty, revenue: bench().revenue + amount });
    return true;
  };
  const hasBrand = () => unlocked() && (bench().revenue >= 2000 || trades.some((t) => mastery(t) === "master"));
  const preview = (item: Signature, channel: Channel) =>
    opening(item, channel, lot(item).grade, price(item), read().cycle);
  const quote = (issue: ReturnType<typeof opening>) => terms(issue, brand(), demand() === issue.item);
  const launch = (item: Signature, channel: Channel) =>
    batch(() => {
      const current = preview(item, channel);
      const { cost, size } = quote(current);
      if (
        !hasBrand() ||
        brand().current ||
        !known(item) ||
        lot(item).units < size ||
        inventory.resources().Money < cost
      )
        return;
      if (cost && !log("advert", -cost)) return;
      take(item, size);
      change({ brand: { ...brand(), serial: brand().serial + 1, current } });
    });
  const markdown = () => {
    const issue = brand().current;
    if (!issue || issue.markedDown || quote(issue).closed) return;
    change({ brand: { ...brand(), current: { ...issue, markedDown: true } } });
  };
  const archive = () => {
    const issue = brand().current;
    if (issue && quote(issue).closed) change({ brand: { ...brand(), current: null } });
  };
  const canSell = (i: Item, qty: number) =>
    Number.isInteger(qty) &&
    qty > 0 &&
    qty <= lot(i).units &&
    known(i) &&
    qty * price(i) <= inventory.circulation.balance("wholesale");
  const sell = (i: Item, qty: number) =>
    batch(() => {
      if (!canSell(i, qty)) return;
      // Quote before removing the last unit. Empty lots use the prospective batch grade.
      const amount = qty * price(i);
      if (!recordSale(qty, amount)) return;
      take(i, qty);
    });
  const commission = () => commissions[bench().missions.completed % commissions.length];
  const request = (): Ingredients => commission().asks;
  const deliver = () =>
    batch(() => {
      if (commission().pay > inventory.circulation.balance("wholesale")) return;
      const quantities = request();
      if (!unlocked() || items.some((i) => lot(i).units < (quantities[i] ?? 0))) return;
      const total = Object.values(quantities).reduce((sum, units) => sum + units, 0);
      if (!recordSale(total, commission().pay)) return;
      for (const i of items) {
        const amount = quantities[i];
        if (amount) take(i, amount);
      }
      change({ missions: { completed: bench().missions.completed + 1 } });
    });
  // Reserve stock once across the whole order. Surplus from a batch can
  // supply a later branch, including a different product on the same order.
  const plan = (targets: Ingredients) => {
    const remaining: Ingredients = {};
    const cost: Cargo = {};
    const steps: Item[] = [];
    const reserve = (i: Item, amount: number) => {
      const r = recipes[i];
      const left = (remaining[i] ?? lot(i).units) - amount;
      const count = Math.max(0, Math.ceil(-left / r.yield));
      remaining[i] = left + count * r.yield;
      for (let n = 0; n < count; n++) {
        for (const p of items) if (r.parts[p]) reserve(p, r.parts[p]!);
        for (const g of goods) if (r.goods[g]) cost[g] = (cost[g] ?? 0) + r.goods[g]!;
        steps.push(i);
      }
    };
    for (const i of targetOrder) if (targets[i]) reserve(i, targets[i]!);
    return { steps, cost };
  };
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
  // Each operation makes a real batch, including any missing part.
  const next = (i: Item): Item => {
    const part = items.find((p) => lot(p).units < (recipes[i].parts[p] ?? 0));
    return part ? next(part) : i;
  };
  const speed = () => {
    const line = bench().line;
    const base = 1 + Number(installed("dynamo")) + Number(installed("robot"));
    return line ? Math.round(base * (1 + effects(line).speed) * 100) / 100 : base;
  };
  const tick = () => {
    const result = visit(brand(), read().cycle, brand().current?.item === demand());
    if (result && (!result.units || recordSale(result.units, result.amount))) change({ brand: result.brand });
    const i = bench().line;
    if (!i || !canAutomate()) return;
    const work = Math.round((bench().progress + speed()) * 100);
    const progress = (work % 100) / 100;
    if (progress !== bench().progress) change({ progress });
    for (let n = 0; n < Math.floor(work / 100) && !full(i); n++) {
      const job = next(i);
      if (!possible(job)) return;
      make(job, true);
    }
  };
  return {
    bench,
    editions: { brand, hasBrand, preview, quote, launch, markdown, archive },
    lot,
    requiredTech,
    possible,
    known,
    batches,
    designs,
    mastery,
    full,
    stockLimit,
    provision,
    machine,
    installed,
    install,
    commission,
    request,
    deliver,
    plan,
    speed,
    grade,
    craft: (i: Item) => make(i, false),
    demand,
    price,
    supplies,
    take,
    returnItem,
    benefits,
    use,
    canSell,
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
