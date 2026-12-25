import { createRoot } from "solid-js";
import { afterEach, expect, test } from "vitest";
import { validCirculation } from "../src/economy/circulation";
import { cycleMs, type DistrictSnapshot } from "../src/economy/district";
import { Resource } from "../src/economy/inventory";
import { validNetwork } from "../src/economy/logistics";
import { landStock } from "../src/economy/sources";
import { growingSeason } from "../src/economy/terrain";
import { forecast } from "../src/economy/weather";
import { worldId } from "../src/economy/world";
import { energizedCells, zoning } from "../src/economy/zoning";
import { applyCommand, recordCommands, type Command } from "../src/partners/commands";
import { ProgressionMetric, ProgressionNode } from "../src/progression/data";
import { createGame } from "../src/routes/game/createGame";
import { saveFormat, validSave, type SaveFile } from "../src/routes/game/saveFormat";

const { Food, Medicine, Commodities, Tools } = Resource;
const seed = 17;
const roots: VoidFunction[] = [];
afterEach(() => roots.splice(0).forEach((dispose) => dispose()));
function start() {
  const game = createRoot((dispose) => {
    roots.push(dispose);
    return createGame();
  });
  const {
    district: d,
    actor: { inventory: inv },
  } = game;
  game.settings.setSeed(seed);
  d.found("builder", "Kay");
  const change = (update: (s: DistrictSnapshot) => void) => {
    const s = structuredClone(d.state());
    update(s);
    d.restore(s);
  };
  const time = (cycle: number) => change((s) => (s.cycle = cycle));
  const step = (count = 1) => d.advance((d.state().cycle + count) * cycleMs);
  const c = inv.circulation;
  const check = () => expect(validCirculation(c.state(), d.state(), inv.resources().Money, 0)).toBe(true);
  return { game, d, inv, c, check, change, time, step, ops: d.logistics, stock: inv.resources };
}
const front = (sky: "heat" | "snow") =>
  Array.from({ length: 16 }, (_, i) => 12 * i).find((n) => forecast(seed, n, "classic").sky === sky)!;

test("cold chains preserve food and medicine and protect gardens in heat", () => {
  const { d, inv, time, change } = start();
  const base = d.capacity();
  inv.addResource(Food, 112);
  inv.addResource(Medicine, 112);
  d.build(274, "farm");
  d.build(276, "clinic");
  expect(d.spoilage(Food)?.units).toBe(4);
  time(front("heat"));
  expect(d.spoilage(Food)?.units).toBe(6);
  expect(d.spoilage(Medicine)?.units).toBe(2);
  d.build(275, "vault");
  expect(d.capacity()).toBe(base + 90);
  expect(d.spoilage(Food)?.units).toBe(2);
  expect(d.spoilage(Medicine)?.units).toBe(1);
  expect(d.production(274)).toMatchObject({ amount: 5, coldChain: true, weather: 1 });
  expect(d.production(276)?.amount).toBe(2);
  d.build(251, "vault");
  expect(d.spoilage(Food)).toBeNull();
  expect(d.spoilage(Medicine)).toBeNull();
  d.manage(275, "pause");
  expect(d.production(274)?.amount).toBe(3);
  change((s) => s.academy.tech.push("coldStorage"));
  expect(d.capacity()).toBe(base + 140);
  expect(d.spoilage(Food)).toBeNull();
  expect(d.production(274)?.amount).toBe(4);
});

test("yard speeds both ends, collects real rail freight and caps the reward at three hubs", () => {
  const { d, ops, step, time, inv } = start();
  const remote = worldId(15 - 480, 11);
  d.build(272, "mill");
  d.build(remote, "forge");
  expect(ops.transit(272, 279).cycles).toBe(2);
  d.build(273, "yard");
  expect(ops.transit(272, 279).cycles).toBe(1);
  expect(ops.transit(279, 272).cycles).toBe(1);
  expect(ops.transit(272, 273).cycles).toBe(1);
  expect(d.freightRate()).toBeCloseTo(1.12);
  expect(ops.connect(272, remote)).toBe(true);
  step();
  const shipment = () => d.state().network.trips.find((t) => t.good === Commodities)!;
  expect(shipment().path).toEqual([272, 273]);
  d.manage(272, "pause");
  step();
  expect(shipment()).toMatchObject({ kind: "rail", path: [273, worldId(16 - 480, 11)] });
  expect(validNetwork(d.state())).toBe(true);
  d.manage(273, "remove");
  expect(validNetwork(d.state())).toBe(true);
  step(10);
  expect(ops.shop(remote).input.Commodities).toBe(2);
  for (const i of [273, 274, 275, 276]) d.build(i, "yard");
  expect(d.freightRate()).toBeCloseTo(1.36);
  time(96);
  expect(d.freightRate()).toBeCloseTo(1.36 * 1.1);
  for (const i of [273, 274, 275, 276]) d.manage(i, "pause");
  expect(d.freightRate()).toBeCloseTo(1.1);
  const contract = { town: "orchard", cargo: { Food: 1 }, reward: 100, due: 120 } as const;
  d.restore({ ...d.state(), contracts: [contract] });
  d.manage(273, "pause");
  inv.addResource(Food, 1);
  d.dispatch(contract);
  expect(d.state().ledger[0]).toMatchObject({ kind: "order", amount: 123 });
});

