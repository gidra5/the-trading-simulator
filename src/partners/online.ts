import { saveFormat, type SaveFile } from "../routes/game/saveFormat";
import { batch, createSignal } from "solid-js";
import type { Game, GameSnapshot } from "../routes/game/createGame";
import { recordCommands, type Command } from "./commands";
import { neighborhood, type WorldAction, type WorldView } from "./common";
import { newContracts, type DealAction } from "./contracts";
import { compactExchange, openOffers } from "./exchange";
import type { Seat } from "./seats";

export type Room = {
  id: string;
  seat: Seat;
  code: string | null;
  rev: number;
  version: number;
  locked: boolean;
  members: { seat: Seat; online: boolean }[];
};
type Summary = { id: string; seat: Seat; seed: number; host: string; updated: number };
export type Failure =
  | "storage"
  | "offline"
  | "cookies"
  | "limit"
  | "invite"
  | "missing"
  | "full"
  | "stale"
  | "refused"
  | "forbidden"
  | "invalid"
  | "rates";
type Message =
  | { op: "open"; name: string; snapshot: GameSnapshot | null }
  | { op: "join"; name: string; code: string }
  | { op: "sync"; id: string; version: number }
  | { op: "act"; action: WorldAction }
  | { op: "rotate" | "lock" | "leave" }
  | { op: "kick"; seat: Seat };
const [transport, setTransport] = createSignal<"server" | "p2p" | null>(null);
const [p2p, update] = createSignal({ saved: false, offer: "", reply: "", waiting: false });
type Direct = Awaited<ReturnType<typeof import("./p2p").createP2p>>;
let direct: Direct | undefined;
let loading: Promise<Direct> | undefined;
const loadDirect = () =>
  (loading ??= import("./p2p")
    .then(({ createP2p }) =>
      createP2p({
        update: (patch) => update((old) => ({ ...old, ...patch })),
        warn: (problem) => {
          if (problem && !room()) start(false);
          warn(problem);
        },
        exit: () => disconnect(),
        state: (room, city) =>
          batch(() => {
            apply({ ...room, city }, "p2p");
            start(false);
          }),
      }),
    )
    .then((engine) => (direct = engine)));

const [room, setRoom] = createSignal<Room | null>(null);
const [view, setView] = createSignal<WorldView | null>(null);
const [worlds, list] = createSignal<Summary[]>([]);
const [error, warn] = createSignal<Failure | null>(null);
const [busy, working] = createSignal(false);
const [pending, editing] = createSignal(false);
const [linked, link] = createSignal(false);
const [starting, start] = createSignal(false);
const seat = () => room()?.seat ?? null;
const empty = newContracts();
const contracts = () => view()?.contracts ?? empty;
const peers = () =>
  (view()?.peers ?? []).map((p) => ({
    ...p,
    online: room()?.members.some((m) => m.seat === p.seat && m.online) ?? false,
  }));

let game: Game;
let solo: GameSnapshot | null = null;
let interval: number;
let flushing = false;
let dirty = false;
let timer = 0;
let epoch = 0;
const queue: Message[] = [];
export function wireOnline(instance: Game) {
  game = instance;
  recordCommands(game, (command) => {
    if (seat()) enqueue(command);
  });
}
function apply(data: Room & { city: WorldView | null }, kind: "server" | "p2p") {
  const { city, ...meta } = data;
  if (!room() && city) {
    solo = structuredClone(game.snapshot());
    setTransport(kind);
    if (kind === "server") interval = window.setInterval(poll, 1200);
    if (kind === "server" || meta.seat === "red") {
      // Commit queued host commands before the P2P lifecycle listeners save the world.
      window.addEventListener("pagehide", flush);
      document.addEventListener("visibilitychange", visibility);
    }
  }
  setRoom(meta);
  if (!city || queue.length) return;
  const { player, peers, contracts } = city;
  const settings = {
    ...game.settings.snapshot(),
    seed: player.settings.seed,
    simulationSpeed: 1,
    isSimulationPaused: false,
  };
  setView(city);
  game.restore({ ...player, settings });
  game.actor.account.reserveForPeers([], openOffers);
  game.district.share(neighborhood(meta.seat, peers, player, contracts));
  dirty = false;
}
function disconnect(remove = false) {
  if (transport() === "p2p" || p2p().waiting) direct?.disconnect(remove);
  ++epoch;
  window.clearInterval(interval);
  window.removeEventListener("pagehide", flush);
  document.removeEventListener("visibilitychange", visibility);
  window.clearTimeout(timer);
  queue.length = 0;
  editing(false);
  timer = 0;
  flushing = false;
  batch(() => {
    if (solo) {
      game.district.share(null);
      game.restore(solo);
      solo = null;
    }
    setTransport(null);
    setView(null);
    setRoom(null);
    working(false);
    start(false);
    link(false);
    warn(null);
  });
}

