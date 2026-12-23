import { batch, createSignal, onCleanup, onMount } from "solid-js";
import type { Action, City, Seat } from "./simulation";

export type Room = {
  id: string;
  seat: Seat;
  code: string | null;
  rev: number;
  version: number;
  elapsed: number;
  locked: boolean;
  members: { seat: Seat; online: boolean }[];
};
type Summary = { id: string; seat: Seat; seed: number; deliveries: number; updated: number };
type Failure =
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
type ResponseBody = Partial<Room> & { city?: City | null; rooms?: Summary[]; error?: Failure };
type Request =
  | { op: "create" }
  | { op: "join"; code: string }
  | { op: "sync"; id: string; version: number }
  | { op: "act"; action: Action }
  | { op: "lock" | "rotate" | "leave" }
  | { op: "kick"; seat: Seat };

export function connectCity() {
  const [rooms, setRooms] = createSignal<Summary[]>([]);
  const [room, setRoom] = createSignal<Room | null>(null);
  const [city, setCity] = createSignal<City | null>(null);
  const [error, warn] = createSignal<Failure | null>(null);
  const [busy, working] = createSignal(false);
  const [linked, online] = createSignal(false);
  let polling = false;
  let departed = false;
  let epoch = 0;
  const lobby = () => {
    ++epoch;
    setCity(null);
    setRoom(null);
    warn(null);
    void send(null);
  };
  const send = async (req: Request | null) => {
    const current = room();
    const poll = req?.op === "sync" && current !== null;
    if (departed || busy() || (poll && polling)) return false;
    if (poll) polling = true;
    else {
      working(true);
      warn(null);
    }
    const generation = epoch;
    try {
      const reply = await fetch("/api/partners", {
        method: req ? "POST" : "GET",
        mode: "same-origin",
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
        referrerPolicy: "strict-origin",
        headers: req ? { "Content-Type": "application/json" } : {},
        body: req ? JSON.stringify({ ...(current && { id: current.id, rev: current.rev }), ...req }) : undefined,
        signal: AbortSignal.timeout(10000),
      });
      if (reply.status === 428 || reply.status === 429) {
        if (epoch === generation) warn(reply.status === 428 ? "cookies" : "rates");
        return false;
      }
      if (!reply.ok || !reply.headers.get("content-type")?.includes("application/json")) throw new Error();
      const data: ResponseBody = await reply.json();
      if (departed || epoch !== generation) return false;
      if (poll && (room()?.rev !== current.rev || busy())) return false;
      batch(() => {
        online(true);
        if (!poll || data.error || error() === "offline" || error() === "rates") warn(data.error ?? null);
        if (data.rooms) {
          setRooms(data.rooms);
          setRoom(null);
          setCity(null);
        }
        if (data.error === "missing") {
          setRoom(null);
          setCity(null);
          setRooms(rooms().filter((r) => r.id !== current?.id));
        }
        if (data.city) setCity(data.city);
        if (data.id) setRoom(data as Room);
      });
      return !data.error;
    } catch {
      if (!departed && epoch === generation) {
        warn("offline");
        online(false);
      }
      return false;
    } finally {
      if (poll) polling = false;
      else working(false);
    }
  };
  const refresh = () => {
    const r = room();
    if (r && !document.hidden) void send({ op: "sync", id: r.id, version: r.version });
  };
  onMount(() => {
    void send(null);
    const id = setInterval(refresh, 1400);
    document.addEventListener("visibilitychange", refresh);
    onCleanup(() => {
      departed = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", refresh);
    });
  });
  return {
    room,
    city,
    rooms,
    busy,
    linked,
    error,
    warn,
    lobby,
    send,
    act: (action: Action) => send({ op: "act", action }),
  };
}