test("two-block relays extend coverage through a chain and lose power when disconnected", () => {
  const { d, change } = start();
  d.build(272, "turbine");
  d.build(274, "substation");
  d.build(276, "substation");
  d.build(278, "farm");
  d.build(277, "works");
  d.build(300, "forge");
  expect(energizedCells(d.state().plots).has(278)).toBe(true);
  expect(d.production(278)).toMatchObject({ amount: 4, power: true });
  expect(d.production(277)).toMatchObject({ amount: 3, gridBonus: 1 });
  expect(d.production(300)).toMatchObject({ amount: 3, gridBonus: 1 });
  change((s) => s.academy.tech.push("powerGrid"));
  expect(d.production(277)?.amount).toBe(4);
  expect(d.production(300)?.amount).toBe(3);
  d.manage(274, "pause");
  expect(d.production(277)).toMatchObject({ amount: 1, power: false });
  expect(d.zone(278).grid).toBe(false);
  d.manage(274, "pause");
  d.manage(272, "pause");
  expect(energizedCells(d.state().plots).size).toBe(0);
});

test("union hall adds influence, tenants and a balanced $5 settlement", () => {
  const { d, step, c, stock, check } = start();
  d.build(274, "homes");
  d.build(275, "hall");
  d.build(276, "farm");
  expect(d.housing("riverside")).toBe(28);
  step(12);
  expect(c.state().influence).toBe(1);
  c.update({ strike: 276, influence: 12 });
  const wallet = stock().Money,
    families = c.state().residents.map((r) => r.cash);
  d.residents.settleStrike();
  expect(c.strike()).toBeNull();
  expect(stock().Money).toBe(wallet - 5);
  expect(c.state().residents.map((r, i) => r.cash - families[i])).toEqual([2, 2, 1, 0, 0, 0]);
  check();
  step(12);
  expect(c.state().influence).toBe(12);
  d.manage(275, "pause");
  expect(d.residents.settlement()).toBe(8);
  expect(d.housing("riverside")).toBe(16);
});

test.each(["mill", "forge", "works"] as const)("vacant lots near a %s show housing risk without a conflict", (kind) => {
  const { d } = start();
  d.build(276, kind);
  expect(d.zone(275)).toMatchObject({ status: "neutral", livability: -2 });
  d.build(272, "turbine");
  d.build(274, "substation");
  expect(d.zone(275)).toMatchObject({ status: "grid", livability: -2 });
  d.build(275, "homes");
  expect(d.zone(275).status).toBe("conflict");
  expect(d.zone(276).status).toBe("conflict");
  d.build(251, "park");
  expect(d.zone(275)).toMatchObject({ status: "grid", livability: 1, buffered: true });
  expect(d.zone(276).status).toBe("grid");
});

test("park buffering and natural amenities change livability, tenancy and rent", () => {
  const { d, inv, step } = start();
  d.build(274, "homes");
  d.build(275, "mill");
  expect(d.zone(274)).toMatchObject({ status: "conflict", livability: -2 });
  expect(d.zone(275).status).toBe("conflict");
  expect(d.housing("riverside")).toBe(4);
  inv.addResource(Food, 80);
  step(8);
  const rent = () => d.state().ledger.find((e) => e.kind === "rent")!.amount;
  expect(rent()).toBe(4);
  const before = d.zone(274).value;
  d.build(273, "park");
  expect(d.zone(274)).toMatchObject({ status: "ideal", livability: 1, buffered: true });
  expect(d.zone(274).value).toBeGreaterThan(before);
  expect(d.housing("riverside")).toBe(22);
  step(24);
  expect(rent()).toBe(27);
  d.build(250, "college");
  expect(
    zoning(d.state().plots, new Set(), (i) => (i === 298 ? "water" : "grass"), 274, d.state().metro.ordinances)
      .livability,
  ).toBe(3);
});

test.each(["farm", "mill", "forge"] as const)(
  "%s applies spring growth at renewal time, keeping ore constant",
  (kind) => {
    const { renewal, interval } = growingSeason(seed, 274, "grass", kind);
    for (const cycle of [0, 60, 186]) {
      const sources = { 274: { [kind]: { cycle, stock: 0, tended: 0 } } };
      const field = landStock(sources, seed, 274, "grass", kind, cycle, "classic");
      const spring = forecast(seed, cycle + field.next, "classic").season === "spring";
      const expected = kind !== "forge" && spring ? Math.round(renewal * 1.25) : renewal;
      expect(field.renewal).toBe(expected);
      expect(landStock(sources, seed, 274, "grass", kind, cycle + interval, "classic").stock).toBe(expected);
    }
  },
);

