import { batch, createRoot } from "solid-js";
import { afterEach, expect, test } from "vitest";
import { cycleMs } from "../src/economy/district";
import { Resource } from "../src/economy/inventory";
import { Need } from "../src/economy/needs";
import type { Instruction } from "../src/economy/tradeDesk";
import { applyCommand, recordCommands, type Command } from "../src/partners/commands";
import { lunchOrderSize, ProgressionNode, seedKitPrice } from "../src/progression/data";
import { createGame, type Game } from "../src/routes/game/createGame";

const { Government, Management, Engineering, Entrepreneur, Investment, Trading } = ProgressionNode;
const { Food, Money, Medicine, Commodities } = Resource;

const roots = new Set<VoidFunction>();
afterEach(() => {
  for (const dispose of roots) dispose();
  roots.clear();
});

function fresh() {
  const game = createRoot((dispose) => {
    roots.add(dispose);
    return createGame();
  });
  game.settings.setSeed(824);
  game.district.found("classic", "Cam");
  return game;
}

function licensed(...paths: ProgressionNode[]) {
  const game = fresh();
  game.actor.inventory.addResource(Money, 10_000);
  for (const path of paths) game.actor.progression.grant(path);
  return game;
}

function mirror(client: Game) {
  const server = fresh();
  server.restore(structuredClone(client.snapshot()));
  const sent: Command[] = [];
  const stop = recordCommands(client, (command) => sent.push(JSON.parse(JSON.stringify(command))));
  const sync = () => {
    for (const command of sent) expect(applyCommand(server, command), JSON.stringify(command)).toBe(true);
    sent.length = 0;
    expect(server.district.state()).toEqual(client.district.state());
    expect(server.actor.snapshot()).toEqual(client.actor.snapshot());
  };
  return { server, sent, sync, stop };
}

test("qualified online founders can plan a shop, fill its first contract and hire help from an empty wallet", () => {
  const client = fresh();
  const { economy, district } = client;
  [ProgressionNode.Handwork, ProgressionNode.Blueprints, ProgressionNode.Staffing].forEach(client.economy.train);
  const { sent, sync, stop, server } = mirror(client);
  const shifts = Math.ceil(district.cost("farm", "riverside") / economy.office.pay("papers"));
  for (let i = 0; i < shifts; i++) economy.office.shift("papers");
  district.sketch(276, "farm");
  district.construct();
  expect(district.production(276)?.status).toBe("running");
  expect(sent).toHaveLength(shifts + 2);
  sync();

  for (const g of [client, server]) g.district.advance(4 * cycleMs);
  const contract = district.state().contracts[0];
  expect(district.canDispatch(contract)).toBe(true);
  district.dispatch(contract);
  const dispatch = sent[0];
  expect(dispatch).toEqual({ group: "district", method: "dispatch", args: ["orchard:0:0"] });
  sync();
  expect(applyCommand(server, dispatch)).toBe(false);
  district.build(277, "mill");
  district.logistics.employ(277);
  district.logistics.recruit();
  expect(district.logistics.shop(277).shift).toBe("home");
  sync();
  server.district.advance(10 * cycleMs);
  expect(server.district.canDispatch(server.district.state().contracts[0])).toBe(true);
  expect(applyCommand(server, dispatch)).toBe(false);
  stop();
  economy.office.shift("papers");
  expect(sent).toEqual([]);
});

