import { storefront, type Storefront } from "../economy/residents";
import { batch, createRoot } from "solid-js";
import { accounts } from "../economy/circulation";
import { cycleMs, goods } from "../economy/district";
import { Resource } from "../economy/inventory";
import { newStory } from "../economy/story";
import { ProgressionNode } from "../progression/data";
import { createGame, type Game, type GameSnapshot } from "../routes/game/createGame";
import { validSave, type SaveFile } from "../routes/game/saveFormat";
import { applyCommand } from "./commands";
import { neighborhood, publicFounder, type WorldAction, type WorldView } from "./common";
import { deal, isEmployed, newContracts, releaseDeals, tickDeals } from "./contracts";
import { advanceExchange, bindBroker, compactExchange, unbindBroker, validOpeningBook } from "./exchange";
import { seats, type Seat } from "./seats";

type World = {
  kind: "world";
  seed: number;
  players: Partial<Record<Seat, GameSnapshot>>;
  contracts: ReturnType<typeof newContracts>;
  chair: Seat | null;
  connected: Seat[];
  chairIdle: number;
  creditor: Seat | null;
  breaks: Partial<Record<Seat, { until: number; comfort: boolean }>>;
};
const founders = (w: World) => seats.filter((s) => w.players[s]);
const active = (w: World, s: Seat) => w.players[s]!;
const peers = (w: World, s: Seat) => founders(w).filter((x) => x !== s);
const cash = (p: GameSnapshot) => p.actor.inventory.resources.Money + Math.max(0, p.actor.account.portfolio.Money);
const others = (w: World, s: Seat) => peers(w, s).reduce((sum, k) => sum + cash(active(w, k)), 0);
function balanced(w: World) {
  const player = active(w, "red");
  const { issued, held } = accounts(
    player.actor.inventory.circulation,
    player.district,
    cash(player) + others(w, "red"),
    0,
  );
  return Math.abs(issued - held) < 1e-5;
}

export function viewWorld(w: World, s: Seat): WorldView {
  return {
    player: active(w, s),
    peers: peers(w, s).map((k) => publicFounder(k, active(w, k), w.chair, w.connected.includes(k))),
    contracts: w.contracts,
    chair: w.chair,
    creditor: w.creditor,
    otherMoney: others(w, s),
    breakUntil: w.breaks[s]?.until ?? 0,
  };
}

// Each save holds the same public accounts for the benefit of the ordinary
// single-player game model. Only the active actor writes them. Personal
// property, inventory, education, brokerage, debts and payroll stay private.
function publish(w: World, seat: Seat) {
  const source = active(w, seat);
  const { council, pressure, neighbors, network, stage, metro, company, civicEvent, chronicle } = source.district;
  const treasury = source.actor.inventory.circulation;
  for (const k of peers(w, seat)) {
    const target = active(w, k);
    const person = target.actor.inventory.circulation;
    target.actor.inventory.circulation = {
      ...treasury,
      stand: person.stand,
      influence: person.influence,
      bargaining: person.bargaining,
      strike: council.code.wages === 2 ? null : person.strike,
      walkouts: person.walkouts,
      relief: person.relief,
    };
    Object.assign(target.district, { council, pressure, neighbors, stage, civicEvent });
    target.district.chronicle = { ...target.district.chronicle, milestones: chronicle.milestones };
    Object.assign(target.district.metro, {
      open: metro.open,
      levels: metro.levels,
      sites: metro.sites,
      ordinances: metro.ordinances,
      wonders: metro.wonders,
    });
    target.district.company.wins = company.wins;
    Object.assign(target.district.network, { sites: network.sites, sources: network.sources });
  }
  if (!council.ticket) {
    w.chair = null;
    w.chairIdle = 0;
  } else w.chair ??= seat;
  if (!neighbors.invoice || neighbors.invoice.phase === "closed") w.creditor = null;
  else w.creditor ??= seat;
}
const newEngine = () =>
  createRoot((dispose) => {
    const game = createGame();
    return { game, dispose, initial: structuredClone(game.snapshot()) };
  });
let pooled: ReturnType<typeof newEngine> | undefined;

function withGame<T>(work: (game: Game, initial: GameSnapshot) => T): T {
  // Check out the graph for this synchronous call. Nested work gets its own root.
  const engine = pooled ?? newEngine();
  pooled = undefined;
  const { game, initial } = engine;
  let completed = false;
  try {
    const result = work(game, initial);
    completed = true;
    return result;
  } finally {
    unbindBroker(game);
    game.district.share(null);
    if (completed && !pooled) pooled = engine;
    else engine.dispose();
  }
}
function save(game: Game) {
  return { ...game.snapshot(), ...compactExchange(game) };
}
const validName = (v: string) =>
  typeof v === "string" && v.length <= 32 && !!v.trim() && !/[\u0000-\u001f\u007f]/.test(v);