test("snow delays unpaved carts, winter raises timber quotes and households choose blankets first", () => {
  const { d, time, ops, change, c } = start();
  const quote = () => d.quoteTrade(Commodities, 1, "sale").price;
  time(12);
  expect(d.event().good).not.toBe(Commodities);
  const normal = quote();
  const snow = front("snow");
  expect(ops.transit(274, 277).cycles).toBe(1);
  time(snow);
  expect(ops.transit(274, 277).cycles).toBe(2);
  d.pave(275);
  d.pave(276);
  expect(ops.transit(274, 277).cycles).toBe(1);
  time(180);
  expect(d.event().good).not.toBe(Commodities);
  expect(quote()).toBeCloseTo(normal * 1.12, 2);
  change((s) => {
    for (const item of ["blanket", "bread"] as const) s.fabrication.lots[item] = { units: 10, grade: 10, made: 10 };
  });
  d.residents.craftRetail(true);
  d.residents.tick([]);
  expect(c.state().stand.crafted).toBeGreaterThan(0);
  expect(d.state().fabrication.lots.bread!.units).toBe(10);
  expect(d.state().fabrication.lots.blanket!.units).toBe(10 - c.state().stand.crafted);
});

test("only completed upgraded batches wear, stop at 100 and accept either payment", () => {
  const { d, ops, step, inv, stock, check, change } = start();
  d.build(274, "mill");
  const wear = () => d.state().plots[274].wear;
  step();
  expect(wear()).toBe(0);
  d.manage(274, "upgrade");
  step();
  expect(wear()).toBe(2);
  d.manage(274, "upgrade");
  step();
  expect(wear()).toBe(6);
  const setWear = (n: number) => change((s) => (s.plots[274].wear = n));
  setWear(66);
  step();
  expect(wear()).toBe(70);
  expect(d.production(274)?.amount).toBe(5);
  setWear(98);
  step();
  expect(d.production(274)).toMatchObject({ status: "waiting", reason: "maintenance" });
  const batches = ops.shop(274).batches;
  step(2);
  expect(ops.shop(274).batches).toBe(batches);
  inv.addResource(Tools, 1);
  const cash = stock().Money;
  d.maintain(274);
  expect(stock()).toMatchObject({ Tools: 0, Money: cash });
  expect(wear()).toBe(0);
  step();
  expect(wear()).toBe(4);
  d.maintain(274);
  d.maintain(274);
  expect(wear()).toBe(0);
  expect(stock().Money).toBe(cash - 8);
  expect(d.state().ledger[0]).toMatchObject({ kind: "build", amount: -8 });
  check();
});

test("one engineer tool covers every workshop at cycle ten and robotics services for free", () => {
  const { d, change, step, stock, inv, check } = start();
  d.register("Union");
  d.hire("engineer");
  inv.addResource(Tools, 2);
  for (const i of [274, 275]) {
    d.build(i, "farm");
    d.manage(i, "upgrade");
    d.manage(i, "pause");
  }
  change((s) => {
    s.cycle = 8;
    for (const p of Object.values(s.plots)) p.wear = 100;
  });
  step();
  expect(stock().Tools).toBe(2);
  expect(d.state().plots[274].wear).toBe(95);
  step();
  expect(stock().Tools).toBe(1);
  expect(d.state().plots[275].wear).toBe(90);
  d.hire("engineer");
  change((s) => s.academy.tech.push("robotics"));
  step(10);
  expect(d.state().plots[274].wear).toBe(40);
  expect(stock().Tools).toBe(1);
  check();
});

test("save validation requires integral wear and multiplayer replays the same maintenance", () => {
  const { game, d, change } = start();
  const { progression } = game.actor;
  progression.addMetric(ProgressionMetric.Handwork, 10);
  progression.advanceFrontier(ProgressionNode.Entrepreneur);
  d.build(274, "mill");
  d.manage(274, "upgrade");
  change((s) => (s.plots[274].wear = 100));
  const snapshot = game.snapshot();
  const save: SaveFile = { ...structuredClone(snapshot), format: saveFormat };
  expect(validSave(save, snapshot)).toBe(true);
  for (const wear of [-1, 0.5, 101, NaN, undefined]) {
    Object.assign(save.district.plots[274], { wear });
    expect(validSave(save, snapshot)).toBe(false);
  }
  const server = start().game;
  server.restore(structuredClone(snapshot));
  const sent: Command[] = [];
  const undo = recordCommands(game, (cmd) => sent.push(JSON.parse(JSON.stringify(cmd))));
  d.maintain(274);
  for (const [j, kind] of (["yard", "vault", "hall", "substation"] as const).entries()) d.build(275 + j, kind);
  undo();
  expect(sent).toHaveLength(5);
  for (const cmd of sent) expect(applyCommand(server, cmd)).toBe(true);
  expect(server.district.state().plots).toEqual(d.state().plots);
  expect(server.actor.inventory.resources()).toEqual(game.actor.inventory.resources());
  expect(applyCommand(server, sent[0])).toBe(false);
});
