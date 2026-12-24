import { createRoot } from "solid-js";
import { createDistrict, cycleMs } from "../src/economy/district";
import { expect, test } from "vitest";
import {
  createResponse,
  neighborPrice,
  newNeighbors,
  residents,
  stepNeighbors,
  validNeighbors,
} from "../src/economy/neighbors";
import { boroughs, type Borough } from "../src/economy/metropolis";
import { createInventory, Resource } from "../src/economy/inventory";
import type { Charter } from "../src/economy/district";

const pressures = () => ({ Food: 0, Commodities: 0, Medicine: 0, Tools: 0, Engines: 0 });
const setup = (open: readonly Borough[], charter: Charter | null) => {
  const inventory = createInventory();
  const context = {
    circulation: inventory.circulation,
    cycle: 0,
    deliveries: 3,
    seed: 4,
    pressure: pressures(),
    boroughs: open,
    charter,
    wage: 1,
    directed: () => false,
    workforce: { riverside: 6, foundry: 6, uptown: 6, heights: 6 },
  };
  let s = newNeighbors();
  const { respond, resolveInvoice, creditTerms } = createResponse(
    () => s,
    (next) => (s = next),
    inventory,
    (cash) => inventory.transferCash("neighbors", cash),
    ({ closes }) => context.cycle <= closes - 6,
  );
  const run = (n: number) => {
    for (let i = 0; i < n; i++) {
      context.cycle++;
      s = stepNeighbors(s, context);
    }
    return s;
  };
  return { run, respond, resolveInvoice, creditTerms, inventory, state: () => s, context };
};

test("local firms only move prices in open neighborhoods after the third delivery", () => {
  const { run, context } = setup(["riverside"], null);
  context.deliveries = 2;
  expect(run(25)).toEqual(newNeighbors());
  context.deliveries++;
  expect(run(1).offer?.borough).toBe("riverside");
  const next = run(6);
  expect(next.firms.riverside.sold).toBeGreaterThan(0);
  expect(neighborPrice(next, Resource.Food)).toBeGreaterThan(1);
  expect(neighborPrice(next, Resource.Medicine)).toBeLessThan(1);
  expect(next.firms.foundry.made).toBe(0);
  expect(neighborPrice(next, Resource.Tools)).toBe(1);
});

test("supplier deals reserve company funds, consume goods once and leave stale invitations inert", () => {
  const { run, inventory, respond, state } = setup(["riverside"], null);
  const invite = run(1).offer!;
  respond(invite, "supply");
  expect(state().offer).toBe(invite);
  inventory.addResource(Resource.Food, invite.units);
  const before = run(15).firms.riverside;
  respond(invite, "supply");
  respond(invite, "supply");
  expect(state().firms.riverside.raw).toBe(before.raw + invite.units);
  expect(state().firms.riverside.cash).toBe(before.cash - invite.bid);
  expect(inventory.resources().Money).toBe(invite.bid);
  expect(inventory.resources().Food).toBe(0);
  expect(state().offer).toBeNull();
  const expired = run(6).offer!;
  run(18);
  inventory.addResource(Resource.Food, expired.requested);
  respond(expired, "give");
  expect(inventory.resources().Food).toBe(expired.requested);
  expect(state().last?.decision).toBe("late");
});

test("every neighborhood can reach the festival, retain goodwill and renew it", () => {
  const { run, inventory, respond, state } = setup(boroughs, "maker");
  for (const good of Object.values(Resource)) inventory.addResource(good, 2000);
  let current = run(1);
  for (let i = 0; i < 16; i++) {
    const id = current.offer!.borough;
    const before = residents(current, id);
    respond(current.offer!, "give");
    expect(residents(state(), id)).toBeGreaterThan(before);
    current = run(6);
  }
  expect(boroughs.every((id) => current.firms[id].trust === 4)).toBe(true);
  expect(current.firms.heights.festival).toBe(18);
  expect(validNeighbors(current)).toBe(true);
  current = run(18);
  expect(current.firms.heights.festival).toBe(0);
  expect(neighborPrice(current, Resource.Engines)).toBeCloseTo(1.12 + current.flow.Engines);
  for (let i = 0; i < 100 && current.offer?.borough !== "heights"; i++) current = run(1);
  expect(current.offer?.borough).toBe("heights");
  respond(current.offer!, "give");
  expect(state().firms.heights.festival).toBe(24);
  expect(neighborPrice(state(), Resource.Engines)).toBeCloseTo(1.37 + current.flow.Engines);
});

test("factories grow, react to the player's charter and survive long-running shifts without unbounded histories", () => {
  const plain = setup(boroughs, null);
  const maker = setup(boroughs, "maker");
  expect(maker.run(30).firms.foundry.made).toBeGreaterThan(plain.run(30).firms.foundry.made);
  // This long-run firm test supplies the yards up front. The full city replenishes from land.
  for (const g of [Resource.Food, Resource.Commodities] as const) maker.inventory.circulation.move(g, 100000, "land");
  const opening = maker.inventory.snapshot();
  const snapshot = structuredClone(maker.state());
  const final = maker.run(4800);
  maker.inventory.restore(opening);
  let replay = snapshot;
  for (let cycle = 31; cycle <= 4830; cycle++) replay = stepNeighbors(replay, { ...maker.context, cycle });
  expect(replay).toEqual(final);
  expect(validNeighbors(final)).toBe(true);
  for (const id of boroughs) expect(final.firms[id].level).toBe(5);
  expect(JSON.stringify(final).length).toBeLessThan(2600);
});

