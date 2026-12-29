import { createRngSeed } from "../rng";
import type { SaveFile } from "../routes/game/saveFormat";
import { openBrowserSlots } from "../storage/browserSlots";
import type { WorldAction, WorldView } from "./common";
import type { Failure, Room } from "./online";
import { seats, type Seat } from "./seats";
import { joinWorld, openWorld, removeFounder, simulateWorld, viewWorld } from "./world";

// getRandomValues is available on plain HTTP LAN pages too.
const newToken = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(18)), (byte) => byte.toString(16).padStart(2, "0")).join("");
type Signal = "offer" | "answer";
export async function encodeSignal(t: Signal, s: string) {
  const raw = new TextEncoder().encode(JSON.stringify({ t, s }));
  const compress = typeof CompressionStream !== "undefined";
  const bytes = compress
    ? new Uint8Array(
        await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer(),
      )
    : raw;
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return (compress ? "CC1:" : "CC0:") + btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export async function decodeSignal(code: string, type: Signal): Promise<RTCSessionDescriptionInit> {
  try {
    const value = code.trim();
    if (value.length > 64_000 || !/^CC[01]:[\w-]+$/.test(value)) throw Error();
    const bytes = Uint8Array.from(atob(value.slice(4).replaceAll("-", "+").replaceAll("_", "/")), (c) =>
      c.charCodeAt(0),
    );
    let raw = "";
    if (value.startsWith("CC1:")) {
      const reader = new Blob([bytes])
        .stream()
        .pipeThrough(new DecompressionStream("deflate-raw"))
        .pipeThrough(new TextDecoderStream())
        .getReader();
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        raw += part.value;
        if (raw.length > 64_000) {
          await reader.cancel();
          throw Error();
        }
      }
    } else raw = new TextDecoder().decode(bytes);
    const { t, s } = JSON.parse(raw);
    if (t !== type || typeof s !== "string" || !s.startsWith("v=0")) throw Error();
    return { type, sdp: s };
  } catch {
    throw Error("invite");
  }
}

const highWater = 512 * 1024;
export function frames<T>(channel: RTCDataChannel, limit: number, receive: (message: T) => void) {
  let partial = "";
  channel.onmessage = ({ data }) => {
    try {
      if (typeof data !== "string" || !/^[CE]/.test(data) || data.length > 16000) throw Error();
      partial += data.slice(1);
      if (partial.length > limit) throw Error();
      if (data[0] === "C") return;
      const message = JSON.parse(partial, (key, value) => {
        if (key === "__proto__" || key === "constructor" || key === "prototype") throw Error();
        return value;
      });
      partial = "";
      receive(message);
    } catch {
      channel.close();
    }
  };

  // Drain one ordered queue so a second snapshot cannot interleave with a paused one.
  const queue: string[] = [];
  let closing = false;
  function drain() {
    if (channel.readyState !== "open") return;
    try {
      while (queue.length && channel.bufferedAmount <= highWater) channel.send(queue.shift()!);
    } catch {
      // A failed send breaks the ordered stream. Closing releases any waiting actions.
      return channel.close();
    }
    if (closing && !queue.length) channel.close();
  }
  channel.bufferedAmountLowThreshold = highWater / 2;
  channel.onbufferedamountlow = drain;
  function send(message: unknown) {
    if (closing || channel.readyState !== "open") return;
    const json = JSON.stringify(message);
    for (let i = 0; i < json.length; ) {
      let end = Math.min(i + 15999, json.length);
      // RTC encodes each string as UTF-8 separately.
      if (/[\uD800-\uDBFF]/.test(json[end - 1])) end--;
      queue.push((end === json.length ? "E" : "C") + json.slice(i, end));
      i = end;
    }
    drain();
  }
  return {
    send,
    backedUp: () => queue.length > 0 || channel.bufferedAmount > highWater,
    close() {
      closing = true;
      drain();
    },
  };
}

