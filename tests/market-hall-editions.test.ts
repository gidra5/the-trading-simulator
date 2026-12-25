import { createRoot } from "solid-js";
import { afterEach, expect, test } from "vitest";
import { auctionCycles, catalog, products, validAuction } from "../src/economy/auction";
import { accounts } from "../src/economy/circulation";
import { cycleMs, goods } from "../src/economy/district";
import { newBrand, opening, signatures, terms, validBrand, visit } from "../src/economy/editions";
import { techs } from "../src/economy/knowledge";
import { applyCommand } from "../src/partners/commands";
import { createGame } from "../src/routes/game/createGame";
import { saveFormat, validSave, type SaveFile } from "../src/routes/game/saveFormat";

const roots: VoidFunction[] = [];
afterEach(() => roots.splice(0).forEach((dispose) => dispose()));

function setup() {
  const game = createRoot((dispose) => {
    roots.push(dispose);
    return createGame();
  });
  const shape = game.snapshot();
  const {
    district,
    actor: { inventory },
  } = game;
  game.settings.setSeed(19);
  district.found("builder", "June");
  for (const good of goods) inventory.addResource(good, 150);
  const step = (cycles: number) => {
    const time = (district.state().cycle + cycles) * cycleMs;
    game.time.restore({ time });
    district.advance(time);
  };
  const save = (): SaveFile => ({ ...structuredClone(game.snapshot()), format: saveFormat });
  const valid = (file: SaveFile) => validSave(file, shape);
  const check = () => {
    const { held, issued } = accounts(
      inventory.circulation.state(),
      district.state(),
      inventory.resources().Money,
      game.actor.account.portfolio().Money,
    );
    expect(held).toBe(issued);
    expect(valid(save())).toBe(true);
  };
  return {
    game,
    district,
    inventory,
    auction: district.auction,
    state: () => district.state().auction,
    step,
    save,
    valid,
    check,
  };
}

test("a missed reserve buys in the whole lot even when the opening bid is funded", () => {
  const { game, auction, inventory, state, step, check, save, valid } = setup();
  const list = (...args: unknown[]) => applyCommand(game, { group: "auction", method: "list", args });
  expect(list("chronometer", false)).toBe(false);
  expect(list("chronometer", false, 1)).toBe(false);
  const before = inventory.resources();
  const opening = auction.opening("chronometer");
  expect(opening).toBe(310);
  const bank = inventory.circulation;
  bank.transfer("auction", "industry", bank.balance("auction") - opening);
  expect(list("chronometer", false, true)).toBe(true);
  expect(inventory.resources()).toMatchObject({ Tools: before.Tools - 10, Engines: before.Engines - 1 });
  expect(state().live!.reserve).toBe(388);
  check();
  for (const reserve of [-1, 1, 387, 388.5, "388", undefined]) {
    const file = save();
    Object.assign(file.district.auction.live!, { reserve });
    expect(validAuction(file.district.auction)).toBe(false);
    expect(valid(file)).toBe(false);
  }
  const missing = save();
  Reflect.deleteProperty(missing.district.auction.sold, "pullman");
  expect(valid(missing)).toBe(false);
  step(4);
  expect(auction.canClose()).toBe(false);
  auction.close();
  expect(state().live).toBeTruthy();
  step(4);
  expect(state().live).toBeNull();
  expect(inventory.resources()).toEqual(before);
  expect(state().sold.chronometer).toBe(0);
  expect(state().recent).toEqual([]);
  check();
});

test("promoted Pullmans clear the reserve, pay once and count against their own edition cap", () => {
  const { auction, inventory, state, step, check, save, valid } = setup();
  const before = inventory.resources();
  auction.list("pullman", true, true);
  expect(state().live!.bids[0].amount).toBe(975);
  expect(state().live!.reserve).toBe(1219);
  expect(inventory.resources()).toMatchObject({ Commodities: 132, Medicine: 144, Tools: 142, Engines: 147 });
  step(auctionCycles / 2);
  expect(auction.canClose()).toBe(true);
  const bid = state().live!.bids.at(-1)!;
  expect(bid.amount).toBeGreaterThanOrEqual(1219);
  check();
  auction.close();
  auction.close();
  expect(inventory.resources().Money).toBe(before.Money - auction.paperRate() + bid.amount);
  expect(state().recent[0]).toMatchObject(bid);
  const file = save();
  file.district.auction.recent[0].amount = 3500;
  expect(valid(file)).toBe(true);
  file.district.auction.recent[0].amount++;
  expect(valid(file)).toBe(false);
  for (let n = 1; n < auction.editions(); n++) {
    auction.list("pullman", false, false);
    step(auctionCycles);
    check();
  }
  expect(auction.canList("pullman", false)).toBe(false);
  expect(auction.canList("express", false)).toBe(true);
});

