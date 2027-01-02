import { studyGain } from "../economy/campaign";
import { createInventory } from "../economy/inventory";
import { goods, plans, type DistrictSnapshot, type Good } from "../economy/district";
import {
  addSubject,
  hasSubject,
  hasTechnology,
  referencePrice,
  validSubject,
  validTeachingSubject,
  type Subject,
} from "../economy/knowledge";
import { ProgressionMetric as M, ProgressionNode } from "../progression/data";
import { recordActivity } from "../progression/interface";
import { forecast } from "../economy/weather";
import {
  cartDuration,
  railTerminals,
  binLimit,
  freightJourney,
  railEnabled,
  railLink,
  warehouseLimit,
} from "../economy/logistics";
import { landAt } from "../economy/terrain";
import { validCell, worldDistance } from "../economy/world";
import type { GameSnapshot } from "../routes/game/createGame";
import { seats, type Seat } from "./seats";

type Players = Partial<Record<Seat, GameSnapshot>>;
type Trip = DistrictSnapshot["network"]["trips"][number];
type Shop = DistrictSnapshot["network"]["shops"][number];
export const sides = ["hire", "sale", "buy"] as const;
type Side = (typeof sides)[number];
type Terms = { side: Side; at: number | null; good: Good; units: number; cents: number };
type Bid = { id: number; seat: Seat; at: number | null; cents: number };
type Cause = "idle" | "crew" | "cash" | "goods" | "storage" | "shipping" | "paused";
type Listing = Terms & {
  id: number;
  author: Seat;
  other: Seat | null;
  there: number | null;
  bids: Bid[];
  until: number;
  sent: number;
  paid: number;
  cause: Cause;
};
export const ventureKinds = ["canal", "exchangeHall", "powerLine"] as const;
export type VentureKind = (typeof ventureKinds)[number];
export const targets = { canal: 120, exchangeHall: 200, powerLine: 160 };
export const pledges = [20, 40, 60] as const;
type Pledge = (typeof pledges)[number];
type JointVenture = {
  project: VentureKind;
  author: Seat;
  funded: number;
  pledges: Partial<Record<Seat, number>>;
  until: number | null;
};
type DispatchNote = { seat: Seat; cycle: number; text: string };
type Outcome = "complete" | "canceled" | "expired" | "default" | "removed";
type Exchange = "reference" | "lesson";
type Receipt = Pick<Listing, "id" | "author" | "other" | "sent" | "paid"> &
  (
    | (Pick<Listing, "side" | "good" | "at" | "there"> & { outcome: Outcome })
    | { side: "venture"; project: VentureKind; outcome: "complete" }
    | { side: Exchange; subject: Subject; outcome: "complete" }
  );
type Leg = { kind: "contract" | "transfer" | "rail"; path: number[]; duration: number };
type Load = { deal: number; buyer: Seat; at: number | null; trip: Trip & Pick<Leg, "kind">; onward?: Leg[] };
export const arrival = (load: Load) =>
  load.trip.due + (load.onward?.reduce((sum, stage) => sum + stage.duration, 0) ?? 0);
export type DealAction =
  | { kind: "venture"; project: VentureKind; pledge: Pledge }
  | { kind: "pledge"; amount: Pledge }
  | { kind: "cancelVenture" }
  | { kind: "note"; text: string }
  | { kind: Exchange; author: Seat; subject: Subject }
  | ({ kind: "post" } & Terms)
  | { kind: "cancel" | "withdraw"; id: number }
  | { kind: "accept"; id: number; at: number | null }
  | { kind: "bid"; id: number; at: number | null; cents: number }
  | { kind: "award"; id: number; bid: number };
export const newContracts = () => ({
  venture: null as JointVenture | null,
  notes: [] as DispatchNote[],
  next: 1,
  cycle: 0,
  offers: [] as Listing[],
  loads: [] as Load[],
  history: [] as Receipt[],
});
export type ContractsState = ReturnType<typeof newContracts>;
export const dealTraffic = (book: ContractsState) => book.loads.map((l) => l.trip);
export const isEmployed = (book: ContractsState, seat: Seat) =>
  book.offers.some((o) => o.side === "hire" && o.other === seat);
