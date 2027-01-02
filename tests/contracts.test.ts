import { ProgressionNode } from "../src/progression/data";
import { trainSeat } from "./trainSeat";
import { createRoot } from "solid-js";
import { afterEach, expect, test } from "vitest";
import { cycleMs } from "../src/economy/district";
import { Resource } from "../src/economy/inventory";
import { referencePrice, type Subject } from "../src/economy/knowledge";
import { validNetwork } from "../src/economy/logistics";
import { worldId } from "../src/economy/world";
import { createGame, type Game, type GameSnapshot } from "../src/routes/game/createGame";
import {
  arrival,
  deal,
  dealTraffic,
  isEmployed,
  newContracts,
  releaseDeals,
  tickDeals,
  type DealAction,
} from "../src/partners/contracts";
import type { Seat } from "../src/partners/seats";
import { joinWorld, openWorld, simulateWorld, viewWorld } from "../src/partners/world";

const roots: VoidFunction[] = [];
afterEach(() => roots.splice(0).forEach((dispose) => dispose()));
const { Food, Commodities } = Resource;
function room() {
  const game = createRoot((dispose) => {
    roots.push(dispose);
    return createGame();
  });
  game.settings.setSeed(17);
  const novice = game.actor.progression.snapshot();
  game.district.found("builder", "Cam");
  const base = structuredClone(game.snapshot());
  const create = (fn: (game: Game) => void) => {
    game.restore(structuredClone(base));
    fn(game);
    return structuredClone(game.snapshot());
  };
  const players = {
    red: create(({ district: d }) => {
      d.build(274, "farm");
      d.build(275, "mill");
    }),
    blue: create(({ district: d }) => {
      d.build(276, "clinic");
      d.build(277, "forge");
    }),
    gold: create(() => {}),
  };
  const book = newContracts();
  const act = (seat: Seat, a: DealAction) => deal(book, players, seat, a, book.cycle, ["red", "blue", "gold"]);
  const red = (a: DealAction) => act("red", a),
    blue = (a: DealAction) => act("blue", a);
  const simulate = (seat: keyof typeof players, fn: (g: Game) => void) => {
    game.restore(structuredClone(players[seat]));
    fn(game);
    players[seat] = structuredClone(game.snapshot());
  };
  const step = (cycles = 1) => {
    for (let i = 0; i < cycles; i++) {
      const cycle = book.cycle + 1;
      for (const seat of ["red", "blue"] as const) simulate(seat, (g) => g.district.advance(cycle * cycleMs));
      tickDeals(book, players, cycle);
    }
  };
  const wallet = (p: GameSnapshot) => p.actor.inventory.resources;
  return { act, red, blue, book, players, step, simulate, wallet, novice };
}

const job = { kind: "post", side: "hire", at: 275, good: Commodities, units: 4, cents: 175 } as const;
const sale = { kind: "post", side: "sale", at: 274, good: Food, units: 18, cents: 250 } as const;
test("co-op hiring requires trade relations on both sides, staffing to post and paid work to accept", () => {
  const { red, blue, players, novice, book } = room();
  players.red.actor.progression = novice;
  players.blue.actor.progression = novice;
  trainSeat(players.red, ProgressionNode.Staffing);
  expect(red(job)).toBe(false);
  players.red.actor.progression = novice;
  trainSeat(players.red, ProgressionNode.Neighbors);
  expect(red(job)).toBe(false);
  expect(book.offers).toHaveLength(0);
  trainSeat(players.red, ProgressionNode.Staffing);
  expect(red(job)).toBe(true);
  const accept = { kind: "accept", id: 1, at: null } as const;
  trainSeat(players.blue, ProgressionNode.Crafting, ProgressionNode.Neighbors);
  expect(blue(accept)).toBe(false);
  trainSeat(players.blue, ProgressionNode.Handwork);
  expect(blue(accept)).toBe(true);
});
test("contract trucks use an express street built by a third founder", () => {
  const { red, blue, book, simulate, step } = room();
  simulate("gold", (g) => {
    for (const i of [250, 251, 252]) g.district.pave(i);
  });
  expect(red(sale)).toBe(true);
  expect(blue({ kind: "accept", id: 1, at: 276 })).toBe(true);
  step();
  expect(book.loads[0].trip.path).toEqual([274, 250, 251, 252, 276]);
});

