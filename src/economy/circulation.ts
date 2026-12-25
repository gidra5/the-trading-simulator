import type { recipes } from "./fabrication";
import { createSignal } from "solid-js";
import type { DistrictSnapshot, Good, RawGood } from "./district";

const deposits = {
  bank: 1500000,
  exchange: 100000,
  wholesale: 900000,
  industry: 450000,
  employers: 180000,
  households: 275000,
  freight: 360000,
  auction: 220000,
};
export type Sector = keyof typeof deposits;
export const sectors = Object.keys(deposits) as Sector[];
export const families = ["reed", "flores", "chen", "patel", "ellis", "brooks"] as const;
type Family = (typeof families)[number];
export const classes = ["labor", "labor", "labor", "mainStreet", "mainStreet", "industry"] as const;
const outside = [
  "treasury",
  "broker",
  "neighbors",
  "wallet",
  "land",
  "factory",
  "table",
  "mint",
  "warehouse",
  "workbench",
  "garden",
  "orders",
  "spoilage",
] as const;
type Outside = (typeof outside)[number];
type Owner = Sector | Family | Outside;
export const tierGoods = {
  essentials: ["bread", "soap", "blanket"],
  comfortable: ["preserves", "cake", "weekly", "packedLunch", "fieldKit"],
  affluent: ["radio", "camera", "photobook", "atlas"],
} as const satisfies Record<string, readonly (keyof typeof recipes)[]>;
export const comfortGoods = Object.values(tierGoods).flat();
type Transfer = {
  cycle: number;
  from: Owner;
  to: Owner;
  item: Good | "Money" | (typeof comfortGoods)[number];
  amount: number;
};
const provisions: Record<Good, number> = {
  Food: 210,
  Commodities: 180,
  Medicine: 110,
  Tools: 95,
  Engines: 60,
  Stone: 160,
  Iron: 120,
  Copper: 90,
};
export const reserves: Record<RawGood, number> = { Food: 600, Commodities: 480, Stone: 400, Iron: 300, Copper: 200 };
export const emptyGoods = (): Record<Good, number> => ({
  Food: 0,
  Commodities: 0,
  Medicine: 0,
  Tools: 0,
  Engines: 0,
  Stone: 0,
  Iron: 0,
  Copper: 0,
});
const household = (i: number) => ({
  cash: [15, 18, 21, 32, 40, 65][i],
  food: 1 + (i % 2),
  medicine: 0,
  meals: 0,
  visits: 0,
  income: 0,
  spent: 0,
  short: 0,
  prosperity: 50,
  skilled: false,
});
const initial = () => ({
  balances: { ...deposits },
  printed: 0,
  cycle: 0,
  stand: {
    Food: 0,
    Medicine: 0,
    reserve: 6,
    sales: 0,
    revenue: 0,
    craftRetail: false,
    crafted: 0,
    visits: 0,
    tuition: 0,
  },
  residents: families.map((_, i) => household(i)),
  stock: { ...provisions },
  supplied: emptyGoods(),
  consumed: emptyGoods(),
  shortage: emptyGoods(),
  plots: { ...reserves },
  delivery: emptyGoods(),
  strike: null as number | null,
  walkouts: 0,
  influence: 0,
  bargaining: 0,
  payday: 0,
  relief: 0,
  history: [] as Transfer[],
});
export type CirculationSnapshot = ReturnType<typeof initial>;
const sum = (cash: Record<Sector, number>) => sectors.reduce((total, id) => total + cash[id], 0);
export const averageProsperity = (s: CirculationSnapshot) =>
  s.residents.reduce((total, h) => total + h.prosperity, 0) / s.residents.length;
const personal = (s: CirculationSnapshot) => s.residents.reduce((n, h) => n + h.cash, 0);
const charter = sum(deposits) + personal(initial()) + 4 * 300 + 24;
const institutions = (d: DistrictSnapshot) =>
  d.council.treasury +
  (d.neighbors.invoice?.held ?? 0) +
  Object.values(d.neighbors.firms).reduce((a, b) => a + b.cash, 0);