function fresh(game: Game, seed: number, name: string) {
  game.settings.setSeed(seed);
  game.district.found("classic", name);
  game.actor.meta.setName(name);
  return save(game);
}
function withinBounds(p: GameSnapshot) {
  const { district: d, actor } = p;
  return (
    Object.keys(d.plots).length <= 512 &&
    d.roads.length <= 1024 &&
    d.blueprint.length <= 512 &&
    actor.inventory.resources.Money >= 0 &&
    Object.values(actor.inventory.resources).every(Number.isFinite)
  );
}
export function openWorld(input: SaveFile | null, name: string, seed: number): World | null {
  if (!validName(name)) return null;
  try {
    return withGame((game, initial) => {
      game.restore(structuredClone(initial));
      let player: GameSnapshot;
      if (input) {
        if (
          !validSave(input, game.snapshot()) ||
          !withinBounds(input) ||
          input.district.campaign.mode !== "classic" ||
          !input.district.campaign.started ||
          input.time.time > 1e12 ||
          input.settings.seed > 0xffffffff
        )
          return null;
        input.settings = { ...game.settings.snapshot(), seed: input.settings.seed };
        input.district.work.story = newStory();
        input.actor.meta.name = name;
        input.district.campaign.name = name;
        game.restore(input);
        if (!validOpeningBook(game)) return null;
        player = save(game);
      } else player = fresh(game, seed, name);
      const w: World = {
        kind: "world",
        seed: player.settings.seed,
        players: { red: player },
        contracts: newContracts(),
        chair: null,
        connected: ["red"],
        chairIdle: 0,
        creditor: null,
        breaks: {},
      };
      w.contracts.cycle = player.district.cycle;
      publish(w, "red");
      return balanced(w) ? w : null;
    });
  } catch {
    return null;
  }
}

export function joinWorld(w: World, s: Seat, name: string) {
  if (!validName(name)) return false;
  const host = active(w, "red");
  const p = withGame((game, initial) => {
    game.restore(structuredClone(initial));
    return fresh(game, w.seed, name);
  });
  p.district.cycle = host.district.cycle;
  Object.assign(p, { market: host.market, simulation: host.simulation, orchestrator: host.orchestrator });
  p.time = { ...host.time };
  p.actor.meta.birthDate = host.time.time;
  w.players[s] = p;
  w.connected = [...w.connected, s];
  publish(w, "red");
  return true;
}
function releaseChair(w: World) {
  const council = active(w, "red").district.council;
  Object.assign(council, { ticket: null, hearing: 0, due: 0 });
  if (council.laborMarket) council.laborMarket.pact = null;
  publish(w, "red");
}
export function removeFounder(w: World, s: Seat) {
  activate(w, s, false, null, (g) => {
    for (const order of g.actor.account.activeOrders()) g.actor.account.cancelActiveOrder(order);
    return true;
  });
  releaseDeals(w.contracts, w.players, s);
  const leaving = active(w, s);
  const host = active(w, "red");
  const pool = host.actor.inventory.circulation;
  pool.balances.bank += cash(leaving);
  for (const good of goods) pool.stock[good] += Math.floor(leaving.actor.inventory.resources[good]);
  delete w.players[s];
  w.connected = w.connected.filter((k) => k !== s);
  delete w.breaks[s];
  if (w.chair === s) releaseChair(w);
  if (w.creditor === s && host.district.neighbors.invoice) {
    const bill = host.district.neighbors.invoice;
    host.district.neighbors.firms[bill.borough].cash += bill.held;
    host.district.neighbors.invoice = null;
  }
  publish(w, "red");
}

function activate(w: World, s: Seat, publicShift: boolean, stores: Storefront[] | null, work: (g: Game) => boolean) {
  const view = viewWorld(w, s);
  return withGame((game) => {
    batch(() => {
      game.restore(view.player);
      bindBroker(
        game,
        peers(w, s).map((k) => active(w, k)),
      );
    });
    game.district.share({
      ...neighborhood(s, view.peers, view.player, w.contracts),
      publicShift,
      stores,
      government: (w.chair ?? "red") === s,
    });
    if (!work(game)) return false;
    const player = save(game);
    if (!withinBounds(player)) return false;
    w.players[s] = player;
    publish(w, s);
    return true;
  });
}