test("either party can supply Rail signals and a paid cross-map train completes its last mile after departure", () => {
  const { red, blue, players, book, wallet } = room();
  const buyer = players.blue.district;
  const target = worldId(491023, -451213);
  const source = players.red.district;
  source.campaign.mode = buyer.campaign.mode = "classic";
  buyer.plots[target] = buyer.plots[276];
  buyer.network.shops[target] = buyer.network.shops[276];
  delete buyer.plots[276];
  delete buyer.network.shops[276];
  const accept = { kind: "accept", id: 1, at: target } as const;
  expect(red(sale)).toBe(true);
  expect(blue(accept)).toBe(false);
  buyer.academy.tech.push("switchyard");
  expect(blue(accept)).toBe(true);
  source.network.shops[274].output = 5;
  tickDeals(book, players, 1);
  expect(wallet(players.blue).Money).toBe(99987.5);
  expect(wallet(players.red).Money).toBe(100012.5);
  const load = book.loads[0];
  expect(load.trip.kind).toBe("transfer");
  const due = arrival(load);
  releaseDeals(book, players, "red");
  expect(book.offers).toHaveLength(0);
  tickDeals(book, players, load.trip.due);
  expect(load.trip.kind).toBe("rail");
  expect(load.trip.path).toHaveLength(2);
  expect(arrival(load)).toBe(due);
  tickDeals(book, players, load.trip.due);
  expect(load.trip.kind).toBe("contract");
  expect(load.trip.path.at(-1)).toBe(target);
  expect(load.trip.due).toBe(due);
  expect(buyer.network.shops[target].input.Food ?? 0).toBe(0);
  tickDeals(book, players, due);
  expect(buyer.network.shops[target].input.Food).toBe(5);
  expect(book.loads).toHaveLength(0);
  expect(wallet(players.blue).Money).toBe(99987.5);
});

