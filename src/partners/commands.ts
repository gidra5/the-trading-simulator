import { batch } from "solid-js";
import { products } from "../economy/auction";
import { companyBenefits, profitShares, projects, roles } from "../economy/company";
import { blocs, civicCharters, issues, laws, services } from "../economy/council";
import { buildings, charters, goods, shopGear, stockCaps, type Good } from "../economy/district";
import { channels, signatures } from "../economy/editions";
import { items, trades } from "../economy/fabrication";
import {
  directives,
  futures,
  optionKinds,
  policies,
  principals,
  predictionMarkets,
  predictionSides,
} from "../economy/finance";
import { clothes, houses, improvements } from "../economy/household";
import { Resource, resourceValues } from "../economy/inventory";
import { jobs } from "../economy/jobs";
import { branches, opportunities, techs, tracks } from "../economy/knowledge";
import { wageBands } from "../economy/logistics";
import { boroughs, ordinances, wonders } from "../economy/metropolis";
import { Need } from "../economy/needs";
import { staples } from "../economy/residents";
import { routines } from "../economy/routine";
import { signals } from "../economy/tradeDesk";
import { validCell } from "../economy/world";
import { careerPaths, ProgressionNode } from "../progression/data";
import type { Game } from "../routes/game/createGame";
import { applyBroker, brokerMethods } from "./exchange";

export type Command = { group: string; method: string; args: unknown[] };

type Check = (value: unknown) => boolean;
const one =
  (options: readonly unknown[]): Check =>
  (value) =>
    options.includes(value);
const nullable =
  (check: Check): Check =>
  (value) =>
    value === null || check(value);
const flag: Check = (v) => typeof v === "boolean";
const integer =
  (min: number, max: number): Check =>
  (v) =>
    typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;
const price: Check = (v) => typeof v === "number" && v >= 0 && v <= 1_000_000;
const cell: Check = (v) => typeof v === "number" && validCell(v);
const label: Check = (v) => typeof v === "string" && v.length <= 32 && !!v.trim() && !/[\u0000-\u001f\u007f]/.test(v);
const node = one(Object.values(ProgressionNode));
const path = one(careerPaths);
const job = one(jobs);
const good = one(goods);
const area = one(boroughs);
const expansion = one(boroughs.slice(1));
const tech = one(techs);
const bloc = one(blocs);
const item = one(items);
const asset = one(resourceValues);
const id = integer(1, Number.MAX_SAFE_INTEGER);
const ticket = { give: asset, take: asset, units: integer(1, 10) };
const instruction = {
  ...ticket,
  limit: price,
  reserve: price,
  signal: one(signals),
  watch: good,
  threshold: price,
  repeats: integer(1, 50),
  interval: integer(1, 60),
  lifetime: integer(1, 600),
};

type Fields = Record<string, Check>;
const shape =
  (fields: Fields): Check =>
  (value) => {
    if (
      !value ||
      typeof value !== "object" ||
      Object.getPrototypeOf(value) !== Object.prototype ||
      Object.keys(value).length !== Object.keys(fields).length
    )
      return false;
    return Object.entries(fields).every(([k, check]) => Object.hasOwn(value, k) && check(Reflect.get(value, k)));
  };

// An edited instruction can carry UI-only state such as its old expiry, id
// and remaining fills. Only the trader's choices travel to the matcher.
const pick =
  (fields: Fields) =>
  ([record, ...rest]: unknown[]) => [
    Object.fromEntries(Object.keys(fields).map((key) => [key, Reflect.get(record as object, key)])),
    ...rest,
  ];

type Rule = {
  checks: Check[];
  encode?: (args: unknown[]) => unknown[];
  execute?: (...args: never[]) => unknown;
};
type Binding = {
  group: string;
  method: string;
  owner: object;
  encode: (args: unknown[]) => unknown[];
  apply: (args: unknown[]) => boolean;
};