function advance(w: World, ms: number, connected: Seat[]) {
  const all = founders(w);
  const host = active(w, "red");
  const now = host.time.time + ms;
  const cycle = Math.floor((now + 1e-6) / cycleMs);
  const stepped = cycle > host.district.cycle;
  if (w.chair) {
    w.chairIdle = connected.includes(w.chair) ? 0 : w.chairIdle + (cycle - host.district.cycle);
    if (w.chairIdle >= 12) releaseChair(w);
  }
  // Households shop once after production. They compare live prices for
  // each unit, moving on when one seller reaches their stock reserve.
  const first = Math.floor(cycle / 4) % all.length;
  const order = [...all.slice(first), ...all.slice(0, first)];
  const receipts: { seller: Seat; sale: Parameters<Storefront["reserve"]> }[] = [];
  const stores = (): Storefront[] =>
    order.slice(0, -1).map((seller) => {
      const player = active(w, seller);
      return storefront(player.actor.inventory, player.district, (...sale) => receipts.push({ seller, sale }));
    });
  for (const seat of order) {
    const shopping = stepped && cycle % 4 === 0 && seat === order.at(-1);
    const ok = activate(w, seat, seat === order[0], shopping ? stores() : null, (g) => {
      const { actor, district, economy } = g;
      const resting = w.breaks[seat];
      const awake = !resting && !actor.sleep.sleeping() && !actor.needs.dead();
      const needs = actor.needs.snapshot();
      const idle = !connected.includes(seat) && awake;
      advanceExchange(g, ms, seat === order[0]);
      g.time.restore({ time: now });
      if (awake && !idle) actor.progression.tick(ms);
      if (idle) actor.needs.restore(needs);
      if (resting) {
        const elapsed = economy.breakMs - (resting.until - (now - ms));
        economy.rest(elapsed, ms, resting.comfort);
        if (now >= resting.until) delete w.breaks[seat];
      }
      if (stepped) {
        district.advance(now + 1e-6);
        if (awake && !idle && !district.waiting() && !district.employed()) {
          economy.office.tick();
          if (actor.progression.isComplete(ProgressionNode.Habits)) economy.office.shift("papers");
        }
      }
      return true;
    });
    if (!ok) throw new Error("Invalid founder state");
  }
  for (const seat of new Set(receipts.map((r) => r.seller))) {
    activate(w, seat, false, null, (g) => {
      for (const row of receipts) if (row.seller === seat) g.district.residents.fulfillSale(...row.sale);
      return true;
    });
  }
  if (stepped) tickDeals(w.contracts, w.players, cycle);
  if (!balanced(w)) throw new Error("World accounts did not reconcile");
}

function action(w: World, s: Seat, a: WorldAction) {
  if (typeof a !== "object" || !a) return false;
  const p = active(w, s);
  if (a.kind === "deal")
    return (
      !w.breaks[s] &&
      p.actor.sleep.wakeAt <= p.time.time &&
      p.actor.needs.needs.Health > 0 &&
      deal(w.contracts, w.players, s, a.action, p.district.cycle)
    );
  return activate(w, s, false, null, (g) => {
    const { inventory, needs, sleep } = g.actor;
    if (a.kind === "recover" && needs.dead()) {
      sleep.interrupt();
      inventory.removeResource(Resource.Money, inventory.resources().Money * 0.1);
      needs.restore({ needs: { Food: 90, Stress: 90, Sleep: 90, Health: 100 } });
      delete w.breaks[s];
      return true;
    }
    if (a.kind === "interrupt") {
      sleep.interrupt();
      delete w.breaks[s];
      return true;
    }
    if (sleep.sleeping() || needs.dead() || w.breaks[s]) return false;
    if (!g.actor.progression.origin() && a.kind !== "commands") return false;
    if (a.kind === "sleep") {
      sleep.start(60000);
      return true;
    }
    if (a.kind === "break" || a.kind === "comfort") {
      if (a.kind === "comfort") {
        if (!g.actor.progression.isComplete(ProgressionNode.Hearth) || inventory.resources().Commodities < 1)
          return false;
        inventory.removeResource(Resource.Commodities, 1);
      }
      w.breaks[s] = { until: g.time.time() + g.economy.breakMs, comfort: a.kind === "comfort" };
      return true;
    }
    if (a.kind !== "commands" || !Array.isArray(a.commands) || !a.commands.length || a.commands.length > 40)
      return false;
    let changed = false;
    for (const cmd of a.commands) {
      if (cmd?.group === "council" && w.chair && w.chair !== s) continue;
      if (cmd?.method === "resolveInvoice" && w.creditor !== s) continue;
      if (cmd?.group === "office" && isEmployed(w.contracts, s) && ["shift", "clock"].includes(cmd.method)) continue;
      if (applyCommand(g, cmd)) changed = true;
    }
    return changed;
  });
}

export function simulateWorld(w: World, ms: number, s: Seat, request: WorldAction | null, connected: Seat[]) {
  w.connected = connected;
  if (ms) advance(w, ms, connected);
  if (!request) return false;
  const candidate = structuredClone(w);
  try {
    if (!action(candidate, s, request) || !balanced(candidate)) return false;
    Object.assign(w, candidate);
    return true;
  } catch {
    return false;
  }
}