export const accounts = (s: CirculationSnapshot, d: DistrictSnapshot, wallet: number, broker: number) => ({
  issued: charter + s.printed,
  held: sum(s.balances) + personal(s) + institutions(d) + wallet + Math.max(0, broker),
});
const finite = (n: number) => Number.isFinite(n) && n >= 0;
const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
const names = new Set<Owner>([...sectors, ...families, ...outside]);
const goods = Object.keys(provisions) as Good[];
export function validCirculation(s: CirculationSnapshot, d: DistrictSnapshot, wallet: number, broker: number) {
  if (
    s.residents.length !== families.length ||
    !s.residents.every(
      (h) =>
        h &&
        [h.cash, h.income, h.spent].every(finite) &&
        [h.food, h.medicine, h.meals, h.visits, h.short, h.prosperity].every(count) &&
        h.prosperity <= 100 &&
        typeof h.skilled === "boolean",
    )
  )
    return false;
  const { held, issued } = accounts(s, d, wallet, broker);
  return (
    [s.stand.Food, s.stand.Medicine, s.stand.reserve, s.stand.sales].every(count) &&
    typeof s.stand.craftRetail === "boolean" &&
    [s.stand.crafted, s.stand.visits, s.stand.tuition].every(count) &&
    s.stand.crafted + s.stand.visits + s.stand.tuition <= s.stand.sales &&
    finite(s.stand.revenue) &&
    s.stand.Food <= 20 &&
    s.stand.Medicine <= 50 &&
    s.stand.reserve <= 100 &&
    finite(wallet) &&
    Math.abs(held - issued) < 0.00001 &&
    [s.printed, s.cycle, s.walkouts, s.influence, s.bargaining, s.relief].every(count) &&
    s.influence <= 12 &&
    finite(s.payday) &&
    (s.strike === null || (count(s.strike) && !!d.network.shops[s.strike] && !d.plots[s.strike]?.paused)) &&
    sectors.every((id) => finite(s.balances[id])) &&
    (Object.keys(reserves) as RawGood[]).every((g) => finite(s.plots[g]) && s.plots[g] <= reserves[g]) &&
    [s.stock, s.supplied, s.consumed, s.shortage, s.delivery].every((v) => goods.every((g) => finite(v[g]))) &&
    s.history.length <= 64 &&
    s.history.every(
      (t) =>
        t &&
        count(t.cycle) &&
        names.has(t.from) &&
        names.has(t.to) &&
        (t.item === "Money" || goods.some((g) => g === t.item) || comfortGoods.some((g) => g === t.item)) &&
        finite(t.amount),
    )
  );
}
export type Circulation = ReturnType<typeof createCirculation>;
export function createCirculation() {
  const [state, set] = createSignal(initial());
  const balance = (id: Sector) => state().balances[id];
  const note = (from: Owner, to: Owner, item: Transfer["item"], amount: number) => {
    if (!amount) return;
    set((s) => {
      const last = s.history[0];
      if (last && last.cycle === s.cycle && last.from === from && last.to === to && last.item === item)
        return { ...s, history: [{ ...last, amount: last.amount + amount }, ...s.history.slice(1)] };
      return { ...s, history: [{ cycle: s.cycle, from, to, item, amount }, ...s.history.slice(0, 63)] };
    });
  };
  // External owners store their own balance (e.g. the city treasury or a firm's escrow).
  // Settle our half first. The caller only books the other half after acceptance.
  const external = (id: Sector, other: Outside | Family, amount: number) => {
    if (!amount) return true;
    if (balance(id) + amount < -1e-9) return false;
    set((s) => ({ ...s, balances: { ...s.balances, [id]: Math.max(0, balance(id) + amount) } }));
    note(amount > 0 ? other : id, amount > 0 ? id : other, "Money", Math.abs(amount));
    return true;
  };
  const transfer = (from: Sector, to: Sector, cash: number) => {
    if (cash <= 0 || balance(from) < cash) return false;
    set((s) => ({ ...s, balances: { ...s.balances, [from]: balance(from) - cash, [to]: balance(to) + cash } }));
    note(from, to, "Money", cash);
    return true;
  };
  const move = (g: Good, units: number, other: Owner) => {
    if (!units || state().stock[g] + units < 0) return false;
    set((s) => ({ ...s, stock: { ...s.stock, [g]: s.stock[g] + units } }));
    note(units > 0 ? other : "wholesale", units > 0 ? "wholesale" : other, g, Math.abs(units));
    return true;
  };
  const issue = (amount: number) => {
    set((s) => ({ ...s, printed: s.printed + amount }));
    note("mint", "treasury", "Money", amount);
  };
  const factor = (g: Good) => {
    const s = state(),
      depth = s.stock[g] / provisions[g];
    const scarcity = Math.max(
      -0.15,
      Math.min(0.55, (depth < 0.7 ? 0.7 - depth : depth > 1.3 ? 1.3 - depth : 0) * 0.55),
    );
    return (1 + scarcity + Math.min(0.25, s.shortage[g] * 0.04)) * (1 + Math.min(0.3, s.printed / 4000));
  };
  return {
    state,
    restore: (snapshot: CirculationSnapshot) => set(snapshot),
    balance,
    external,
    transfer,
    note,
    move,
    issue,
    printed: () => state().printed,
    strike: () => state().strike,
    factor,
    available: (g: Good) => Math.floor(state().stock[g]),
    update: (change: Partial<CirculationSnapshot>) => set((s) => ({ ...s, ...change })),
    wage: (cash: number) => set((s) => ({ ...s, payday: s.payday + cash })),
    target: (g: Good) => provisions[g],
    harvest: (g: RawGood, units: number, to: Owner) => {
      const s = state();
      if (units <= 0 || s.plots[g] < units) return false;
      set({
        ...s,
        plots: { ...s.plots, [g]: s.plots[g] - units },
        supplied: { ...s.supplied, [g]: s.supplied[g] + units },
      });
      note("land", to, g, units);
      return true;
    },
  };
}