async function send(message: Message | null) {
  const current = room();
  const gen = epoch;
  const sync = message?.op === "sync" && current;
  if (!sync) working(true);
  const token = message?.op === "act" ? crypto.randomUUID() : undefined;
  try {
    const request = async () => {
      const reply = await fetch("/api/partners", {
        method: message ? "POST" : "GET",
        mode: "same-origin",
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
        referrerPolicy: "strict-origin",
        headers: message ? { "Content-Type": "application/json" } : {},
        body: message
          ? JSON.stringify({ ...(current && { id: current.id, rev: current.rev }), ...message, token })
          : undefined,
        keepalive: !!token,
        signal: AbortSignal.timeout(10000),
      });
      if (gen !== epoch) return null;
      if (reply.status >= 500) throw new Error("City unavailable");
      if (!reply.ok) {
        warn(
          reply.status === 428
            ? "cookies"
            : reply.status === 429
              ? "rates"
              : reply.status === 413
                ? "limit"
                : "offline",
        );
        return null;
      }
      const result: Room & { city: WorldView | null; rooms?: Summary[]; error?: Failure } = await reply.json();
      return result;
    };
    const data = await request().catch(async (failure) => {
      // Lobby and resume are reads. Only replay mutations with a receipt
      // token, including when a response was cut off after its headers.
      if (gen !== epoch || (message && message.op !== "sync" && !token)) throw failure;
      await new Promise((resolve) => window.setTimeout(resolve, 350));
      return gen === epoch ? request() : null;
    });
    if (!data || gen !== epoch) return;
    batch(() => {
      link(true);
      if (data.error === "missing" || (data.rooms && current)) disconnect();
      if (data.rooms) list(data.rooms);
      if (data.id) apply(data, "server");
      if (!sync || data.error || error() === "offline" || error() === "rates") warn(data.error ?? null);
    });
  } catch {
    if (gen === epoch) warn("offline");
  } finally {
    if (gen === epoch) working(false);
  }
}

