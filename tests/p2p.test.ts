import { trainSeat } from "./trainSeat";
import { ProgressionNode } from "../src/progression/data";
import type { GameSnapshot } from "../src/routes/game/createGame";
import { afterEach, expect, test, vi } from "vitest";
import { validCirculation } from "../src/economy/circulation";
import type { WorldAction, WorldView } from "../src/partners/common";
import type { Failure, Room } from "../src/partners/online";
import { createP2p, decodeSignal, encodeSignal, frames } from "../src/partners/p2p";

let saved: unknown = null;
vi.mock("../src/storage/browserSlots", () => ({
  openBrowserSlots: async () => ({
    slot(name: string) {
      expect(name).toBe("p2p-host");
      return {
        load: async () => structuredClone(saved),
        save: async (data: unknown) => {
          saved = structuredClone(data);
        },
      };
    },
  }),
}));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  saved = null;
});

test("offer and answer codes round-trip, reject the wrong direction and support raw fallback", async () => {
  const sdp = "v=0\r\ns=Capital City · 世界\r\n";
  const code = await encodeSignal("offer", sdp);
  expect(code).toMatch(/^CC1:[\w-]+$/);
  expect(await decodeSignal(code, "offer")).toEqual({ type: "offer", sdp });
  await expect(decodeSignal(code, "answer")).rejects.toThrow("invite");
  vi.stubGlobal("CompressionStream", undefined);
  const raw = await encodeSignal("answer", sdp);
  expect(raw).toMatch(/^CC0:[\w-]+$/);
  expect(await decodeSignal(raw, "answer")).toEqual({ type: "answer", sdp });
  expect(await encodeSignal("offer", sdp + "a".repeat(150000))).toMatch(/^CC0:/);
  for (const bad of [raw, "broken", "CC1:abc", "CC0:e30", "CC0:!!!", "CC2:x"])
    await expect(decodeSignal(bad, "offer")).rejects.toThrow("invite");
});

class Channel {
  readyState = "open";
  bufferedAmount = 0;
  sent: string[] = [];
  other!: Channel;
  onmessage?: (e: { data: string }) => void;
  onopen?: () => void;
  onclose?: () => void;
  onbufferedamountlow?: () => void;
  send(data: string) {
    this.sent.push(data);
    this.other.onmessage?.({ data });
  }
  close() {
    if (this.readyState === "closed") return;
    this.readyState = this.other.readyState = "closed";
    queueMicrotask(() => {
      this.onclose?.();
      this.other.onclose?.();
    });
  }
  rtc() {
    return this as unknown as RTCDataChannel;
  }
}
function pair() {
  const left = new Channel(),
    right = new Channel();
  left.other = right;
  right.other = left;
  return [left, right];
}

test("ordered frames preserve large Unicode snapshots and resume in order at bufferedamountlow", () => {
  const [a, b] = pair();
  const received: unknown[] = [];
  frames(b.rtc(), 2500000, (m) => received.push(m));
  const link = frames(a.rtc(), 64000, vi.fn());
  const big = { city: "x".repeat(15989) + "🌇" + "a".repeat(120000) };
  link.send({ op: "hello" });
  a.bufferedAmount = 600000;
  link.send(big);
  link.send({ op: "end" });
  expect(link.backedUp()).toBe(true);
  expect(received).toEqual([{ op: "hello" }]);
  a.bufferedAmount = 0;
  a.onbufferedamountlow!();
  expect(a.sent.length).toBeGreaterThan(8);
  expect(a.sent.every((s) => s.length <= 16000 && s.isWellFormed())).toBe(true);
  expect(received).toEqual([{ op: "hello" }, big, { op: "end" }]);
});