test("a named employee commutes, earns real wages only on completed batches and goes back to ordinary work", () => {
  const { players, book, red, blue, wallet, step, simulate, novice } = room();
  expect(red({ ...job, at: 274 })).toBe(false);
  expect(red({ ...job, good: Food })).toBe(false);
  expect(red({ ...job, cents: 99 })).toBe(false);
  expect(red(job)).toBe(true);
  expect(validNetwork(players.red.district)).toBe(false);
  simulate("red", ({ district: d }) => {
    d.logistics.recruit();
    d.logistics.employ(275);
  });
  expect(players.red.district.network.shops[275].shift).toBe("vacant");
  expect(red({ kind: "accept", id: 1, at: null })).toBe(false);
  players.blue.actor.progression = structuredClone(novice);
  trainSeat(players.blue, ProgressionNode.Neighbors);
  players.blue.actor.progression.metrics.Handwork = 179;
  players.blue.actor.progression.scheduler.nodes = [ProgressionNode.Duty, ProgressionNode.Crafting];
  const previous = { ...players.blue.actor.progression.metrics };
  const { points: study, engineering } = players.blue.district.academy;
  players.blue.district.work.duty = "papers";
  expect(blue({ kind: "accept", id: 1, at: null })).toBe(true);
  expect(players.blue.district.work.duty).toBe(null);
  expect(isEmployed(book, "blue")).toBe(true);
  step();
  expect(players.red.district.network.trips.some((t) => t.kind === "commute")).toBe(true);
  expect(wallet(players.blue).Money).toBe(100000);
  expect(players.blue.actor.progression.metrics).toEqual(previous);
  step();
  expect(wallet(players.red).Money).toBeCloseTo(99998.25);
  expect(wallet(players.blue).Money).toBeCloseTo(100001.75);
  expect(players.blue.actor.progression.metrics).toEqual({ ...previous, Handwork: 180, FreightShifts: 1 });
  expect(players.blue.district.academy.points).toBe(study);
  expect(players.blue.district.academy.engineering).toBe(engineering + 1);
  simulate("blue", ({ actor }) => {
    expect(actor.progression.isComplete(ProgressionNode.Duty)).toBe(true);
    expect(actor.progression.isComplete(ProgressionNode.Crafting)).toBe(false);
    expect(actor.progression.scheduler.nodes()).toEqual([ProgressionNode.Crafting]);
  });
  expect(players.blue.district.work.shifts.freight).toBe(1);
  expect(players.blue.district.work.income).toBeCloseTo(1.75);
  expect(book.offers[0].sent).toBe(1);
  players.blue.district.academy.references.engineering.push("apprentices");
  step(3);
  expect(players.blue.district.academy.engineering).toBe(engineering + 4);
  expect(players.blue.district.academy.points).toBe(study + 6);
  expect(book.history[0]).toMatchObject({ outcome: "complete", paid: 700, sent: 4 });
  const fees = players.blue.actor.inventory.circulation.stand.revenue;
  expect(fees).toBe(6);
  expect(wallet(players.red).Money + wallet(players.blue).Money - fees).toBeCloseTo(200000);
  expect(isEmployed(book, "blue")).toBe(false);
  expect(players.red.district.network.shops[275].shift).toBe("vacant");
  expect(validNetwork(players.red.district)).toBe(true);
});

test("factory contracts ship the real output buffer against buyer cash and occupy correct inputs until canceled", () => {
  const { red, blue, act, book, players, wallet, step, simulate } = room();
  expect(red(sale)).toBe(true);
  expect(blue({ kind: "accept", id: 1, at: 277 })).toBe(false);
  expect(blue({ kind: "accept", id: 1, at: 276 })).toBe(true);
  expect(act("gold", { kind: "cancel", id: 1 })).toBe(false);
  wallet(players.blue).Food = 7;
  step();
  expect(wallet(players.red).Food).toBe(0);
  expect(wallet(players.blue).Food).toBe(7);
  const load = book.loads[0].trip;
  expect(dealTraffic(book)).toEqual([load]);
  expect(load).toMatchObject({ path: [274, 275, 276], kind: "contract", units: 3, good: Food, start: 1, due: 2 });
  expect(wallet(players.red).Money).toBe(100007.5);
  expect(wallet(players.blue).Money).toBe(99992.5);
  simulate("red", (g) => expect(g.district.logistics.connect(274, 281)).toBe(false));
  step();
  expect(players.blue.district.network.shops[276].input.Food).toBe(3);
  expect(blue({ kind: "cancel", id: 1 })).toBe(true);
  expect(book.loads).toHaveLength(1);
  expect(players.red.district.network.shops[274].partner).toBeUndefined();
  expect(players.blue.district.network.shops[276].partner).toBeUndefined();
  step();
  expect(players.blue.district.network.shops[276].batches).toBe(1);
  expect(players.blue.district.network.shops[276].input.Food).toBe(4);
  expect(book.loads).toHaveLength(0);
  expect(wallet(players.red).Food).toBe(3);
  expect(book.history[0]).toMatchObject({ outcome: "canceled", sent: 6, paid: 1500 });
});