test("invalid saved choices, fabricated inventory and overdrawn bids are rejected", () => {
  const { run } = setup(boroughs, "broker");
  const snapshot = run(7);
  expect(validNeighbors(snapshot)).toBe(true);
  expect(validNeighbors({ ...snapshot, offer: { ...snapshot.offer!, bid: 1e6 } })).toBe(false);
  snapshot.firms.foundry.stock++;
  expect(validNeighbors(snapshot)).toBe(false);
});

test("the district carries local trades into player balances, its ledger and live wholesale quotes", () => {
  createRoot((dispose) => {
    const inventory = createInventory();
    const district = createDistrict(
      inventory,
      () => 4,
      () => 1,
      () => false,
      { train: () => {}, brokerage: () => 0 },
    );
    district.restore({ ...district.state(), deliveries: 3 });
    inventory.addResource(Resource.Food, 45);
    district.advance(cycleMs);
    const invitation = district.state().neighbors.offer!;
    const quote = () => district.quoteTrade(Resource.Food, 1, "sale").price;
    const before = quote();
    district.respond(invitation, "give");
    expect(quote()).toBeGreaterThan(before);
    district.advance(cycleMs * 7);
    const next = district.state().neighbors.offer!;
    district.respond(next, "supply");
    expect(district.state().ledger[0]).toMatchObject({ kind: "neighbor", amount: next.bid });
    expect(inventory.resources().Money).toBe(next.bid);
    expect(inventory.resources().Food).toBe(45 - invitation.requested - next.units);
    expect(validNeighbors(district.state().neighbors)).toBe(true);
    dispose();
  });
});

function creditSale(seed: number) {
  const desk = setup(["riverside"], null);
  const { context, run, respond, inventory, state, creditTerms } = desk;
  context.seed = seed;
  inventory.addResource(Resource.Food, 80);
  const first = run(1).offer!;
  expect(creditTerms(first)).toBeNull();
  respond(first, "credit");
  expect(state().offer).toBe(first);
  respond(first, "supply");
  const second = run(6).offer!;
  const before = state().firms.riverside;
  const terms = creditTerms(second)!;
  respond(second, "credit");
  respond(second, "credit");
  expect(state().invoice).toEqual(terms);
  expect(state().firms.riverside.cash).toBe(before.cash - terms.held);
  expect(state().firms.riverside.raw).toBe(before.raw + second.units);
  expect(inventory.resources().Food).toBe(80 - first.units - second.units);
  expect(inventory.resources().Money).toBe(first.bid);
  expect(validNeighbors(state())).toBe(true);
  return { ...desk, terms, initial: first.bid };
}

test("a credit sale locks its quote, collects once and improves the buyer's rating", () => {
  const { state, run, terms, initial, inventory, resolveInvoice, creditTerms } = creditSale(4);
  resolveInvoice(state().invoice!, "cash");
  expect(run(4).invoice).toMatchObject({ phase: "pending", wait: 1 });
  const bill = run(1).invoice!;
  expect(bill).toMatchObject({ phase: "cleared", held: terms.face, standing: { riverside: 1 } });
  expect(inventory.resources().Money).toBe(initial);
  const invite = run(1).offer!;
  expect(creditTerms(invite)).toBeNull();
  resolveInvoice(bill, "cash");
  resolveInvoice(bill, "cash");
  expect(inventory.resources().Money).toBe(initial + terms.face);
  expect(creditTerms(invite)!.risk).toBeLessThan(terms.risk);
  expect(validNeighbors(state())).toBe(true);
});

test("a delinquent buyer's escrow can be claimed or recovered in full without spending reserved funds", () => {
  const { state, run, context, initial, terms, inventory, resolveInvoice, respond } = creditSale(5);
  const snapshot = structuredClone(run(4));
  const bill = run(1).invoice!;
  expect(bill).toMatchObject({ phase: "default", held: terms.held, standing: { riverside: -1 } });
  expect(stepNeighbors(snapshot, { ...context, cycle: 12 })).toEqual(state());
  resolveInvoice(bill, "petition");
  const held = run(5);
  expect(held.invoice).toMatchObject({ phase: "hearing", wait: 1 });
  expect(validNeighbors(held)).toBe(true);
  const insolvent = structuredClone(held);
  insolvent.firms.riverside.cash = insolvent.offer!.bid;
  const short = stepNeighbors(insolvent, { ...context, cycle: 18, workforce: { ...context.workforce, riverside: 0 } });
  expect(short.invoice).toMatchObject({ phase: "hearing", wait: 0, held: terms.held });
  expect(short.firms.riverside.cash).toBe(short.offer!.bid);
  const awarded = run(1);
  expect(awarded.invoice).toMatchObject({ phase: "cleared", held: terms.face });
  expect(awarded.firms.riverside.cash).toBeGreaterThanOrEqual(awarded.offer!.bid);
  resolveInvoice(awarded.invoice!, "cash");
  expect(inventory.resources().Money).toBe(initial + terms.face);
  respond(awarded.offer!, "supply");
  expect(state().invoice?.standing.riverside).toBe(0);
  expect(validNeighbors(state())).toBe(true);
});

test("a quick settlement closes the claim and forged credit states cannot be imported", () => {
  const { state, run, terms, initial, inventory, resolveInvoice } = creditSale(5);
  const bill = run(5).invoice!;
  for (const fake of [
    { wait: -1 },
    { phase: "missing" },
    { held: bill.face + 1 },
    { standing: { riverside: 9 } },
    { face: 0 },
  ]) {
    expect(validNeighbors({ ...state(), invoice: { ...bill, ...fake } as typeof bill })).toBe(false);
  }
  resolveInvoice(bill, "cash");
  resolveInvoice(bill, "petition");
  run(40);
  expect(state().invoice?.phase).toBe("closed");
  expect(inventory.resources().Money).toBe(initial + terms.held);
  expect(validNeighbors(state())).toBe(true);
});