async function flush() {
  if (flushing || !room()) return;
  flushing = true;
  const gen = epoch;
  try {
    while (queue.length && gen === epoch) {
      const message = queue.shift()!;
      if (transport() !== "p2p") await send(message);
      else if (message.op === "act") {
        editing(true);
        const receipt = direct!.action(message.action, room()!.rev);
        if (receipt) await receipt;
      } else if (message.op === "lock") direct!.lock();
      else if (message.op === "kick") direct!.kick(message.seat);
      else if (message.op === "leave") disconnect(true);
    }
  } finally {
    if (gen === epoch) {
      flushing = false;
      editing(false);
    }
  }
}
function push(m: Message) {
  if (!room()) return;
  queue.push(m);
  void flush();
}
function visibility() {
  if (document.hidden) void flush();
  else if (transport() === "server") poll();
}
function poll() {
  const here = room();
  if (!here || flushing || queue.length || document.hidden) return;
  push({ op: "sync", id: here.id, version: dirty ? -1 : here.version });
}
function enqueue(cmd: Command) {
  editing(true);
  dirty = true;
  const tail = queue.at(-1);
  if (tail?.op === "act" && tail.action.kind === "commands" && tail.action.commands.length < 40) {
    const list = tail.action.commands;
    if (cmd.method === "center" && list.at(-1)?.method === "center") list.pop();
    list.push(cmd);
  } else if (queue.length < 8) queue.push({ op: "act", action: { kind: "commands", commands: [cmd] } });
  else warn("rates");
  if (!timer)
    timer = window.setTimeout(
      () => {
        timer = 0;
        void flush();
      },
      transport() === "p2p" && seat() === "red" ? 50 : 140,
    );
}
const act = (action: WorldAction) => push({ op: "act", action });
async function enter(m: Message) {
  if (room() || busy() || starting()) return;
  start(true);
  try {
    if (!linked()) await send(null);
    if (linked()) await send(m);
  } finally {
    start(false);
  }
}
const opening = (existing: boolean): SaveFile | null =>
  existing ? { ...game.snapshot(), ...compactExchange(game), format: saveFormat } : null;
async function handshake(work: (engine: Direct) => unknown, entering = false) {
  if (busy() || starting()) return;
  if (entering) start(true);
  working(true);
  warn(null);
  const gen = epoch;
  try {
    const engine = await loadDirect();
    if (gen === epoch) await work(engine);
  } catch {
    if (gen === epoch) warn("invite");
  } finally {
    if (gen === epoch) {
      working(false);
      if (!p2p().reply) start(false);
    }
  }
}
function cancelHandshake() {
  ++epoch;
  working(false);
  direct?.cancel();
  start(false);
  warn(null);
}
export const online = {
  transport,
  isHost: () => seat() === "red",
  p2p,
  openP2p: (name: string, existing: boolean) => handshake((engine) => engine.open(name, opening(existing)), true),
  resumeP2p: () => handshake((engine) => engine.resume(), true),
  discardP2p: () => handshake((engine) => engine.discard()),
  createOffer: () => handshake((engine) => engine.createOffer()),
  cancelOffer: cancelHandshake,
  acceptReply: (reply: string) => handshake((engine) => engine.acceptReply(reply)),
  joinP2p: (name: string, code: string) => handshake((engine) => engine.join(name, code), true),
  cancelJoin: cancelHandshake,
  saveHost: () => {
    if (seat() === "red") void flush();
    return direct?.save() ?? Promise.resolve(true);
  },
  seat,
  peers,
  contracts,
  room,
  worlds,
  error,
  starting,
  busy: () => busy() || starting() || pending(),
  chair: () => view()?.chair ?? null,
  creditor: () => view()?.creditor ?? null,
  otherMoney: () => view()?.otherMoney ?? 0,
  breakUntil: () => view()?.breakUntil ?? 0,
  lobby: (mode: "p2p" | "server") => {
    if (room() || starting()) return;
    if (mode === "p2p") {
      ++epoch;
      const gen = epoch;
      working(true);
      warn(null);
      void loadDirect()
        .catch(() => warn("storage"))
        .finally(() => {
          if (gen === epoch) working(false);
        });
    } else if (location.protocol !== "file:") void send(null);
  },
  open: (name: string, existing: boolean) => {
    void enter({ op: "open", name, snapshot: opening(existing) });
  },
  join: (name: string, code: string) => void enter({ op: "join", name, code }),
  resume: (id: string) => void enter({ op: "sync", id, version: -1 }),
  control: (op: "lock" | "rotate" | "leave") => push({ op }),
  kick: (seat: Seat) => push({ op: "kick", seat }),
  deal: (action: DealAction) => act({ kind: "deal", action }),
  personal: (kind: "break" | "comfort" | "sleep" | "interrupt" | "recover") => act({ kind }),
  disconnect: () => disconnect(),
};
