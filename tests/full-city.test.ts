import { accounts } from "../src/economy/circulation";
import { createRoot } from "solid-js";
import { ProgressionNode } from "../src/progression/data";
import { expect, test } from "vitest";
import {
  charters,
  createDistrict,
  cycleMs,
  goods,
  plans,
  stages,
  type Building,
  type Charter,
} from "../src/economy/district";
import { progressBid, projects } from "../src/economy/company";
import { research } from "../src/economy/knowledge";
import { createInventory } from "../src/economy/inventory";
import {
  boroughOf,
  boroughs,
  canAnnex,
  concessions,
  levelOf,
  metropolisComplete,
  offsetOf,
} from "../src/economy/metropolis";
import { side } from "../src/economy/terrain";

// Each row is a city block. The test visits a borough before building in it,
// and follows the same permits, production, prices and truck clocks as the UI.
// prettier-ignore
const layout: Building[] = [
  "forge", "mill", "turbine", "works",
  "farm", "mill", "forge", "works",
  "depot", "farm", "clinic", "clinic",

  "mill", "forge", "works", "depot",
  "forge", "mill", "forge", "works",
  "farm", "clinic", "turbine", "mill",

  "homes", "homes", "clinic", "farm",
  "homes", "park", "homes", "college",
  "mill", "homes", "college", "farm",

  "mill", "forge", "works", "depot",
  "office", "turbine", "works", "forge",
  "farm", "clinic", "works", "mill",
];