function connection() {
  return new RTCPeerConnection({
    iceServers: [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun.cloudflare.com:3478" }],
  });
}
async function localCode(pc: RTCPeerConnection, type: Signal) {
  await pc.setLocalDescription(type === "offer" ? await pc.createOffer() : await pc.createAnswer());
  if (pc.iceGatheringState !== "complete") {
    await new Promise<void>((resolve) => {
      let grace = 0;
      const cap = window.setTimeout(finish, 3500);
      function finish() {
        window.clearTimeout(cap);
        window.clearTimeout(grace);
        pc.onicecandidate = null;
        resolve();
      }
      pc.onicecandidate = ({ candidate }) => {
        if (!candidate) finish();
        else if (!grace) grace = window.setTimeout(finish, 1500);
      };
    });
  }
  return encodeSignal(type, pc.localDescription!.sdp);
}

type Host = {
  id: string;
  world: NonNullable<ReturnType<typeof openWorld>>;
  tokens: Partial<Record<Seat, string>>;
  locked: boolean;
  updated: number;
};
type Act = { op: "act"; rev: number; action: WorldAction; token: string };
type Request = Act | { op: "join"; name: string; token: string | null } | { op: "leave" };
type State = { op: "state"; room: Room; city: WorldView; token?: string; receipt?: string; error?: Failure };
type ResponseMessage = State | { op: "hello"; id: string } | { op: "closed"; error: Failure };
type Pipe = ReturnType<typeof frames>;
type Events = {
  state: (room: Room, city: WorldView) => void;
  warn: (error: Failure | null) => void;
  exit: () => void;
  update: (patch: Partial<{ saved: boolean; offer: string; reply: string; waiting: boolean }>) => void;
};

export async function createP2p(events: Events) {
  const slots = await openBrowserSlots<Host | null>();
  const slot = slots?.slot("p2p-host");
  const { update, warn } = events;
  let host: Host | null = null;
  let rev = 0,
    version = 0;
  let interval = 0;
  let pending: RTCPeerConnection | null = null;
  let guest: Pipe | null = null;
  let guestId = "";
  const pendingAcks = new Map<string, { timeout: number; done: () => void }>();
  const peers = new Map<Seat, Pipe>();
  const receipts = new Map<Seat, Map<string, Failure | null>>();
  const connected = (): Seat[] => ["red", ...peers.keys()];
  update({ saved: !!(await slot?.load()) });

  async function store(data: Host | null) {
    try {
      if (!slot) throw Error();
      await slot.save(data);
      update({ saved: !!data });
      return true;
    } catch {
      warn("storage");
      return false;
    }
  }
  function save() {
    if (!host) return Promise.resolve(true);
    host.updated = Date.now();
    return store(host);
  }
  function state(seat: Seat): State {
    const { id, world, locked } = host!;
    const members = seats
      .filter((s) => world.players[s])
      .map((s) => ({ seat: s, online: s === "red" || peers.has(s) }));
    return {
      op: "state",
      room: { id, seat, code: null, rev, version, locked, members },
      city: viewWorld(world, seat),
    };
  }
  // The joining or acting peer gets its own state with the token or receipt attached.
  function publish(source: Seat | "tick" = "red") {
    version++;
    const { room, city } = state("red");
    // The local game applies optimistic edits. Keep those references out of the authoritative world.
    events.state(room, structuredClone(city));
    for (const [seat, peer] of peers) {
      if (seat !== source && (source !== "tick" || !peer.backedUp())) peer.send(state(seat));
    }
  }
  function background() {
    if (document.visibilityState === "hidden") void save();
  }
  function run(data: Host) {
    host = data;
    rev = version = 0;
    publish();
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", background);
    interval = window.setInterval(() => {
      simulateWorld(data.world, 1000, "red", null, connected());
      publish("tick");
      if (Date.now() - data.updated >= 10000) void save();
    }, 1000);
  }
  function open(name: string, input: SaveFile | null) {
    const world = openWorld(structuredClone(input), name, createRngSeed());
    if (!world) return warn("invalid");
    run({ id: newToken(), world, tokens: {}, locked: false, updated: Date.now() });
    void save();
  }
  async function resume() {
    const data = await slot?.load();
    if (!data) return warn("missing");
    run(data);
  }
  function cancel() {
    const pc = pending;
    pending = null;
    pc?.close();
    update({ offer: "", reply: "", waiting: false });
    warn(null);
  }
  function close(peer: Pipe, error: Failure) {
    peer.send({ op: "closed", error });
    peer.close();
  }
  function kick(seat: Seat) {
    if (!host || seat === "red" || !host.world.players[seat]) return;
    const peer = peers.get(seat);
    peers.delete(seat);
    if (peer) close(peer, "missing");
    removeFounder(host.world, seat);
    delete host.tokens[seat];
    receipts.delete(seat);
    rev++;
    publish();
    void save();
  }
  function lock() {
    if (!host) return;
    cancel();
    host.locked = !host.locked;
    rev++;
    publish();
    void save();
  }
  function act(seat: Seat, action: WorldAction) {
    if (!simulateWorld(host!.world, 0, seat, action, connected())) return "refused";
    rev++;
    publish(seat);
    return null;
  }
  function request(seat: Seat, msg: Act) {
    if (typeof msg.token !== "string" || !/^[a-f0-9-]{36}$/.test(msg.token) || !msg.action) return "invalid";
    const log = receipts.get(seat) ?? new Map<string, Failure | null>();
    if (log.has(msg.token)) return log.get(msg.token);
    if (msg.rev !== rev) return "stale";
    const failure = act(seat, msg.action);
    log.set(msg.token, failure);
    if (log.size > 16) log.delete(log.keys().next().value!);
    receipts.set(seat, log);
    return failure;
  }

  function listen(pc: RTCPeerConnection, channel: RTCDataChannel) {
    let seat: Seat | undefined;
    const peer = frames<Request>(channel, 64000, (msg) => {
      if (!host) return;
      if (!seat) {
        if (pending !== pc || host.locked || msg.op !== "join") return close(peer, "invite");
        pending = null;
        update({ offer: "", waiting: false });
        seat = seats.find((s) => s !== "red" && msg.token && host!.tokens[s] === msg.token);
        if (seat && peers.has(seat)) return close(peer, "forbidden");
        if (!seat) {
          seat = seats.find((s) => !host!.world.players[s]);
          if (!seat) return close(peer, "full");
          if (!joinWorld(host.world, seat, msg.name)) return close(peer, "invalid");
          host.tokens[seat] = newToken();
          rev++;
        }
        peers.set(seat, peer);
        publish(seat);
        peer.send({ ...state(seat), token: host.tokens[seat] });
        void save();
        return;
      }
      if (peers.get(seat) !== peer) return;
      if (msg.op === "leave") return kick(seat);
      if (msg.op !== "act") return close(peer, "invalid");
      const error = request(seat, msg);
      peer.send({ ...state(seat), receipt: msg.token, error });
    });
    channel.onopen = () => {
      if (pending === pc && host) peer.send({ op: "hello", id: host.id });
    };
    channel.onclose = () => {
      pc.close();
      failed(pc);
      if (seat && peers.get(seat) === peer) {
        peers.delete(seat);
        publish();
      }
    };
  }

  function failed(pc: RTCPeerConnection) {
    if (pending !== pc) return;
    cancel();
    warn("offline");
  }
  function prepare() {
    cancel();
    const pc = connection();
    pending = pc;
    pc.onconnectionstatechange = () => {
      if (pc.connectionState !== "failed") return;
      pc.close();
      failed(pc);
    };
    return pc;
  }
  async function createOffer() {
    if (!host || host.locked) return;
    const pc = prepare();
    listen(pc, pc.createDataChannel("city", { ordered: true }));
    const offer = await localCode(pc, "offer");
    if (pending === pc) update({ offer });
  }
  async function acceptReply(code: string) {
    const pc = pending;
    if (!pc) return;
    await pc.setRemoteDescription(await decodeSignal(code, "answer"));
    if (pending === pc) update({ waiting: true });
  }
  function finishAck(token: string) {
    const ack = pendingAcks.get(token);
    if (!ack) return false;
    pendingAcks.delete(token);
    window.clearTimeout(ack.timeout);
    ack.done();
    return true;
  }
  function clearAcks() {
    for (const token of pendingAcks.keys()) finishAck(token);
  }
  function attach(pc: RTCPeerConnection, channel: RTCDataChannel, name: string) {
    const peer = frames<ResponseMessage>(channel, 2500000, (msg) => {
      if (pending !== pc && guest !== peer) return;
      if (
        "error" in msg &&
        msg.error &&
        !["missing", "invite", "forbidden", "full", "invalid", "stale", "refused"].includes(msg.error)
      )
        return channel.close();
      if (msg.op === "hello" && pending === pc) {
        guestId = "p2p-seat:" + msg.id;
        peer.send({ op: "join", name, token: sessionStorage.getItem(guestId) });
      } else if (msg.op === "closed") {
        if (msg.error === "missing") sessionStorage.removeItem(guestId);
        events.exit();
        warn(msg.error);
      } else if (msg.op === "state") {
        if (guestId !== "p2p-seat:" + msg.room.id || msg.room.seat === "red" || !seats.includes(msg.room.seat))
          return channel.close();
        if (pending === pc) {
          if (!msg.token) return channel.close();
          pending = null;
          guest = peer;
          update({ reply: "", waiting: false });
          sessionStorage.setItem(guestId, msg.token);
        }
        if (pendingAcks.size) {
          if (!msg.receipt || !finishAck(msg.receipt)) return;
          warn(msg.error ?? null);
        }
        events.state(msg.room, msg.city);
      }
    });
    channel.onclose = () => {
      pc.close();
      if (guest === peer || pending === pc) {
        guest = null;
        clearAcks();
        cancel();
        warn("offline");
      }
    };
  }
  async function join(name: string, code: string) {
    const pc = prepare();
    pc.ondatachannel = ({ channel }) => {
      pc.ondatachannel = null;
      attach(pc, channel, name);
    };
    try {
      await pc.setRemoteDescription(await decodeSignal(code, "offer"));
      const reply = await localCode(pc, "answer");
      if (pending === pc) update({ reply, waiting: true });
    } catch {
      if (pending === pc) cancel();
      throw Error("invite");
    }
  }
  function action(action: WorldAction, rev: number) {
    if (host) {
      const error = act("red", action);
      if (error) {
        const { room, city } = state("red");
        events.state(room, structuredClone(city));
      }
      warn(error);
    } else if (guest) {
      return new Promise<void>((resolve) => {
        const token = newToken();
        const timeout = window.setTimeout(() => {
          disconnect(false);
          warn("offline");
        }, 10000);
        pendingAcks.set(token, { timeout, done: resolve });
        guest!.send({ op: "act", rev, action, token });
      });
    } else warn("offline");
  }
  function disconnect(remove: boolean) {
    cancel();
    if (host) {
      window.clearInterval(interval);
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", background);
      if (remove) void store(null);
      else void save();
      host = null;
      for (const peer of peers.values()) {
        if (remove) close(peer, "missing");
        else peer.close();
      }
      peers.clear();
      receipts.clear();
    }
    if (guest) {
      const peer = guest;
      guest = null;
      if (remove) {
        peer.send({ op: "leave" });
        sessionStorage.removeItem(guestId);
      }
      peer.close();
    }
    clearAcks();
  }
  return {
    open,
    resume,
    discard: () => store(null),
    save,
    createOffer,
    acceptReply,
    cancel,
    join,
    action,
    lock,
    kick,
    disconnect,
  };
}