function registry(game: Game) {
  const { district: d, actor, economy } = game;
  const { inventory, progression, needs } = actor;
  const { office } = economy;
  const { state, fabrication, council, bank } = d;
  const skill = progression.isComplete;
  const city = () => skill(ProgressionNode.Entrepreneur);
  const skills = () => office.progress() >= 10;
  const exchange = () =>
    !!state().contracts.length ||
    d.engineer() ||
    d.management() ||
    skill(ProgressionNode.Trading) ||
    d.government() ||
    (skill(ProgressionNode.Handwork) && office.progress() >= 30);
  const bindings = new Map<string, Binding>();
  // The first two orchard orders both have an open deadline. The town's
  // completed deliveries distinguish them even if the truck has returned.
  const contractId = (c: Contract) => c.town + ":" + c.due + ":" + state().relationships[c.town];
  const invoiceId = (i: Invoice) => i.borough + ":" + i.phase + ":" + state().neighbors.firms[i.borough].deals;

  // Only names supplied here can become a method reference. Client keys
  // select a binding, never a property on an actor or a district.
  const register = <T extends object>(
    group: string,
    owner: T,
    rules: Partial<Record<keyof T, Check[] | Rule>>,
    eligible = () => true,
  ) => {
    for (const [method, entry] of Object.entries(rules) as [string, Check[] | Rule][]) {
      const rule: Rule = Array.isArray(entry) ? { checks: entry } : entry;
      const { checks, execute = Reflect.get(owner, method) } = rule;
      if (typeof execute !== "function") throw new Error("Missing game action " + group + "." + method);
      bindings.set(group + "." + method, {
        group,
        method,
        owner,
        // A button can pass its DOM event even to a zero-argument action.
        encode: rule.encode ?? ((args) => args.slice(0, checks.length)),
        apply(args) {
          if (args.length !== checks.length || !checks.every((check, i) => check(args[i])) || !eligible()) return false;
          // The model checks prices, quantities and prerequisites against
          // this seat. A stale UI action that changes nothing is declined.
          const district = state(),
            stock = inventory.resources(),
            circulation = inventory.circulation.state();
          const personal = needs.needs(),
            frontier = progression.frontier(),
            queue = progression.scheduler.nodes();
          batch(() => Reflect.apply(execute, owner, args));
          return (
            district !== state() ||
            stock !== inventory.resources() ||
            circulation !== inventory.circulation.state() ||
            personal !== needs.needs() ||
            frontier !== progression.frontier() ||
            queue !== progression.scheduler.nodes()
          );
        },
      });
    }
  };

  register("office", office, {
    shift: [job],
    clock: [nullable(job)],
    award: [path],
    reply: [path, one(["cash", "partner"])],
  });
  register(
    "household",
    office.household,
    {
      move: [one(houses)],
      enable: [flag],
      refill: [flag],
      drink: [],
      tailor: [one(clothes)],
      improve: [one(improvements)],
    },
    office.household.visible,
  );
  register("routines", economy.routines, { run: [one(routines)] });
  register("economy", economy, {
    eatFood: { checks: [], execute: () => inventory.resources().Food >= 1 && economy.eatFood() },
    useMedicine: { checks: [], execute: () => inventory.resources().Medicine >= 1 && economy.useMedicine() },
    makeResource: [
      (v) => good(v) && (d.engineer() || (v !== Resource.Tools && v !== Resource.Engines && d.unlocked(v as Good))),
    ],
  });
  register(
    "progression",
    progression,
    {
      advanceFrontier: [(v) => node(v) && progression.getStatus(v as ProgressionNode) === "available"],
    },
    skills,
  );
  const pending: Check = (v) => node(v) && !skill(v as ProgressionNode);
  const index: Check = (v) => integer(0, progression.scheduler.nodes().length - 1)(v);
  const scheduled: Check = (v) => node(v) && progression.scheduler.nodes().includes(v as ProgressionNode);
  register(
    "scheduler",
    progression.scheduler,
    {
      toggle: [pending],
      move: [scheduled, one([-1, 1])],
      reorder: [index, index],
      scheduleFirst: [scheduled],
      scheduleLast: [scheduled],
    },
    skills,
  );
  register("district", d, { answerEvent: [one(["a", "b"])] });
  register(
    "district",
    d,
    {
      build: [cell, one(buildings)],
      maintain: [cell],
      setCap: [cell, nullable(one(stockCaps))],
      equip: [cell, nullable(one(shopGear))],
      manage: [cell, one(["pause", "upgrade", "remove"])],
      move: [cell, cell],
      pave: [cell],
      sketch: [cell, one([...buildings, "road"])],
      unplan: [cell],
      discard: [],
      construct: [],
      visit: [area],
      center: [cell],
      bookmark: [cell, nullable(label)],
      annex: [expansion],
      fund: [expansion],
      setOrdinance: [area, nullable(one(ordinances))],
      fundWonder: [one(wonders)],
      setRoute: [good, nullable(shape({ reserve: integer(0, 1_000_000), floor: price }))],
      startFair: [],
      deliverTender: [],
      invest: [],
      choose: {
        checks: [one(charters)],
        execute: (charter: (typeof charters)[number]) => {
          if (state().charter || d.permits() < 2) return;
          const trading = ProgressionNode.Trading;
          if (charter === "broker" && !skill(trading)) {
            if (!skills() || !inventory.addResource(Resource.Money, progression.price(trading).Money!)) return;
            progression.advanceFrontier(trading);
          }
          d.choose(charter);
        },
      },
      dispatch: {
        checks: [contractKey],
        encode: ([contract]) => [contractId(contract as Contract)],
        execute: (key: string) => {
          const contract = state().contracts.find((c) => contractId(c) === key);
          if (contract) d.dispatch(contract);
        },
      },
    },
    city,
  );
  register(
    "district",
    d,
    {
      register: [label],
      hire: [one(roles)],
      toggleBenefit: [one(companyBenefits)],
      setProfitShare: [one(profitShares)],
      bidFor: [one(projects)],
      supply: [],
    },
    () => d.management() || d.permits() >= 4,
  );
  register(
    "district",
    d,
    {
      trade: [good, (n) => integer(1, d.capacity())(n), one(["sale", "purchase"])],
    },
    exchange,
  );
  register(
    "district",
    d,
    {
      specialize: [path, one(tracks)],
      learn: [tech],
      publish: [tech],
      licensePatent: [area, tech],
      fieldTrial: [one(branches)],
      teach: [area],
      selectPerk: [one(opportunities)],
      planResearch: [nullable(tech)],
      tutor: [],
    },
    skills,
  );
  register(
    "district",
    d,
    {
      respond: {
        checks: [contractKey, one(["supply", "give", "pass", "credit"])],
        encode: ([offer, answer]) => [offerId(offer as Offer), answer],
        execute: (key: string, answer: Parameters<typeof d.respond>[1]) => {
          const { offer } = state().neighbors;
          if (offer && offerId(offer) === key) d.respond(offer, answer);
        },
      },
      resolveInvoice: {
        checks: [contractKey, one(["petition", "cash"])],
        encode: ([invoice, answer]) => [invoiceId(invoice as Invoice), answer],
        execute: (key: string, answer: Parameters<typeof d.resolveInvoice>[1]) => {
          const { invoice } = state().neighbors;
          if (invoice && invoiceId(invoice) === key) d.resolveInvoice(invoice, answer);
        },
      },
    },
    () => d.permits() >= 3 || d.investor() || d.management(),
  );
  register("crew", d.crew, { assign: [one(roles)] }, d.management);
  register(
    "logistics",
    d.logistics,
    {
      recruit: [],
      employ: [cell],
      setWage: [cell, one(wageBands)],
      automate: [cell],
      tend: [cell],
      upgradeLine: [cell],
      connect: [cell, nullable(cell)],
    },
    city,
  );
  register("residents", d.residents, { lobby: [bloc] });
  register(
    "residents",
    d.residents,
    {
      post: [one([...staples, "reserve"]), integer(0, 100)],
      relief: [],
      bargain: [],
      settleStrike: [],
      craftRetail: [flag],
    },
    exchange,
  );
  register(
    "fabrication",
    fabrication,
    {
      craft: [item],
      sell: [item],
      deliver: [],
      tune: [],
      assign: [item],
      specialize: [one(trades)],
      install: [(v) => item(v) && !!fabrication.machine(v as (typeof items)[number])],
      use: {
        checks: [(v) => item(v) && !!fabrication.provision(v as (typeof items)[number])],
        execute: (i: Parameters<typeof fabrication.use>[0]) => fabrication.use(i, needs),
      },
    },
    fabrication.unlocked,
  );
  register(
    "editions",
    fabrication.editions,
    {
      launch: [one(signatures), one(channels)],
      markdown: [],
      archive: [],
    },
    fabrication.unlocked,
  );
  register(
    "council",
    council,
    {
      stand: [bloc],
      sign: [bloc],
      fund: [bloc],
      print: [one(issues)],
      setPublicJobs: [integer(0, 6)],
      passCharter: [one(civicCharters)],
      commission: [one(services)],
      move: [one([...laws, "forum"]), one([0, 1, 2])],
      restructure: [],
      bond: [],
      election: [],
      enroll: {
        checks: [one(services), one([...blocs, "self"])],
        execute: (...[kind, recipient]: Parameters<typeof council.enroll>) => {
          if (
            recipient === "self" &&
            kind === "health" &&
            !needs.underflowedNeeds().some((n) => n === Need.Health || n === Need.Stress)
          )
            return;
          if (!council.enroll(kind, recipient) || recipient !== "self") return;
          if (kind === "education") d.study(12);
          else {
            needs.fulfillNeed(Need.Health, 25);
            needs.fulfillNeed(Need.Stress, 12);
          }
        },
      },
    },
    d.government,
  );
  const canAccessMarkets = () => !!state().company.name || d.investor();
  register(
    "bank",
    bank,
    {
      borrow: [],
      buyBond: [],
      list: [],
      save: [one(principals)],
      renew: [flag],
      back: [area, one(principals)],
      vote: [one(policies)],
      shares: [area, one(["buy", "sell"])],
      setDirective: [area, one(directives)],
      buyOption: [area, one(optionKinds)],
      openFuture: [area, one(futures.sides)],
      closeFuture: [id],
      predict: [one(predictionMarkets), one(predictionSides), one(principals)],
    },
    canAccessMarkets,
  );
  register(
    "disclosures",
    bank.disclosures,
    {
      open: [],
      answer: {
        checks: [contractKey, one(["publish", "trade", "confess"])],
        encode: ([bulletin, answer]) => [bulletinId(bulletin as Bulletin), answer],
        execute: (key: string, answer: Parameters<typeof bank.disclosures.answer>[1]) => {
          const { bulletin } = state().finance;
          if (bulletin && bulletinId(bulletin) === key) bank.disclosures.answer(bulletin, answer);
        },
      },
    },
    canAccessMarkets,
  );
  register(
    "auction",
    d.auction,
    {
      list: [one(products), flag, flag],
      close: [],
      swap: [good, good, integer(1, 10)],
    },
    d.auction.desk.enabled,
  );
  const order: Check = (v) => id(v) && state().auction.book.orders.some((o) => o.id === v);
  register(
    "desk",
    d.auction.desk,
    {
      spot: { checks: [shape(ticket)], encode: pick(ticket) },
      place: { checks: [shape(instruction), nullable(order)], encode: pick(instruction) },
      first: [order],
      toggle: [order],
      cancel: [order],
    },
    d.auction.desk.enabled,
  );
  for (const method of brokerMethods) {
    bindings.set("account." + method, {
      group: "account",
      method,
      owner: actor.account,
      encode: (args) => {
        if (method === "cancelActiveOrder") return [(args[0] as { id: number }).id];
        return method === "cancelRecurring" ? [] : args;
      },
      apply: (args) => applyBroker(game, method, args),
    });
  }
  return bindings;
}