const shopAt = (p: GameSnapshot, at: number | null) => (at === null ? null : p.district.network.shops[at]);
const reserve = (s: Shop) => (s.partner ??= { hire: 0, cents: 0, earned: 0, outbound: 0, imports: {} });
const cash = (p: GameSnapshot) => Math.floor(p.actor.inventory.resources.Money * 100 + 1e-7);
const stock = (p: GameSnapshot) => p.actor.inventory.resources;
export const centsOK = (cents: number) => Number.isSafeInteger(cents) && cents >= 1 && cents <= 1_000_000;
export const unitsOK = (units: number) => Number.isSafeInteger(units) && units >= 1 && units <= 240;
const opposite = (side: Side) => (side === "sale" ? "buy" : "sale");
const withinLimit = (book: ContractsState, seat: Seat) =>
  book.offers.filter((o) => o.author === seat || o.other === seat).length < 8;
const floor = (p: GameSnapshot) =>
  100 + p.district.council.code.wages * 20 + (p.district.council.laborMarket?.projects.labor ?? 0) * 5;

export function eligibleEndpoint(d: DistrictSnapshot, side: Side, at: number | null, good: Good, id: number) {
  if (at === null) return side !== "hire";
  if (!validCell(at)) return false;
  const shop = d.network.shops[at],
    plot = d.plots[at];
  if (!shop || !plot || plot.paused) return false;
  const plan = plans[plot.kind],
    binding = shop.partner;
  if (side === "hire") return shop.shift === "vacant" && (!binding?.hire || binding.hire === id);
  if (side === "sale")
    return (
      plan.output === good &&
      (!binding?.outbound || binding.outbound === id) &&
      !d.network.lines.some((l) => l.from === at)
    );
  return (
    !!plan.inputs[good] &&
    (!binding?.imports[good] || binding.imports[good] === id) &&
    !d.network.lines.some((l) => l.to === at && l.good === good)
  );
}
type Plots = DistrictSnapshot["plots"];
const depot = (plots: Plots, site: number | null, peer: number | null) => {
  if (site !== null) return site;
  let best = 280;
  for (const [key, plot] of Object.entries(plots)) {
    if (plot.kind === "depot" && !plot.paused && worldDistance(+key, peer!) < worldDistance(best, peer!)) best = +key;
  }
  return best;
};
export function connection(source: Plots, from: number | null, target: Plots, to: number | null, terminal: number) {
  const start = depot(source, from, to),
    end = depot(target, to, from);
  return { start, end, rail: railLink(start, end, railTerminals({ ...source, ...target }), terminal) };
}
function itinerary(
  players: Players,
  seller: GameSnapshot,
  buyer: GameSnapshot,
  from: number | null,
  to: number | null,
) {
  const { start, end, rail } = connection(
    seller.district.plots,
    from,
    buyer.district.plots,
    to,
    seller.district.metro.wonders.transcontinental,
  );
  const streets = new Set(Object.values(players).flatMap((p) => p.district.roads));
  const rapid = hasTechnology(seller.district.academy, "trucking");
  const snow = forecast(seller.settings.seed, seller.district.cycle, seller.district.campaign.mode).sky === "snow";
  const plots = { ...seller.district.plots, ...buyer.district.plots };
  const truck = (a: number, b: number, kind: "transfer" | "contract"): Leg => {
    const route = freightJourney(a, b, streets, (i) => landAt(seller.settings.seed, i));
    return {
      kind,
      path: route.path,
      duration: cartDuration(route, plots, rapid, snow, seller.district.council.activeCharter === "transitAct"),
    };
  };
  if (!rail) return [truck(start, end, "contract")];
  if (!railEnabled(seller.district) && !railEnabled(buyer.district)) return null;
  const legs: Leg[] = [];
  if (start !== rail.start) legs.push(truck(start, rail.start, "transfer"));
  legs.push({ kind: "rail", path: [rail.start, rail.end], duration: rail.cycles });
  if (rail.end !== end) legs.push(truck(rail.end, end, "contract"));
  return legs;
}
function capacity(p: GameSnapshot) {
  const active = Object.values(p.district.plots).filter((site) => !site.paused);
  return warehouseLimit(
    p.district,
    active.filter((p) => p.kind === "depot").length,
    active.filter((p) => p.kind === "vault").length,
  );
}
function room(book: ContractsState, seat: Seat, p: GameSnapshot, at: number | null, good: Good) {
  const d = p.district;
  const inbound = book.loads.reduce(
    (n, l) => n + (l.buyer === seat && l.at === at && l.trip.good === good ? l.trip.units : 0),
    0,
  );
  if (at === null) return Math.floor(capacity(p) - stock(p)[good]) - inbound;
  const inTown = d.network.trips.reduce((n, t) => n + (t.destination === at && t.good === good ? t.units : 0), 0);
  return binLimit - (d.network.shops[at].input[good] ?? 0) - inbound - inTown;
}
function entry(
  p: GameSnapshot,
  kind: "wages" | "order" | "sale" | "purchase" | "tuition" | "royalties",
  amount: number,
) {
  const d = p.district;
  d.ledger = [{ kind, amount, cycle: d.cycle }, ...d.ledger.slice(0, 29)];
  if (amount > 0) d.earned += amount;
}
function pay(seller: GameSnapshot, buyer: GameSnapshot, o: Listing, units: number) {
  const cents = units * o.cents;
  stock(buyer).Money = Math.max(0, stock(buyer).Money - cents / 100);
  stock(seller).Money += cents / 100;
  entry(seller, "sale", cents / 100);
  entry(buyer, "purchase", -cents / 100);
  o.sent += units;
  o.paid += cents;
}
function credit(player: GameSnapshot, metric: M) {
  const p = player.actor.progression;
  p.metrics = recordActivity(p.metrics, metric, 1);
}
function study(player: GameSnapshot, amount: number) {
  player.district.academy.points += studyGain(player.district, amount);
}
function payroll(employer: GameSnapshot, worker: GameSnapshot, o: Listing) {
  const binding = shopAt(employer, o.at)?.partner;
  if (!binding || binding.hire !== o.id || !binding.earned) return;
  // The employer's logistics already debited the actual wage for this batch.
  const earned = binding.earned / 100;
  stock(worker).Money += earned;
  worker.district.work.income += earned;
  worker.district.work.shifts.freight++;
  credit(worker, M.Handwork);
  credit(worker, M.FreightShifts);
  worker.district.academy.engineering++;
  if (hasTechnology(worker.district.academy, "apprentices")) study(worker, 2);
  entry(employer, "wages", -earned);
  entry(worker, "order", earned);
  o.paid += binding.earned;
  o.sent++;
  binding.earned = 0;
}
function release(p: GameSnapshot, at: number | null, id: number, good: Good) {
  const shop = shopAt(p, at),
    b = shop?.partner;
  if (!shop || !b) return;
  if (b.hire === id) {
    if (b.cents) {
      if (shop.shift !== "machine") shop.shift = "vacant";
      shop.until = 0;
      const n = p.district.network;
      n.trips = n.trips.filter((t) => t.good || t.destination !== at);
    }
    b.hire = b.cents = b.earned = 0;
  }
  if (b.outbound === id) b.outbound = 0;
  if (b.imports[good] === id) delete b.imports[good];
  if (!b.hire && !b.outbound && !Object.keys(b.imports).length) delete shop.partner;
}
function record(book: ContractsState, receipt: Receipt) {
  book.history.unshift(receipt);
  book.history.length = Math.min(16, book.history.length);
}
function close(book: ContractsState, players: Players, o: Listing, outcome: Outcome) {
  const a = players[o.author],
    b = o.other && players[o.other];
  if (o.side === "hire" && a && b) payroll(a, b, o);
  if (a) release(a, o.at, o.id, o.good);
  if (b) release(b, o.there, o.id, o.good);
  book.offers.splice(book.offers.indexOf(o), 1);
  const { id, side, author, other, at, there, good, sent, paid } = o;
  record(book, { id, side, author, other, at, there, good, sent, paid, outcome });
}
function parties(o: Listing, other: Seat, there: number | null) {
  return o.side === "sale"
    ? { seller: o.author, from: o.at, buyer: other, to: there }
    : { seller: other, from: there, buyer: o.author, to: o.at };
}
function sign(book: ContractsState, players: Players, o: Listing, bid: Omit<Bid, "id">, cycle: number, bind: boolean) {
  const { seat, at, cents } = bid,
    a = players[o.author],
    b = players[seat];
  if (!a || !b || o.author === seat || o.other || !withinLimit(book, seat) || !centsOK(cents)) return false;
  if (!eligibleEndpoint(a.district, o.side, o.at, o.good, o.id)) return false;
  let immediate = false;
  if (o.side === "hire") {
    const shop = shopAt(a, o.at);
    if (
      !shop ||
      shop.partner?.hire !== o.id ||
      at !== null ||
      isEmployed(book, seat) ||
      cents < floor(a) ||
      cash(a) < cents
    )
      return false;
    if (!bind) return true;
    shop.partner.cents = cents;
    shop.shift = "home";
    shop.until = 0;
    b.district.work.duty = null;
  } else {
    if (!eligibleEndpoint(b.district, opposite(o.side), at, o.good, o.id)) return false;
    const { seller, from, buyer, to } = parties(o, seat, at);
    const supply = players[seller]!,
      demand = players[buyer]!;
    immediate = from === null && to === null;
    if (cash(demand) < cents * (immediate ? o.units : 1)) return false;
    if (immediate) {
      if (stock(supply)[o.good] < o.units || room(book, buyer, demand, to, o.good) < o.units) return false;
    } else if (!itinerary(players, supply, demand, from, to)) return false;
    if (!bind) return true;
    if (from !== null) reserve(shopAt(supply, from)!).outbound = o.id;
    if (to !== null) reserve(shopAt(demand, to)!).imports[o.good] = o.id;
    if (immediate) {
      stock(supply)[o.good] -= o.units;
      stock(demand)[o.good] += o.units;
      o.cents = cents;
      pay(supply, demand, o, o.units);
    }
  }
  Object.assign(o, {
    other: seat,
    there: at,
    cents,
    until: cycle + 24,
    bids: [],
    cause: o.side === "hire" ? "crew" : "idle",
  });
  if (immediate) close(book, players, o, "complete");
  return true;
}
// Snapshot players share a treasury, but JSON round trips break object identity.
// Settle once and publish only the public accounts changed by the transfer.
function venturePayment(players: Players, seat: Seat, amount: number) {
  const payer = players[seat]!;
  const inventory = createInventory();
  inventory.restore(payer.actor.inventory);
  if (!inventory.transferCash("industry", -amount)) return false;
  payer.actor.inventory.resources = inventory.resources();
  const { balances, history } = inventory.circulation.state();
  for (const p of Object.values(players)) Object.assign(p.actor.inventory.circulation, { balances, history });
  return true;
}
function refund(players: Players, v: JointVenture) {
  const founders = seats.filter((s) => players[s] && v.pledges[s]);
  const owed = founders.reduce((sum, s) => sum + v.pledges[s]!, 0);
  const industry = players[founders[0]]?.actor.inventory.circulation.balances.industry ?? 0;
  if (industry < owed) return false;
  for (const s of founders) venturePayment(players, s, -v.pledges[s]!);
  return true;
}
function contribute(
  book: ContractsState,
  players: Players,
  seat: Seat,
  v: JointVenture,
  pledge: Pledge,
  cycle: number,
) {
  if (v.until || !pledges.includes(pledge)) return false;
  const amount = Math.min(pledge, targets[v.project] - v.funded);
  if (!venturePayment(players, seat, amount)) return false;
  book.venture = v;
  v.pledges[seat] = (v.pledges[seat] ?? 0) + amount;
  v.funded += amount;
  if (v.funded === targets[v.project]) {
    v.until = cycle + 24;
    if (v.project === "exchangeHall") for (const s of seats) if (v.pledges[s] && players[s]) study(players[s], 15);
    record(book, {
      id: book.next++,
      side: "venture",
      author: v.author,
      other: null,
      project: v.project,
      sent: 1,
      paid: v.funded * 100,
      outcome: "complete",
    });
  }
  return true;
}
function mastery(p: GameSnapshot) {
  const { tech, theories } = p.district.academy;
  return { skill: p.actor.progression.completed, engineering: tech, science: theories };
}
export function knowledgeCatalog(p: GameSnapshot, online: boolean) {
  const { manuals, books, papers } = p.district.academy;
  const known = mastery(p);
  return {
    reference: { skill: manuals, engineering: books, science: papers },
    lesson:
      online && known.skill.includes(ProgressionNode.Teaching)
        ? { ...known, skill: known.skill.filter((id) => validTeachingSubject({ tree: "skill", id })) }
        : null,
  };
}
export const exchangeFee = (kind: Exchange, subject: Subject) => referencePrice(subject) * (kind === "lesson" ? 2 : 1);
export function deal(
  book: ContractsState,
  players: Players,
  seat: Seat,
  action: DealAction,
  cycle: number,
  connected: Seat[],
): boolean {
  const actor = players[seat];
  if (
    !Object.hasOwn(players, seat) ||
    !actor ||
    !action ||
    typeof action !== "object" ||
    Object.getPrototypeOf(action) !== Object.prototype
  )
    return false;
  const trained = (skill: ProgressionNode) => actor.actor.progression.completed.includes(skill);
  if (!trained(ProgressionNode.Neighbors)) return false;
  if ((action.kind === "venture" || action.kind === "pledge") && !trained(ProgressionNode.Venture)) return false;
  if (action.kind === "note") {
    if (typeof action.text !== "string" || /\p{Cc}/u.test(action.text)) return false;
    const text = action.text.trim();
    if (!text || text.length > 120) return false;
    book.notes = [{ seat, cycle, text }, ...book.notes.slice(0, 11)];
    return true;
  }
  if (action.kind === "venture") {
    if (book.venture || !ventureKinds.includes(action.project)) return false;
    return contribute(
      book,
      players,
      seat,
      { project: action.project, author: seat, pledges: {}, funded: 0, until: null },
      action.pledge,
      cycle,
    );
  }
  if (action.kind === "pledge")
    return !!book.venture && contribute(book, players, seat, book.venture, action.amount, cycle);
  if (action.kind === "cancelVenture") {
    const v = book.venture;
    if (!v || v.author !== seat || v.until || !refund(players, v)) return false;
    book.venture = null;
    return true;
  }
  if ("subject" in action) {
    const { kind, author, subject } = action;
    if (kind !== "reference" && kind !== "lesson") return false;
    if (!seats.includes(author) || seat === author) return false;
    if (!(kind === "lesson" ? validTeachingSubject(subject) : validSubject(subject))) return false;
    const seller = players[author];
    if (!seller || !hasSubject(mastery(seller), subject)) return false;
    const offer = knowledgeCatalog(seller, connected.includes(author))[kind];
    if (!offer || !hasSubject(offer, subject)) return false;
    const a = actor.district.academy;
    const shelf = kind === "lesson" ? "lessons" : "references";
    if (hasSubject(mastery(actor), subject) || hasSubject(a[shelf], subject)) return false;
    const fee = exchangeFee(kind, subject);
    if (cash(actor) < fee * 100) return false;
    stock(actor).Money = Math.max(0, stock(actor).Money - fee);
    stock(seller).Money += fee;
    entry(actor, "tuition", -fee);
    entry(seller, "royalties", fee);
    a[shelf] = addSubject(a[shelf], subject);
    record(book, {
      id: book.next++,
      side: kind,
      author,
      other: seat,
      subject,
      sent: 1,
      paid: fee * 100,
      outcome: "complete",
    });
    return true;
  }
  if (action.kind === "post") {
    const { side, good, units, at, cents } = action;
    if (
      !sides.includes(side) ||
      !goods.includes(good) ||
      !unitsOK(units) ||
      !centsOK(cents) ||
      !withinLimit(book, seat)
    )
      return false;
    if (side === "hire" && !trained(ProgressionNode.Staffing)) return false;
    if (!eligibleEndpoint(actor.district, side, at, good, 0)) return false;
    if (
      side === "hire" &&
      (plans[actor.district.plots[at!].kind].output !== good || cents < floor(actor) || cash(actor) < cents)
    )
      return false;
    if (side === "sale" && at === null && stock(actor)[good] < units) return false;
    if (side === "buy" && cash(actor) < cents) return false;
    if (
      book.offers.some(
        (o) => o.author === seat && o.other === null && o.at === at && o.side === side && o.good === good,
      )
    )
      return false;
    const id = book.next++;
    if (side === "hire") reserve(shopAt(actor, at)!).hire = id;
    book.offers.push({
      side,
      at,
      good,
      units,
      cents,
      id,
      author: seat,
      other: null,
      there: null,
      bids: [],
      until: cycle + 48,
      sent: 0,
      paid: 0,
      cause: "idle",
    });
    return true;
  }
  const o = book.offers.find((x) => x.id === action.id);
  if (!o) return false;
  if (action.kind === "cancel") {
    if (o.author !== seat && o.other !== seat) return false;
    close(book, players, o, "canceled");
    return true;
  }
  if (o.other || o.until <= cycle) return false;
  if (action.kind === "award") {
    const bid = o.bids.find((b) => b.id === action.bid);
    return o.author === seat && !!bid && sign(book, players, o, bid, cycle, true);
  }
  if (o.author === seat || (o.side === "hire" && !trained(ProgressionNode.Handwork))) return false;
  if (action.kind === "withdraw") {
    const index = o.bids.findIndex((b) => b.seat === seat);
    if (index < 0) return false;
    o.bids.splice(index, 1);
    return true;
  }
  if (action.kind === "accept") return sign(book, players, o, { seat, at: action.at, cents: o.cents }, cycle, true);
  if (action.kind !== "bid") return false;
  const bid = { seat, at: action.at, cents: action.cents };
  if (o.bids.some((b) => b.seat === seat && b.at === bid.at && b.cents === bid.cents)) return false;
  if (!sign(book, players, o, bid, cycle, false)) return false;
  o.bids = o.bids.filter((b) => b.seat !== seat);
  o.bids.push({ ...bid, id: book.next++ });
  return true;
}