test("invalid frames, over-limit messages and unsafe keys close the channel", () => {
  for (const invalid of [
    "X{}",
    "E{",
    "E" + " ".repeat(16000),
    ...["__proto__", "prototype", "constructor"].map((k) => 'E{"nested":{"' + k + '":{}}}'),
  ]) {
    const [a, b] = pair();
    const receive = vi.fn();
    frames(b.rtc(), 64000, receive);
    a.send(invalid);
    expect(b.readyState).toBe("closed");
    expect(receive).not.toHaveBeenCalled();
  }
  for (const limit of [64000, 2500000]) {
    const [a, b] = pair();
    const receive = vi.fn();
    frames(b.rtc(), limit, receive);
    frames(a.rtc(), limit, vi.fn()).send({ data: "x".repeat(limit) });
    expect(b.readyState).toBe("closed");
    expect(receive).not.toHaveBeenCalled();
  }
});

// SDP identifies the mock peer. Everything above the ordered channel is the real transport.
class Peer {
  static byId = new Map<string, Peer>();
  static lastGuest: Channel;
  iceGatheringState = "complete";
  localDescription!: RTCSessionDescriptionInit;
  ondatachannel!: (event: { channel: Channel }) => void;
  channel!: Channel;
  createDataChannel(_: string, options: RTCDataChannelInit) {
    expect(options.ordered).toBe(true);
    [this.channel, Peer.lastGuest] = pair();
    return this.channel;
  }
  createOffer() {
    return { type: "offer", sdp: "v=0\r\n" + crypto.randomUUID() };
  }
  createAnswer() {
    return { ...this.createOffer(), type: "answer" };
  }
  setLocalDescription(description: RTCSessionDescriptionInit) {
    this.localDescription = description;
    Peer.byId.set(description.sdp!, this);
  }
  setRemoteDescription({ type, sdp }: RTCSessionDescriptionInit) {
    if (type !== "answer") return;
    const remote = Peer.byId.get(sdp!)!;
    remote.channel = this.channel.other;
    remote.ondatachannel({ channel: remote.channel });
    this.channel.onopen!();
  }
  close() {
    this.channel?.close();
  }
}
async function player() {
  const ui = { saved: false, offer: "", reply: "", waiting: false };
  const state = { room: null as Room | null, city: null as WorldView | null, error: null as Failure | null };
  const engine = await createP2p({
    update: (patch) => Object.assign(ui, patch),
    warn: (error) => (state.error = error),
    state: (room, city) => Object.assign(state, { room, city }),
    exit: () => {
      engine.disconnect(false);
      state.room = null;
    },
  });
  return { engine, ui, state, act: (action: WorldAction) => engine.action(action, state.room!.rev) };
}
type Player = Awaited<ReturnType<typeof player>>;
async function connect(a: Player, b: Player, name: string) {
  await a.engine.createOffer();
  await b.engine.join(name, a.ui.offer);
  expect(b.ui.waiting).toBe(true);
  await a.engine.acceptReply(b.ui.reply);
  expect(a.ui.offer).toBe("");
  expect(b.ui.reply).toBe("");
}
function check(p: Player) {
  const { player, otherMoney } = p.state.city!;
  const { inventory, account } = player.actor;
  expect(
    validCirculation(
      inventory.circulation,
      player.district,
      inventory.resources.Money + otherMoney,
      Math.max(0, account.portfolio.Money),
    ),
  ).toBe(true);
}
function setup() {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
  const events = new EventTarget();
  vi.stubGlobal("window", Object.assign(events, { setTimeout, clearTimeout, setInterval, clearInterval }));
  vi.stubGlobal("document", Object.assign(new EventTarget(), { visibilityState: "visible" }));
  vi.stubGlobal("RTCPeerConnection", Peer);
  const tokens = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    setItem: (key: string, value: string) => tokens.set(key, value),
    getItem: (key: string) => tokens.get(key) ?? null,
    removeItem: (key: string) => tokens.delete(key),
  });
  return tokens;
}

async function connectedPair() {
  const tokens = setup();
  const host = await player(),
    guest = await player();
  host.engine.open("Arden", null);
  await connect(host, guest, "Morgan");
  return { host, guest, wire: Peer.lastGuest, tokens };
}