// Never accept rewards, cargo, issue prices or risk from the client. A
// replacement offer from the same firm must not inherit an earlier click.
type District = Game["district"];
type Contract = Parameters<District["dispatch"]>[0];
type Offer = Parameters<District["respond"]>[0];
type Invoice = Parameters<District["resolveInvoice"]>[0];
type Bulletin = Parameters<District["bank"]["disclosures"]["answer"]>[0];
const contractKey: Check = (v) => typeof v === "string" && v.length <= 80;
const offerId = (o: Offer) => o.borough + ":" + o.closes + ":" + o.bid;
const bulletinId = (b: Bulletin) => b.borough + ":" + b.release + ":" + b.phase;
const registries = new WeakMap<Game, ReturnType<typeof registry>>();
const replaying = new WeakSet<Game>();

function actions(game: Game) {
  let handlers = registries.get(game);
  if (!handlers) {
    handlers = registry(game);
    registries.set(game, handlers);
  }
  return handlers;
}

export function applyCommand(game: Game, command: Command): boolean {
  if (
    !command ||
    typeof command !== "object" ||
    !Array.isArray(command.args) ||
    typeof command.group !== "string" ||
    typeof command.method !== "string" ||
    command.group.length > 32 ||
    command.method.length > 32 ||
    command.args.length > 5 ||
    game.actor.sleep.sleeping() ||
    game.actor.needs.dead()
  )
    return false;
  const { group, method, args } = command;
  const action = actions(game).get(group + "." + method);
  if (!action || action.group !== group || action.method !== method) return false;
  replaying.add(game);
  try {
    return action.apply(args);
  } finally {
    replaying.delete(game);
  }
}