test("repeating a counterbid preserves its ID and position, but changing the endpoint or price replaces it", () => {
  const { red, blue, act, book } = room();
  const bid = { kind: "bid", id: 1, at: null, cents: 180 } as const;
  expect(red(sale)).toBe(true);
  expect(blue(bid)).toBe(true);
  expect(act("gold", bid)).toBe(true);
  const before = structuredClone(book);
  expect(blue(bid)).toBe(false);
  expect(book).toEqual(before);
  expect(blue({ ...bid, at: 276 })).toBe(true);
  expect(blue({ ...bid, at: 276, cents: 190 })).toBe(true);
  expect(book.offers[0].bids).toEqual([
    { seat: "gold", id: 3, at: null, cents: 180 },
    { seat: "blue", id: 5, at: 276, cents: 190 },
  ]);
});

test("public procurement honors only the selected live bid and settles stocked goods once", () => {
  const { red, blue, book, act, players, wallet } = room();
  wallet(players.blue).Food = 7;
  expect(red({ ...sale, side: "buy", at: null, units: 7 })).toBe(true);
  expect(blue({ kind: "bid", id: 1, at: null, cents: 180 })).toBe(true);
  expect(blue({ kind: "withdraw", id: 1 })).toBe(true);
  expect(red({ kind: "award", id: 1, bid: 2 })).toBe(false);
  expect(blue({ kind: "bid", id: 1, at: null, cents: 200 })).toBe(true);
  expect(act("gold", { kind: "award", id: 1, bid: 3 })).toBe(false);
  wallet(players.red).Money = 13;
  expect(red({ kind: "award", id: 1, bid: 3 })).toBe(false);
  expect(wallet(players.blue).Food).toBe(7);
  wallet(players.red).Money = 14;
  expect(red({ kind: "award", id: 1, bid: 3 })).toBe(true);
  expect(red({ kind: "award", id: 1, bid: 3 })).toBe(false);
  expect(wallet(players.red)).toMatchObject({ Money: 0, Food: 7 });
  expect(wallet(players.blue)).toMatchObject({ Money: 100014, Food: 0 });
  expect(book.offers).toHaveLength(0);
  expect(book.history[0]).toMatchObject({ outcome: "complete", sent: 7, paid: 1400 });
});

test("an owner can automate, move or remove an endpoint without leaving a job or losing paid cargo", () => {
  const { red, blue, book, players, step, simulate, wallet } = room();
  red(job);
  blue({ kind: "accept", id: 1, at: null });
  red(sale);
  blue({ kind: "accept", id: 2, at: 276 });
  step();
  simulate("red", (g) => {
    const d = g.district,
      s = structuredClone(d.state());
    s.academy.tech.push("automation");
    d.restore(s);
    g.actor.inventory.addResource(Resource.Engines, 2);
    d.logistics.automate(275);
  });
  simulate("blue", (g) => g.district.manage(276, "remove"));
  step();
  expect(players.red.district.network.shops[275].shift).toBe("machine");
  expect(isEmployed(book, "blue")).toBe(false);
  expect(book.offers).toHaveLength(0);
  expect(book.loads).toHaveLength(0);
  expect(wallet(players.blue).Food).toBe(3);
  expect(book.history.every((r) => r.outcome === "removed")).toBe(true);
  expect(players.red.district.network.shops[274].partner).toBeUndefined();
});

test("insolvency defaults a paused line and releasing a seat terminates bids, jobs and prepaid inbound loads", () => {
  const { red, blue, act, players, book, wallet, step } = room();
  red(sale);
  blue({ kind: "accept", id: 1, at: 276 });
  wallet(players.blue).Money = 0;
  step();
  expect(book.offers[0].cause).toBe("cash");
  tickDeals(book, players, 25);
  expect(book.history[0].outcome).toBe("default");
  expect(book.offers).toHaveLength(0);
  wallet(players.blue).Money = 2000;
  red(job);
  blue({ kind: "accept", id: 2, at: null });
  red(sale);
  blue({ kind: "accept", id: 3, at: 276 });
  act("gold", { ...sale, side: "buy", at: null, units: 1 });
  wallet(players.blue).Food = 1;
  blue({ kind: "bid", id: 4, at: null, cents: 200 });
  tickDeals(book, players, 26);
  expect(book.loads[0].trip.units).toBe(3);
  releaseDeals(book, players, "blue");
  expect(book.offers).toHaveLength(1);
  expect(book.offers[0].bids).toEqual([]);
  expect(book.loads).toHaveLength(0);
  expect(wallet(players.blue).Food).toBe(4);
  expect(players.red.district.network.shops[275].shift).toBe("vacant");
});