test("handcraft, professions, household supplies and study use the seat's own resources and personal needs", () => {
  const client = licensed(
    Engineering,
    ProgressionNode.Housing,
    ProgressionNode.ResearchPlan,
    Trading,
    ProgressionNode.Duty,
    ProgressionNode.Library,
  );
  const { actor, district, economy } = client;
  actor.inventory.addResource(Food, 12);
  actor.inventory.addResource(Medicine, 1);
  actor.needs.consumeNeed(Need.Food, 80);
  actor.needs.consumeNeed(Need.Health, 70);
  district.restore({ ...district.state(), orientation: 20 });
  const { sent, sync } = mirror(client);
  economy.makeResource(Commodities);
  economy.office.household.move("room");
  economy.routines.run("walk");
  economy.routines.run("read");
  economy.eatFood();
  economy.useMedicine();
  district.fabrication.craft("flour");
  district.fabrication.craft("bread");
  expect(district.fabrication.use("bread", actor.needs)?.length).toBeGreaterThan(0);
  expect(sent.at(-1)).toEqual({ group: "fabrication", method: "use", args: ["bread"] });
  sync();
  district.planResearch("automation");
  economy.office.clock("library");
  actor.progression.scheduler.toggle(ProgressionNode.Journaling);
  expect(actor.progression.scheduler.nodes()).toEqual([ProgressionNode.Journaling]);
  sync();
});

test("ticket edits drop old fills, quotes are recalculated and account commands preserve immediate return values", () => {
  const client = licensed(ProgressionNode.TradeDesk, Management, Investment, ProgressionNode.Retail);
  const { actor, district } = client;
  const { desk } = district.auction;
  const { sync, sent, server } = mirror(client);
  const order: Instruction = {
    give: Money,
    take: Food,
    units: 2,
    limit: 15,
    reserve: 12,
    signal: "always",
    watch: Food,
    threshold: 1,
    repeats: 4,
    interval: 3,
    lifetime: 30,
  };
  expect(desk.spot(order)).toBe(true);
  expect(sent.at(-1)?.args).toEqual([{ give: Money, take: Food, units: 2 }]);
  expect(desk.place(order, null)).toBe(true);
  const placed = district.state().auction.book.orders[0];
  expect(desk.place({ ...placed, repeats: 1 }, placed.id)).toBe(true);
  expect(sent.at(-1)?.args).toEqual([{ ...order, repeats: 1 }, placed.id]);
  expect(actor.account.addMoney(25)).toBe(true);
  district.register("Evergreen");
  district.crew.assign("agent");
  district.bank.save(5);
  district.residents.post(Food, 6);
  sync();
  expect(server.actor.account.portfolio().Money).toBe(25);
  expect(applyCommand(server, { group: "desk", method: "place", args: [placed, placed.id] })).toBe(false);
  desk.cancel(placed.id);
  sync();
});

test("offer and disclosure responses are looked up on the host and a stale choice cannot target a replacement", () => {
  const client = licensed(ProgressionNode.Neighbors, ProgressionNode.Directors);
  const { district, actor } = client;
  actor.inventory.addResource(Food, 12);
  const s = district.state();
  const offer = { borough: "riverside" as const, units: 2, closes: 18, bid: 12, requested: 3 };
  const firm = { ...s.neighbors.firms.riverside, active: true };
  district.restore({
    ...s,
    orientation: 20,
    finance: { ...s.finance, income: 1 },
    neighbors: { ...s.neighbors, offer, firms: { ...s.neighbors.firms, riverside: firm } },
  });
  const { server, sent, sync } = mirror(client);
  district.respond(offer, "supply");
  const response = sent[0];
  // An unlicensed founder sees peer deals, but another founder unlocking
  // a local business cannot open NPC contracts for the whole table.
  const newcomer = fresh();
  newcomer.actor.inventory.addResource(Food, 12);
  newcomer.district.restore({
    ...newcomer.district.state(),
    neighbors: structuredClone(server.district.state().neighbors),
  });
  expect(applyCommand(newcomer, response)).toBe(false);
  expect(newcomer.district.state().neighbors.offer).toEqual(offer);
  district.bank.disclosures.open();
  const file = district.state().finance.bulletin!;
  district.bank.disclosures.answer(file, "trade");
  expect(sent.at(-1)?.args).toEqual(["riverside:6:sealed", "trade"]);
  sync();
  const latest = server.district.state();
  server.district.restore({ ...latest, neighbors: { ...latest.neighbors, offer: { ...offer, closes: 19 } } });
  expect(applyCommand(server, response)).toBe(false);
  expect(server.district.state().neighbors.offer?.closes).toBe(19);
});