// A second Heights block tests a player expanding into the new territory.
// prettier-ignore
const industry: Building[] = [
  "mill", "forge", "works", "depot",
  "mill", "turbine", "clinic", "farm",
  "depot", "forge", "works", "mill",
];
function play(seed: number, charter: Charter, expand: boolean) {
  return createRoot((dispose) => {
    const inventory = createInventory();
    const stock = inventory.resources;
    let quote = 1;
    const d = createDistrict(
      inventory,
      () => seed,
      () => quote,
      (node) => node === ProgressionNode.Science,
      { train: () => {}, brokerage: () => 0 },
    );
    const { state } = d;
    const canSpend = (price: number) => stock().Money >= price + d.payroll() * 3;
    const opening = charter === "merchant" ? [9, 5] : [5, 9];
    const priority = [...opening, 10, 6, 1, 2, 4, 8, 7, 11, 0, 3, ...layout.slice(12).map((_, i) => i + 12)];
    const worklist = priority.map((index) => {
      const local = index % 12;
      const offset = offsetOf(boroughs[Math.floor(index / 12)]);
      return { i: offset + side * (9 + Math.floor(local / 4)) + 9 + (local % 4), kind: layout[index] };
    });
    if (expand)
      worklist.push(
        ...industry.map((kind, local) => ({
          i: offsetOf("heights") + side * (12 + Math.floor(local / 4)) + 9 + (local % 4),
          kind,
        })),
      );
    const reserve = { Food: 65, Commodities: 60, Medicine: 42, Tools: 48, Engines: 22, Stone: 0, Iron: 0, Copper: 0 };
    // The branch runs west from the station, then along the east and south
    // edges of the two industrial blocks. Pay for at most one tile per cycle.
    const branch = [
      [15, 11],
      [14, 11],
      [13, 11],
      [13, 10],
      [13, 9],
      [13, 12],
      [13, 13],
      [13, 14],
      [13, 15],
      [12, 15],
      [11, 15],
      [10, 15],
      [9, 15],
    ].map(([x, y]) => offsetOf("heights") + side * y + x);
    const moments: Record<string, number> = {};
    d.found("classic", "Jo");
    inventory.transferCash("employers", plans[worklist[0].kind].cost);
    d.build(worklist[0].i, worklist[0].kind);
    expect(stock().Money).toBe(0);
    d.logistics.recruit();

    for (let cycle = 1; cycle <= 1000 && !metropolisComplete(state()); cycle++) {
      // The freight index is an exogenous input in this economic test.
      quote = 1 + 0.18 * Math.sin(cycle / 15);
      d.advance(cycle * cycleMs);
      const fair = state().league;
      // During a fair, help the dispatcher on idle shifts. Ship an available
      // load before a construction crew can claim those same materials.
      const needsFreight = fair.deadline && fair.delivered < d.fairTargets().delivered;
      if (!d.hired("dispatcher") || (needsFreight && state().lastDispatch !== cycle)) {
        const ready = state().contracts.filter(d.canDispatch);
        if (needsFreight) ready.sort((a, b) => a.due - b.due);
        if (ready.length) d.dispatch(ready[0]);
      }
      const deliveries = state().deliveries;
      if (!state().charter && deliveries >= 2) d.choose(charter);
      if (!d.company().name && deliveries >= 4) d.register("Lake Street");
      // Until the first depot, sell surplus locally to finance a missing supplier.
      if (!d.depots()) {
        for (const g of goods) if (stock()[g] >= 40) d.trade(g, 10, "sale");
      }

      const next = worklist.find(
        ({ i, kind }) =>
          !state().plots[i] && d.isOpen(i) && plans[kind].unlock <= deliveries && canSpend(d.cost(kind, boroughOf(i))),
      );
      if (
        expand &&
        state().metro.open.includes("heights") &&
        state().roads.length < branch.length &&
        canSpend(d.roadCost())
      ) {
        d.visit("heights");
        d.pave(branch[state().roads.length]);
      }
      if (next !== undefined) {
        d.visit(boroughOf(next.i));
        d.build(next.i, next.kind);
      }
      for (const { i } of worklist) {
        const plot = state().plots[i];
        if (
          !plot ||
          plot.level === 3 ||
          (plot.kind !== "farm" && plot.kind !== "mill") ||
          !canSpend(d.upgradeCost(plot, i))
        )
          continue;
        d.visit(boroughOf(i));
        d.manage(i, "upgrade");
        break;
      }
      if (d.depots()) {
        for (const g of goods)
          if (d.unlocked(g) && !state().routes[g]) d.setRoute(g, { reserve: reserve[g], floor: 0 });
      }
      if (d.company().name && canSpend(250) && !d.hired("engineer")) d.hire("engineer");
      if (deliveries >= 12 && canSpend(300) && !d.hired("dispatcher")) d.hire("dispatcher");
      if (d.offered().length) d.selectPerk(d.offered()[0]);
      for (const tech of ["coldStorage", "machining", "apprentices", "switchyard", "assembly"] as const) {
        if (!d.learned(tech)) {
          if (d.academy().points >= research[tech].points) d.learn(tech);
          break;
        }
      }
      const stage = stages[state().stage];
      if (stage && deliveries >= stage.deliveries && canSpend(stage.cash) && d.has(stage.cargo)) {
        d.visit("riverside");
        d.invest();
      }
      for (const b of ["foundry", "uptown", "heights"] as const) {
        if (!state().metro.open.includes(b) && canAnnex(state(), b) && canSpend(concessions[b].price)) {
          d.annex(b);
          moments["open-" + b] = cycle;
        }
      }
      if (state().stage === 3) {
        const bid = projects.find((p) => d.company().wins[p] === 0);
        if (bid) {
          const offer = progressBid(bid, 0);
          if (canSpend(offer.deposit) && d.has(offer.cargo)) {
            d.bidFor(bid);
            d.supply();
          }
        }
        for (const b of ["foundry", "uptown", "heights"] as const) {
          const site = d.site(b);
          if (!site?.ready || (!site.remaining && !canSpend(site.plan.cash))) continue;
          d.visit(b);
          d.fund(b);
        }
        // Check the remaining stock after all building and project deliveries.
        // Two orders for the same product can each fit but exceed it together.
        if (state().league.round < 3 && !state().league.deadline && d.hired("dispatcher")) {
          const ready = state().contracts.filter(d.canDispatch);
          const pair = ready.some((a, i) =>
            ready.slice(i + 1).some((b) => goods.every((g) => (a.cargo[g] ?? 0) + (b.cargo[g] ?? 0) <= stock()[g])),
          );
          if (pair) {
            d.visit("riverside");
            d.startFair();
          }
        }
      }
      if (deliveries) moments.first ??= cycle;
      if (state().league.round === 3) moments.fairs ??= cycle;
      if (state().metro.levels.heights === 1) moments.firstHeights ??= cycle;
      if (state().metro.levels.heights === 2) moments.secondHeights ??= cycle;
      for (const b of boroughs) if (levelOf(state(), b) === 3) moments[b] ??= cycle;
      const totals = accounts(inventory.circulation.state(), state(), stock().Money, 0);
      if (Math.abs(totals.held - totals.issued) > 0.00001)
        throw new Error("Unbalanced cash at cycle " + cycle + ": " + JSON.stringify(totals));
      if (!(stock().Money >= 0 && goods.every((g) => stock()[g] >= 0 && stock()[g] <= d.capacity()))) {
        throw new Error("Invalid inventory at cycle " + cycle + ": " + JSON.stringify(stock()));
      }
    }
    const s = state();
    const result = {
      seed,
      charter,
      lots: Object.keys(s.plots).length,
      freightRoads: d.links().size,
      moments,
      cycle: s.cycle,
      deliveries: s.deliveries,
      expired: s.expired,
      produced: s.produced,
      exported: s.metro.exported,
      misses: s.league.misses,
      strikes: s.company.strikes,
      earned: Math.round(s.earned),
      cash: Math.round(stock().Money),
    };

    if (process.env.FULL_CITY_REPORT) console.log(JSON.stringify(result));
    dispose();
    return { s, result };
  });
}

const seeds = [17, 42, 1729];
const starts = process.env.FULL_CITY_REPORT
  ? seeds.flatMap((seed) => charters.map((charter) => ({ seed, charter })))
  : charters.map((charter, i) => ({ seed: seeds[i], charter }));
for (const { seed, charter } of starts) {
  for (const expand of process.env.FULL_CITY_REPORT || charter === "maker" ? [false, true] : [false]) {
    test(`all four landmarks and three fairs, ${charter}, seed ${seed}, ${expand ? 60 : 48} lots`, () => {
      const { s, result } = play(seed, charter, expand);
      expect(result.moments.first).toBe(2);
      expect(s.charter).toBe(charter);
      expect(s.league.round).toBe(3);
      expect(metropolisComplete(s), JSON.stringify(result)).toBe(true);
      expect(result.lots).toBe(expand ? 60 : 48);
      expect(result.freightRoads).toBe(expand ? 13 : 0);
      expect(s.company.strikes).toBe(0);
      expect(s.league.misses).toBe(0);
      expect(s.company.wins).toEqual({ metro: 1, hospital: 1, bridge: 1 });
    }, 30000);
  }
}