test("malformed messages, unowned cells, stale offers and arbitrary goods cannot debit an actor", () => {
  const { red, blue, players, book } = room();
  const before = structuredClone(players);
  for (const invalid of [
    null,
    [],
    { kind: "accept", id: 1, at: 274 },
    { ...sale, units: 0 },
    { ...sale, units: 241 },
    { ...sale, cents: -1 },
    { ...sale, cents: NaN },
    { ...sale, cents: 1.75 },
    { ...sale, good: "Money" },
    { ...sale, at: "274" },
    { ...sale, at: 276 },
    { ...job, at: null },
  ]) {
    expect(red(invalid as DealAction)).toBe(false);
  }
  expect(players).toEqual(before);
  expect(red(sale)).toBe(true);
  expect(blue({ kind: "accept", id: 1, at: 274 })).toBe(false);
  tickDeals(book, players, 49);
  expect(book.history[0].outcome).toBe("expired");
  expect(blue({ kind: "accept", id: 1, at: 276 })).toBe(false);
  expect(players).toEqual(before);
});

test("a departing author can be repaid in full while the next live founder keeps the venture", () => {
  const { red, blue, act, players, book, wallet } = room();
  expect(red({ kind: "venture", project: "canal", pledge: 40 })).toBe(true);
  expect(act("gold", { kind: "pledge", amount: 20 })).toBe(true);
  expect(blue({ kind: "pledge", amount: 40 })).toBe(true);
  players.red.actor.inventory.circulation.balances.industry = 45;
  releaseDeals(book, players, "red");
  expect(wallet(players.red).Money).toBe(100000);
  expect(book.venture).toMatchObject({ author: "blue", funded: 60 });
  expect(book.venture!.pledges).toEqual({ blue: 40, gold: 20 });
  expect(blue({ kind: "cancelVenture" })).toBe(false);
  expect(wallet(players.blue).Money).toBe(99960);
  expect(wallet(players.gold).Money).toBe(99980);
});

test("a stale pledge neither blocks cancellation nor earns Exchange Hall study for a missing seat", () => {
  const { red, players, book, wallet } = room();
  const start = () => {
    expect(red({ kind: "venture", project: "exchangeHall", pledge: 60 })).toBe(true);
    book.venture!.pledges.green = 80;
    book.venture!.funded += 80;
  };
  start();
  players.red.actor.inventory.circulation.balances.industry = 60;
  expect(red({ kind: "cancelVenture" })).toBe(true);
  expect(wallet(players.red).Money).toBe(100000);
  start();
  expect(red({ kind: "pledge", amount: 60 })).toBe(true);
  expect(players.red.district.academy.points).toBe(15);
  expect(players.blue.district.academy.points).toBe(0);
  releaseDeals(book, players, "red");
  expect(book.venture!.pledges.red).toBeUndefined();
  expect(book.venture).toMatchObject({ until: 24, funded: 200 });
  expect(wallet(players.red).Money).toBe(99880);
});