export function recordCommands(game: Game, emit: (command: Command) => void): () => void {
  const undo: (() => void)[] = [];
  let depth = 0;
  const wrap = (owner: object, method: string, action: Binding | null) => {
    const original = Reflect.get(owner, method);
    const wrapped = function (this: unknown, ...args: unknown[]) {
      if (depth || replaying.has(game)) return Reflect.apply(original, this, args);
      depth++;
      try {
        // A broker license is included in the charter. Map focus effects
        // also run on mount, even when the camera didn't move.
        const broker =
          action?.group === "progression" &&
          args[0] === ProgressionNode.Trading &&
          game.district.state().charter === "broker";
        const stationary =
          action?.group === "district" && method === "center" && args[0] === game.district.state().metro.center;
        // A batched restore can finish a queued license after the outer
        // action returns. The queue then removes the newly completed node.
        const completed =
          action?.group === "scheduler" &&
          method === "toggle" &&
          game.actor.progression.isComplete(args[0] as ProgressionNode);
        // Capture the identity before the action replaces an order or offer.
        const command =
          action && !broker && !stationary && !completed
            ? { group: action.group, method, args: action.encode(args) }
            : null;
        const result = Reflect.apply(original, this, args);
        if (command) emit(command);
        return result;
      } finally {
        depth--;
      }
    };
    Reflect.set(owner, method, wrapped);
    undo.push(() => Reflect.set(owner, method, original));
  };
  // Habits, the skill queue and automatic shifts are resolved by the clock.
  // They must not be sent back as a second player action.
  wrap(game.economy, "tick", null);
  wrap(game, "restore", null);
  for (const action of actions(game).values()) wrap(action.owner, action.method, action);
  return () => {
    for (const restore of undo) restore();
  };
}