test("queue edits replay in order and finishing a scheduled license after reconciliation never emits a second toggle", () => {
  const client = fresh();
  const { progression } = client.actor;
  const { sent, sync, server } = mirror(client);
  progression.advanceFrontier(ProgressionNode.Handwork);
  const queue = progression.scheduler;
  queue.toggle(Trading);
  queue.toggle(ProgressionNode.Crafting);
  queue.scheduleFirst(ProgressionNode.Crafting);
  queue.move(ProgressionNode.Crafting, 1);
  queue.scheduleLast(ProgressionNode.Wholesale);
  queue.toggle(ProgressionNode.Wholesale);
  sync();
  expect(server.actor.progression.scheduler.nodes()).toEqual([ProgressionNode.Crafting]);
  batch(() => {
    for (let i = 0; i < 180; i++) client.economy.office.shift("papers");
  });
  const cash = client.actor.inventory.resources().Money;
  expect(cash).toBeGreaterThanOrEqual(seedKitPrice);
  expect(progression.isComplete(ProgressionNode.Crafting)).toBe(false);
  expect(queue.nodes()).toEqual([ProgressionNode.Crafting]);
  client.economy.apprentice();
  expect(client.actor.inventory.resources().Money).toBeCloseTo(cash - seedKitPrice);
  expect(progression.metrics()).toMatchObject({ SeedKits: 1, LunchOrders: 0, Crafts: 0, Handwork: 180 });
  expect(sent.at(-1)).toEqual({ group: "economy", method: "apprentice", args: [] });
  expect(progression.isComplete(ProgressionNode.Crafting)).toBe(true);
  expect(queue.nodes()).toEqual([]);
  expect(sent.filter((command) => command.group === "scheduler")).toEqual([]);
  sync();
  expect(server.actor.progression.isComplete(ProgressionNode.Crafting)).toBe(true);
});

test("the server prices a lunch order from its own inventory and accepts it only once before learning Handwork", () => {
  const game = fresh();
  const { progression, inventory } = game.actor;
  progression.advanceFrontier(ProgressionNode.Crafting);
  const command = { group: "economy", method: "apprentice", args: [] };
  inventory.addResource(Food, lunchOrderSize - 1);
  expect(applyCommand(game, command)).toBe(false);
  inventory.addResource(Food, lunchOrderSize + 1);
  expect(applyCommand(game, { ...command, args: [1] })).toBe(false);
  expect(applyCommand(game, command)).toBe(true);
  expect(applyCommand(game, command)).toBe(false);
  expect(inventory.resources().Food).toBe(lunchOrderSize);
  expect(progression.metrics()).toMatchObject({ SeedKits: 0, LunchOrders: 1, FoodSales: 0, Meals: 0 });
  expect(progression.getStatus(ProgressionNode.Handwork)).toBe("available");
  progression.advanceFrontier(ProgressionNode.Handwork);
  expect(applyCommand(game, command)).toBe(false);
});

test("only a reply to an earned invitation completes the letter requirement on the client and server", () => {
  const client = licensed(ProgressionNode.Negotiation);
  const { progression } = client.actor;
  progression.scheduler.toggle(Management);
  const { sync, server } = mirror(client);
  const reply = { group: "office", method: "reply", args: [ProgressionNode.Handwork, "cash"] };
  expect(applyCommand(server, reply)).toBe(false);
  for (let i = 0; i < 80; i++) client.economy.office.shift("freight");
  sync();
  expect(progression.metrics()).toMatchObject({ FreightShifts: 80, Letters: 0 });
  expect(progression.isComplete(Management)).toBe(false);
  client.economy.office.reply(ProgressionNode.Handwork, "cash");
  sync();
  expect(applyCommand(server, reply)).toBe(false);
  expect(server.actor.progression.metrics().Letters).toBe(1);
  expect(server.actor.progression.isComplete(Management)).toBe(true);
});