test("patronage depends only on sales across all five lots and stacks with the featured price", () => {
  const { auction, state, step, check } = setup();
  for (const id of products) {
    expect(auction.patronage()).toBe(products.indexOf(id));
    auction.list(id, false, false);
    expect(state().live!.reserve).toBe(0);
    step(auctionCycles);
    check();
  }
  expect(auction.patronage()).toBe(5);
  for (const id of products)
    expect(auction.opening(id)).toBe(Math.round(catalog[id].opening * (auction.featured() === id ? 1.25 : 1) * 1.15));
  for (let n = 0; n < 4; n++) {
    auction.list("chronometer", false, true);
    check();
    step(auctionCycles);
  }
  expect(state().sold.chronometer).toBe(5);
  check();
});

test("unique sellouts unlock Collector’s House on the fourth distinct signature", () => {
  expect(signatures).toEqual([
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
  ]);
  let brand = newBrand();
  for (const item of ["bread", ...signatures] as const) {
    const issue = opening(item, "window", 150, 100, 0);
    const price = brand.soldOut.length >= 4 ? 165 : 150;
    expect(terms(issue, brand, true).price).toBe(price);
    brand = { ...brand, serial: brand.serial + 1, current: issue };
    for (let i = 1; i <= 6 && brand.current!.sold < 4; i++) brand = visit(brand, i * 2, true)!.brand;
    expect(brand.current!.income).toBe(price * 4);
    expect(brand.soldOut).toEqual(signatures.slice(0, signatures.indexOf(item) + 1));
    expect(validBrand(brand)).toBe(true);
  }
});

test("shared edition commands consume stock and preserve a strict showcase in saves", () => {
  const { game, district, save, valid, step, check } = setup();
  const base = district.state();
  district.restore({
    ...base,
    academy: { ...base.academy, tech: [...techs] },
    fabrication: { ...base.fabrication, revenue: 2000, lots: { camera: { units: 4, grade: 150, made: 4 } } },
  });
  const launch = (item: string) => applyCommand(game, { group: "editions", method: "launch", args: [item, "window"] });
  expect(launch("flour")).toBe(false);
  expect(launch("camera")).toBe(true);
  expect(district.fabrication.lot("camera").units).toBe(0);
  step(12);
  expect(district.fabrication.editions.brand().soldOut).toEqual(["camera"]);
  check();
  for (const soldOut of [undefined, ["cake", "camera"], ["camera", "camera"], ["unknown"]]) {
    const file = save();
    const brand = file.district.fabrication.brand;
    if (soldOut?.[0] === "camera") brand.serial = 2;
    Object.assign(brand, { soldOut });
    expect(validBrand(brand)).toBe(false);
    expect(valid(file)).toBe(false);
  }
});

test("the Exchange displays live signed contributions and caps only their sum", () => {
  const { game, district, inventory } = setup();
  const { macroDrivers } = game.economy;
  const base = district.state();
  expect(macroDrivers()).toEqual({ bias: 0, drivers: [] });
  inventory.circulation.update({ strike: 2, printed: 600 });
  const invoice = {
    borough: "riverside",
    phase: "default",
    wait: 1,
    units: 1,
    face: 2,
    held: 0,
    risk: 1,
    standing: { riverside: 0, foundry: 0, uptown: 0, heights: 0 },
  } as const;
  const setEvent = (active: "expoBid" | "creditCrunch", sentiment: number) =>
    district.restore({
      ...base,
      sentiment,
      league: { ...base.league, round: 2 },
      neighbors: { ...base.neighbors, invoice },
      civicEvent: { ...base.civicEvent, active },
    });
  setEvent("expoBid", 0.08);
  expect(macroDrivers().drivers).toEqual([
    { id: "freight", value: 0.08 },
    { id: "medals", value: 0.02 },
    { id: "strike", value: -0.1 },
    { id: "inflation", value: -0.03 },
    { id: "creditShock", value: -0.08 },
    { id: "expoBid", value: 0.06 },
  ]);
  expect(macroDrivers().bias).toBeCloseTo(-0.05);
  setEvent("creditCrunch", 0.08);
  expect(macroDrivers().bias).toBeCloseTo(-0.17);
  setEvent("creditCrunch", -0.6);
  expect(macroDrivers().bias).toBe(-0.25);
});

test("pressures that round to zero still contribute to the exact market bias", () => {
  const { game, district, inventory } = setup();
  district.restore({ ...district.state(), sentiment: 0.003 });
  inventory.circulation.update({ printed: 40 });
  expect(game.economy.macroDrivers()).toEqual({ bias: 0.003 - 40 / 20_000, drivers: [] });
});