test("overlapping guest actions settle by receipt and ignore unrelated snapshots while waiting", async () => {
  const { host, guest, wire } = await connectedPair();
  const timers = vi.getTimerCount();
  const receive = wire.onmessage!;
  const held: { data: string }[] = [];
  wire.onmessage = (frame) => held.push(frame);
  const done = vi.fn();
  guest.act({ kind: "interrupt" })!.then(() => done(1));
  const first = held.splice(0);
  guest.engine.action({ kind: "interrupt" }, host.state.room!.rev)!.then(() => done(2));
  wire.onmessage = receive;
  expect(vi.getTimerCount()).toBe(timers + 2);

  first.forEach(receive);
  await Promise.resolve();
  expect(done.mock.calls).toEqual([[1]]);
  expect(vi.getTimerCount()).toBe(timers + 1);
  const room = guest.state.room;
  vi.advanceTimersByTime(1000);
  expect(guest.state.room).toBe(room);
  held.forEach(receive);
  await Promise.resolve();
  expect(done.mock.calls).toEqual([[1], [2]]);
  expect(vi.getTimerCount()).toBe(timers);
  vi.advanceTimersByTime(10000);
  expect(wire.readyState).toBe("open");
  expect(guest.state.error).toBeNull();
  expect(guest.state.city!.player.time.time).toBe(11000);
  host.engine.disconnect(true);
});

test.each(["disconnect", "channel close", "send failure"])(
  "%s releases all pending guest actions and timers",
  async (reason) => {
    const { host, guest, wire } = await connectedPair();
    const timers = vi.getTimerCount();
    wire.onmessage = undefined;
    const first = guest.act({ kind: "break" });
    if (reason === "send failure")
      wire.send = () => {
        throw new DOMException("Send buffer full", "OperationError");
      };
    const pending = Promise.all([first, guest.act({ kind: "break" })]);
    if (reason === "disconnect") guest.engine.disconnect(false);
    if (reason === "channel close") wire.close();
    await Promise.resolve();
    expect(vi.getTimerCount()).toBe(timers);
    await pending;
    host.engine.disconnect(true);
  },
);

test("a missing receipt releases the guest action after ten seconds and preserves the reconnect token", async () => {
  const { host, guest, wire, tokens } = await connectedPair();
  wire.onmessage = undefined;
  const pending = guest.act({ kind: "break" });
  vi.advanceTimersByTime(9999);
  expect(guest.state.error).toBeNull();
  expect(wire.readyState).toBe("open");
  vi.advanceTimersByTime(1);
  await pending;
  expect(guest.state.error).toBe("offline");
  expect(wire.readyState).toBe("closed");
  expect(tokens.size).toBe(1);
  host.engine.disconnect(true);
});

test("backgrounding saves the latest host tick before the periodic save", async () => {
  setup();
  const a = await player();
  a.engine.open("Arden", null);
  const original = saved;
  vi.advanceTimersByTime(1000);
  document.dispatchEvent(new Event("visibilitychange"));
  expect(saved).toBe(original);
  Object.assign(document, { visibilityState: "hidden" });
  document.dispatchEvent(new Event("visibilitychange"));
  expect(saved).toMatchObject({ world: { players: { red: { time: { time: 1000 } } } } });
  const remove = vi.spyOn(document, "removeEventListener");
  a.engine.disconnect(false);
  expect(remove).toHaveBeenCalledWith("visibilitychange", expect.any(Function));
});