test("a clinic visit resolves the chair's own health and stress once on both sides", () => {
  const client = licensed(ProgressionNode.Services, ProgressionNode.Treasury);
  const { district, actor } = client;
  const { council } = district;
  council.stand("labor");
  const s = district.state();
  district.restore({ ...s, council: { ...s.council, wins: 1, votes: 56 } });
  actor.needs.consumeNeed(Need.Health, 44);
  actor.needs.consumeNeed(Need.Stress, 36);
  const { sync, sent, server } = mirror(client);
  council.commission("health");
  expect(council.enroll("health", "self")).toBe(true);
  actor.needs.fulfillNeed(Need.Health, 25);
  actor.needs.fulfillNeed(Need.Stress, 12);
  expect(sent).toHaveLength(2);
  sync();
  expect(server.district.council.seats("health")).toBe(1);
});

test("public services spend real seats, the first booking grants study only once, and printing requires a mandate", () => {
  const game = licensed(ProgressionNode.Services, ProgressionNode.Treasury);
  const council = game.district.council;
  const send = (method: string, ...args: unknown[]) => applyCommand(game, { group: "council", method, args });
  expect(send("stand", "labor")).toBe(true);
  expect(send("print", 40)).toBe(false);
  const s = game.district.state();
  game.district.restore({ ...s, council: { ...s.council, wins: 1, votes: 56 } });
  const points = game.district.academy().points;
  expect(send("commission", "education")).toBe(true);
  expect(send("enroll", "education", "self")).toBe(true);
  expect(send("enroll", "education", "self")).toBe(false);
  expect(game.district.academy().points).toBe(points + 12);
  expect(council.seats("education")).toBe(1);
  expect(send("print", 40)).toBe(true);
  expect(send("print", 120)).toBe(false);
  expect(council.printed()).toBe(40);
});

test("server refuses locked actions, forged money, unsupported methods and malformed inputs without touching the seat", () => {
  const game = fresh();
  const before = game.snapshot();
  const attempts: [string, string, ...unknown[]][] = [
    ["inventory", "transferCash", "bank", 500],
    ["actor", "restore", before.actor],
    ["__proto__", "constructor"],
    ["district", "constructor"],
    ["district", "found", "builder", "Pat"],
    ["district", "restore", { earned: 999 }],
    ["district", "study", 200],
    ["district", "advance", 100_000],
    ["district", "inherit", 99],
    ["office", "tick"],
    ["office", "shift", "papers"],
    ["economy", "makeResource", "Food"],
    ["economy", "apprentice"],
    ["office", "shift", "freight"],
    ["office", "shift", "papers", 1000],
    ["office", "shift", () => 1],
    ["office", "shift", "__proto__"],
    ["office", "clock", false],
    ["district", "build", 276, "farm"],
    ["district", "pave", 276],
    ["district", "trade", "Food", 1, "purchase"],
    ["routines", "run", "read"],
    ["economy", "makeResource", "Money"],
    ["economy", "makeResource", "Tools"],
    ["economy", "useMedicine"],
    ["economy", "eatFood"],
    ["economy", "tick", 50000],
    ["progression", "addMetric", "Handwork", 10],
    ["progression", "advanceFrontier", "Trading"],
    ["scheduler", "toggle", ProgressionNode.Journaling],
    ["account", "addMoney", 15],
    ["council", "stand", "labor"],
    ["council", "print", 999],
    ["council", "relate", "labor", 100],
    ["bank", "settle", 100],
    ["bank", "save", -80],
    ["logistics", "open", 276],
    ["logistics", "recruit"],
    ["logistics", "relocate", 4, 4],
    ["fabrication", "craft", "flour"],
    ["auction", "tick"],
    ["district", "dispatch", { town: "orchard", reward: 500 }],
    ["progression", "toggle", "constructor"],
    ["account", "restore", {}],
  ];
  for (const [group, method, ...args] of attempts)
    expect(applyCommand(game, { group, method, args }), method).toBe(false);
  expect(game.snapshot()).toEqual(before);
});