// A load belongs to its buyer from the instant it is paid for. Cancellation
// stops future loading. A demolished destination sends paid freight to stock.
function unload(book: ContractsState, players: Players, cycle: number) {
  const pending: Load[] = [];
  for (const load of book.loads) {
    const { trip, buyer } = load,
      p = players[buyer];
    if (!p) continue;
    // Keep ownership and the booked itinerary even if the supplier leaves.
    while (load.onward?.length && trip.due <= cycle) {
      const { kind, path, duration } = load.onward.shift()!;
      Object.assign(trip, { kind, path, start: trip.due, due: trip.due + duration });
    }
    if (trip.due > cycle) {
      pending.push(load);
      continue;
    }
    const good = trip.good!,
      plot = load.at === null ? null : p.district.plots[load.at];
    const shop = plot && plans[plot.kind].inputs[good] ? shopAt(p, load.at) : null;
    if (!shop) load.at = null;
    const space = shop ? binLimit - (shop.input[good] ?? 0) : Math.floor(capacity(p) - stock(p)[good]);
    const units = Math.max(0, Math.min(trip.units, space));
    if (shop) shop.input[good] = (shop.input[good] ?? 0) + units;
    else stock(p)[good] += units;
    p.district.network.hauled += units;
    trip.units -= units;
    if (trip.units) pending.push(load);
  }
  book.loads = pending;
}
function dispatch(book: ContractsState, players: Players, o: Listing, cycle: number) {
  const { seller, from, buyer, to } = parties(o, o.other!, o.there);
  const source = players[seller]!,
    target = players[buyer]!,
    good = o.good;
  const shop = shopAt(source, from),
    client = shopAt(target, to);
  if ((from !== null && shop?.partner?.outbound !== o.id) || (to !== null && client?.partner?.imports[good] !== o.id))
    return close(book, players, o, "removed");
  if ((from !== null && source.district.plots[from].paused) || (to !== null && target.district.plots[to].paused)) {
    o.cause = "paused";
    return;
  }
  if (book.loads.filter((l) => l.buyer === buyer).length >= 24) {
    o.cause = "storage";
    return;
  }
  const route = itinerary(players, source, target, from, to);
  if (!route) return close(book, players, o, "removed");
  const available = shop ? shop.output : Math.floor(stock(source)[good]);
  const money = Math.floor(cash(target) / o.cents),
    space = room(book, buyer, target, to, good);
  const units = Math.min(6, o.units - o.sent, available, money, space);
  if (units <= 0) {
    o.cause = money < 1 ? "cash" : space < 1 ? "storage" : "goods";
    return;
  }
  if (shop) shop.output -= units;
  else stock(source)[good] -= units;
  pay(source, target, o, units);
  target.district.network.purchases += units;
  const [{ kind, path, duration }, ...onward] = route;
  const load: Load = {
    deal: o.id,
    buyer,
    at: to,
    trip: { kind, path, express: false, start: cycle, due: cycle + duration, units, good, destination: to },
  };
  if (onward.length) load.onward = onward;
  book.loads.push(load);
  o.until = arrival(load) + 24;
  o.cause = "shipping";
  if (o.sent === o.units) close(book, players, o, "complete");
}
export function tickDeals(book: ContractsState, players: Players, cycle: number) {
  if (cycle <= book.cycle) return;
  book.cycle = cycle;
  if (book.venture?.until && cycle >= book.venture.until) book.venture = null;
  unload(book, players, cycle);
  for (const o of [...book.offers]) {
    const a = players[o.author],
      b = o.other && players[o.other];
    if (!a || (o.other && !b)) {
      close(book, players, o, "removed");
      continue;
    }
    const shop = shopAt(a, o.at);
    if (o.side === "hire" && shop?.partner?.hire !== o.id) {
      close(book, players, o, "removed");
      continue;
    }
    if (!b) {
      if (cycle >= o.until) close(book, players, o, "expired");
      else if (o.at !== null && !shop) close(book, players, o, "removed");
      continue;
    }
    if (o.side === "hire") {
      const before = o.sent;
      payroll(a, b, o);
      if (o.sent >= o.units) {
        close(book, players, o, "complete");
        continue;
      }
      if (o.sent > before) o.until = cycle + 24;
      const onDuty = shop!.shift === "working";
      o.cause = a.district.plots[o.at!].paused
        ? "paused"
        : !onDuty
          ? "crew"
          : cash(a) < Math.max(floor(a), o.cents)
            ? "cash"
            : o.sent === before
              ? "goods"
              : "idle";
    }
    if (cycle >= o.until) {
      close(book, players, o, "default");
      continue;
    }
    if (o.side !== "hire") dispatch(book, players, o, cycle);
  }
}
export function releaseDeals(book: ContractsState, players: Players, seat: Seat) {
  const v = book.venture;
  if (v && (v.pledges[seat] || v.author === seat)) {
    if (!v.until && v.author === seat && refund(players, v)) {
      book.venture = null;
    } else {
      if (!v.until) {
        // Money already spent by industry still counts toward the target.
        const industry = players[seat]?.actor.inventory.circulation.balances.industry ?? 0;
        const paid = Math.min(v.pledges[seat] ?? 0, Math.floor(industry));
        if (paid > 0 && venturePayment(players, seat, -paid)) v.funded -= paid;
        if (v.author === seat) {
          const next = seats.find((s) => s !== seat && players[s] && v.pledges[s]);
          if (next) v.author = next;
          else book.venture = null;
        }
      }
      delete v.pledges[seat];
    }
  }
  book.notes = book.notes.filter((n) => n.seat !== seat);
  for (const o of [...book.offers]) {
    if (o.author === seat || o.other === seat) close(book, players, o, "removed");
    else o.bids = o.bids.filter((b) => b.seat !== seat);
  }
  // Settle already purchased cargo to the departing actor before their seat
  // can be claimed by anyone else. Trucks sold to another actor remain theirs.
  const departing = players[seat];
  if (departing) for (const l of book.loads) if (l.buyer === seat) stock(departing)[l.trip.good!] += l.trip.units;
  book.loads = book.loads.filter((l) => l.buyer !== seat);
}