test("the Exchange Hall awards science points without spending them on the engineering queue", () => {
  const { red, blue, players, novice } = room();
  players.red.actor.progression = structuredClone(novice);
  players.blue.actor.progression = structuredClone(novice);
  trainSeat(players.red, ProgressionNode.Venture, ProgressionNode.ResearchPlan);
  trainSeat(players.blue, ProgressionNode.Venture);
  const academy = players.red.district.academy;
  academy.points = 21;
  academy.plan = ["apprentices", "library"];
  const pledge = { kind: "pledge", amount: 40 } as const;
  expect(red({ kind: "venture", project: "exchangeHall", pledge: 60 })).toBe(true);
  expect(blue(pledge)).toBe(true);
  expect(red(pledge)).toBe(true);
  expect(academy.points).toBe(21);
  expect(blue({ kind: "pledge", amount: 60 })).toBe(true);
  expect(academy).toMatchObject({ points: 36, engineering: 0, tech: [], plan: ["apprentices", "library"] });
  expect(players.red.actor.progression.metrics.Studies).toBe(0);
  expect(players.blue.district.academy.points).toBe(15);
  expect(players.blue.actor.progression.metrics.Studies).toBe(0);
  expect(blue(pledge)).toBe(false);
  expect(players.blue.district.academy.points).toBe(15);
});

test("manuals, books and journal papers can be purchased before prerequisites without granting mastery", () => {
  const { players, blue, red, book, wallet, novice } = room();
  const author = players.red.district.academy;
  const reader = players.blue.district.academy;
  author.tech = ["apprentices", "library", "machining", "switchyard"];
  author.theories = ["physics", "dynamics"];
  author.books = ["switchyard"];
  author.papers = ["dynamics"];
  author.manuals = [ProgressionNode.Metalwork];
  players.blue.actor.progression = novice;
  trainSeat(players.blue, ProgressionNode.Neighbors);
  const previous = structuredClone(players.blue.actor.progression);
  reader.plan = ["machining", "switchyard", "assembly"];
  reader.points = 250;
  const publications: Subject[] = [
    { tree: "skill", id: ProgressionNode.Metalwork },
    { tree: "engineering", id: "switchyard" },
    { tree: "science", id: "dynamics" },
  ];
  let sum = 0;
  for (const subject of publications) {
    const action = { kind: "reference", author: "red", subject } as const;
    expect(red(action)).toBe(false);
    expect(blue(action)).toBe(true);
    expect(blue(action)).toBe(false);
    const fee = referencePrice(subject);
    sum += fee;
    expect(players.red.district.ledger[0]).toMatchObject({ kind: "royalties", amount: fee });
    expect(players.blue.district.ledger[0]).toMatchObject({ kind: "tuition", amount: -fee });
    expect(book.history[0]).toMatchObject({
      side: "reference",
      author: "red",
      other: "blue",
      subject,
      paid: 100 * fee,
    });
  }
  expect(wallet(players.red).Money).toBe(100000 + sum);
  expect(wallet(players.blue).Money).toBe(100000 - sum);
  expect(reader.references).toEqual({
    skill: [ProgressionNode.Metalwork],
    engineering: ["switchyard"],
    science: ["dynamics"],
  });
  expect(reader).toMatchObject({
    points: 250,
    tech: [],
    theories: [],
    plan: ["machining", "switchyard", "assembly"],
    books: [],
    manuals: [],
    papers: [],
  });
  expect(players.blue.actor.progression).toEqual(previous);
  expect(author.books).toEqual(["switchyard"]);
  expect(book.history).toHaveLength(3);
});

test("buyers need trade relations, a real offering, a new subject and enough cash", () => {
  const { players, blue, book, wallet, novice } = room();
  const action = { kind: "reference", author: "red", subject: { tree: "engineering", id: "library" } } as const;
  const reader = players.blue.district.academy;
  const seller = players.red.district.academy;
  seller.tech = ["apprentices", "library"];
  expect(blue(action)).toBe(false);
  seller.books = ["library"];
  expect(blue({ ...action, author: "green" })).toBe(false);
  for (const subject of [
    null,
    {},
    "library",
    { tree: "skill", id: "library" },
    { tree: "science", id: "constructor" },
    { tree: "skill", id: "Handwork" },
  ])
    expect(blue({ ...action, subject } as DealAction)).toBe(false);
  seller.tech = [];
  expect(blue(action)).toBe(false);
  seller.tech = ["apprentices", "library"];
  reader.tech = ["apprentices", "library"];
  expect(blue(action)).toBe(false);
  reader.tech = [];
  wallet(players.blue).Money = 79.99;
  expect(blue(action)).toBe(false);
  wallet(players.blue).Money = 80;
  players.blue.actor.progression = novice;
  expect(blue(action)).toBe(false);
  expect(book.history).toEqual([]);
  expect(wallet(players.blue).Money).toBe(80);
  trainSeat(players.blue, ProgressionNode.Neighbors);
  expect(blue(action)).toBe(true);
  expect(wallet(players.blue).Money).toBe(0);
});