test("even unlocked commands cannot inject grant data, bypass service costs, or send impossible cells or tickets", () => {
  const game = licensed(Entrepreneur, Trading, Government, Investment, Engineering);
  const before = game.snapshot();
  const attempts: [string, string, ...unknown[]][] = [
    ["district", "build", Number.NaN, "farm"],
    ["district", "build", 1e15, "farm"],
    ["district", "build", 276, "toString"],
    ["district", "sketch", -1, "road"],
    ["district", "manage", 276, "constructor"],
    ["district", "trade", Food, Infinity, "purchase"],
    ["district", "trade", Food, 1, "route"],
    ["district", "setRoute", Food, { reserve: -1, floor: 2 }],
    ["district", "annex", "riverside"],
    ["district", "supply", 1200],
    ["district", "dispatch", { town: "orchard", cargo: {}, due: 0, reward: 10_000 }],
    ["logistics", "setWage", 276, 3],
    ["district", "planResearch", "constructor"],
    ["district", "specialize", "Science", "owner"],
    ["district", "selectPerk", "__proto__"],
    ["council", "enroll", "health", "self", 24],
    ["council", "move", "immigration", 3],
    ["council", "fund", "constructor"],
    ["council", "print", 4000],
    ["council", "issue", 40],
    ["bank", "save", -5],
    ["bank", "back", "riverside", 100_000],
    ["bank", "shares", "toString", "buy"],
    ["fabrication", "use", "radio"],
    ["fabrication", "install", "bread"],
    ["fabrication", "use", "bread", { needs: {} }],
    ["fabrication", "craft", "__proto__"],
    ["desk", "spot", { give: Food, take: Money, units: 0 }],
    ["desk", "spot", { give: Money, take: Food, units: 1, price: -1 }],
    ["desk", "place", { give: Money, take: Food, units: 2 }, null],
    ["account", "addMoney", 25, "wallet"],
    ["scheduler", "move", "Trading", "up"],
  ];
  for (const [group, method, ...args] of attempts)
    expect(applyCommand(game, { group, method, args }), method).toBe(false);
  expect(game.snapshot()).toEqual(before);
});

test("clock actions, including the Habits auto-shift, never echo back as manual shifts", () => {
  const game = licensed(ProgressionNode.Handwork, ProgressionNode.Habits);
  const sent: Command[] = [];
  const stop = recordCommands(game, (c) => sent.push(c));
  game.economy.tick(cycleMs, () => {});
  expect(game.district.state().work.shifts.papers).toBe(1);
  expect(sent).toEqual([]);
  game.actor.sleep.start(60_000);
  expect(applyCommand(game, { group: "office", method: "shift", args: ["papers"] })).toBe(false);
  stop();
});

test("a broker charter cannot bypass the trading skill or grant cash", () => {
  const client = licensed(ProgressionNode.Charters);
  const { district, actor } = client;
  district.restore({ ...district.state(), deliveries: 2 });
  const { sync, sent, server } = mirror(client);
  const cash = actor.inventory.resources().Money;
  district.choose("broker");
  expect(sent).toHaveLength(1);
  sync();
  expect(server.actor.inventory.resources().Money).toBe(cash);
  expect(server.actor.progression.isComplete(Trading)).toBe(false);
  expect(applyCommand(server, { group: "district", method: "choose", args: ["broker"] })).toBe(false);
  expect(applyCommand(client, { group: "account", method: "addMoney", args: [10] })).toBe(false);
  expect(applyCommand(client, { group: "office", method: "shift", args: ["papers"] })).toBe(true);
  expect(sent).toEqual([]);
});

test("zero-argument click handlers discard UI events and the module restores the original methods", () => {
  const game = licensed(Management, ProgressionNode.Credit);
  const { bank } = game.district;
  game.district.register("Cam & Co.");
  const original = bank.borrow;
  const { sent, sync, stop } = mirror(game);
  Reflect.apply(bank.borrow, undefined, [new Event("click")]);
  expect(sent).toEqual([{ group: "bank", method: "borrow", args: [] }]);
  sync();
  stop();
  expect(bank.borrow).toBe(original);
});