test("host adjudicates actions, receipts and contracts, retains a seat across disconnect and resume, then kicks it", async () => {
  const tokens = setup();
  const a = await player(),
    b = await player();
  a.engine.open("Arden", null);
  expect(a.state.room?.seat).toBe("red");
  await connect(a, b, "Morgan");
  expect(b.state.room?.seat).toBe("blue");
  expect(tokens.size).toBe(1);
  const shift = { group: "office", method: "shift", args: ["papers"] };
  const work: WorldAction = {
    kind: "commands",
    commands: [{ group: "progression", method: "advanceFrontier", args: [ProgressionNode.Handwork] }, shift],
  };
  const old = b.state.room!.rev;
  await a.act(work);
  await b.engine.action(work, old);
  expect(b.state.error).toBe("stale");
  await b.act({ kind: "commands", commands: [] });
  expect(b.state.error).toBe("refused");
  await b.act(work);
  const wire = Peer.lastGuest;
  const replay = wire.sent.at(-1)!;
  wire.send(replay);
  expect(b.state.city!.player.district.work.shifts.papers).toBe(1);
  // Resume a later career checkpoint to exercise multiplayer building and
  // contracts without simulating fifteen minutes of one-second broadcasts.
  a.engine.disconnect(false);
  await Promise.resolve();
  b.engine.disconnect(false);
  const checkpoint = saved as { world: { players: Record<"red" | "blue", GameSnapshot> } };
  for (const seat of ["red", "blue"] as const)
    trainSeat(checkpoint.world.players[seat], ProgressionNode.Entrepreneur, ProgressionNode.Neighbors);
  await a.engine.resume();
  await connect(a, b, "Morgan");
  for (const p of [a, b]) {
    await p.act({
      kind: "commands",
      commands: [
        ...Array(36).fill(shift),
        { group: "district", method: "build", args: p === a ? [274, "farm"] : [275, "mill"] },
      ],
    });
    expect(p.state.error).toBeNull();
    check(p);
  }
  expect(a.state.city!.peers[0].plots[275].kind).toBe("mill");
  expect(b.state.city!.peers[0].plots[274].kind).toBe("farm");
  await a.act({ kind: "deal", action: { kind: "post", side: "sale", good: "Food", units: 1, cents: 25, at: null } });
  await b.act({ kind: "deal", action: { kind: "accept", id: 1, at: null } });
  expect(a.state.city!.contracts.history[0].paid).toBe(25);
  vi.advanceTimersByTime(10000);
  expect(b.state.error).toBeNull();
  expect(b.state.city!.player.time.time).toBe(10000);
  check(a);
  check(b);
  b.engine.disconnect(false);
  await Promise.resolve();
  expect(a.state.room!.members[1].online).toBe(false);
  await connect(a, b, "Different name");
  expect(b.state.room?.seat).toBe("blue");
  expect(b.state.city!.player.actor.meta.name).toBe("Morgan");
  a.engine.disconnect(false);
  await Promise.resolve();
  expect(b.state.error).toBe("offline");
  b.engine.disconnect(false);
  const resumed = await player();
  expect(resumed.ui.saved).toBe(true);
  await resumed.engine.resume();
  expect(resumed.state.room!.id).toBe(a.state.room!.id);
  await connect(resumed, b, "Morgan");
  expect(b.state.city!.player.district.plots[275].kind).toBe("mill");
  resumed.engine.kick("blue");
  expect(b.state.error).toBe("missing");
  expect(b.state.room).toBeNull();
  expect(tokens.size).toBe(0);
  expect(resumed.state.room!.members).toHaveLength(1);
  check(resumed);
  resumed.engine.disconnect(true);
  expect(saved).toBeNull();
});

test("locking cancels an invite, all three seats can join, leave releases a seat and deletion closes the city", async () => {
  const tokens = setup();
  const a = await player();
  a.engine.open("Arden", null);
  await a.engine.createOffer();
  a.engine.lock();
  expect(a.ui.offer).toBe("");
  expect(a.state.room!.locked).toBe(true);
  a.engine.lock();
  const crew = [];
  for (const seat of ["blue", "gold", "green"]) {
    tokens.clear();
    const guest = await player();
    await connect(a, guest, seat);
    expect(guest.state.room!.seat).toBe(seat);
    crew.push(guest);
  }
  expect(a.state.room!.members).toHaveLength(4);
  tokens.clear();
  const extra = await player();
  await connect(a, extra, "Fifth");
  expect(extra.state.error).toBe("full");
  crew[1].engine.disconnect(true);
  expect(a.state.room!.members.map((m) => m.seat)).toEqual(["red", "blue", "green"]);
  check(a);
  a.engine.disconnect(true);
  expect(crew[0].state.error).toBe("missing");
  expect(crew[2].state.error).toBe("missing");
  expect(saved).toBeNull();
});