test("teaching, mentoring and tutoring require a present qualified instructor, independently of publication", () => {
  const world = openWorld(null, "May", 17)!;
  expect(joinWorld(world, "blue", "Kai")).toBe(true);
  const buyer = () => viewWorld(world, "blue");
  const author = () => viewWorld(world, "red").player;
  trainSeat(author(), ProgressionNode.Metalwork);
  trainSeat(buyer().player, ProgressionNode.Neighbors);
  buyer().player.actor.inventory.resources.Money = 1000;
  author().actor.inventory.circulation.balances.bank -= 1000;
  const both: Seat[] = ["red", "blue"];
  const purchase = (kind: "reference" | "lesson", subject: Subject, online: Seat[]) =>
    simulateWorld(world, 0, "blue", { kind: "deal", action: { kind, author: "red", subject } }, online);
  const physics = { tree: "science", id: "physics" } as const;
  const engineering = { tree: "engineering", id: "machining" } as const;
  const skills = { tree: "skill", id: ProgressionNode.Metalwork } as const;
  expect(purchase("lesson", skills, both)).toBe(false);
  expect(buyer().peers[0].catalog.lesson).toBeNull();
  trainSeat(author(), ProgressionNode.Teaching);
  expect(purchase("lesson", physics, both)).toBe(false);
  author().district.academy.theories = ["physics"];
  author().district.academy.tech = ["machining"];
  expect(purchase("lesson", physics, ["blue"])).toBe(false);
  expect(buyer().peers[0].catalog.lesson).toBeNull();
  expect(purchase("lesson", { tree: "skill", id: ProgressionNode.Handwork }, both)).toBe(false);
  const publishing = { tree: "skill", id: ProgressionNode.Publishing } as const;
  const subjects = [skills, publishing, engineering, physics];
  for (const subject of subjects) {
    expect(purchase("reference", subject, both)).toBe(false);
    expect(purchase("lesson", subject, both)).toBe(true);
    expect(purchase("lesson", subject, both)).toBe(false);
    expect(buyer().contracts.history[0]).toMatchObject({
      side: "lesson",
      subject,
      paid: referencePrice(subject) * 200,
    });
  }
  const learned = {
    skill: [ProgressionNode.Metalwork, ProgressionNode.Publishing],
    engineering: ["machining"],
    science: ["physics"],
  };
  expect(buyer().peers[0].catalog.lesson?.engineering).toEqual(["machining"]);
  expect(buyer().player.district.academy).toMatchObject({
    lessons: learned,
    references: { skill: [], engineering: [], science: [] },
    tech: [],
    theories: [],
  });
  expect(buyer().player.actor.progression.completed).not.toContain(ProgressionNode.Metalwork);
  author().district.academy.papers = ["physics"];
  expect(purchase("reference", physics, ["blue"])).toBe(true);
  const charges = subjects.reduce((n, subject) => n + 2 * referencePrice(subject), referencePrice(physics));
  expect(author().actor.inventory.resources.Money).toBe(charges);
  expect(buyer().player.actor.inventory.resources.Money).toBe(1000 - charges);
  simulateWorld(world, cycleMs, "blue", null, both);
  expect(buyer().player.district.academy.lessons).toEqual(learned);
  expect(buyer().player.district.academy.references.science).toEqual(["physics"]);
});
