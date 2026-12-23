import { DatabaseSync } from "node:sqlite";
import { randomBytes, randomInt } from "node:crypto";
import {
  seats,
  startCity,
  simulate,
  openWorld,
  joinWorld,
  removeFounder,
  simulateWorld,
  viewWorld,
} from "../../.partners-build/engine.mjs";

const invite = () => randomBytes(8).toString("hex").toUpperCase();
const expires = 30 * 86400000;
const roomLimit = 512;
const failure = (error) => ({ error });

// One service owns all writes. Reads and updates below run synchronously, with
// no asynchronous boundaries between checking the revision and committing it.
export function openRooms(path) {
  const db = new DatabaseSync(path, { allowExtension: false });
  db.enableDefensive(true);
  db.exec(`
  PRAGMA trusted_schema=OFF;
  PRAGMA journal_mode=WAL;
  PRAGMA synchronous=NORMAL;
  PRAGMA foreign_keys=ON;
  PRAGMA max_page_count=65536;
  CREATE TABLE IF NOT EXISTS rooms(
   id TEXT PRIMARY KEY, invite TEXT UNIQUE NOT NULL, locked INTEGER NOT NULL,
   updated INTEGER NOT NULL, elapsed INTEGER NOT NULL, rev INTEGER NOT NULL, version INTEGER NOT NULL,
   city TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS members(
   room TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
   owner TEXT NOT NULL, seat TEXT NOT NULL, seen INTEGER NOT NULL,
   PRIMARY KEY(room,owner), UNIQUE(room,seat)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS by_owner ON members(owner);
 `);
  const sql = (text) => db.prepare(text);
  const list = sql(
    "SELECT id,seat,updated,json_extract(city,'$.kind') kind,json_extract(city,'$.players.red.actor.meta.name') host,json_extract(city,'$.seed') seed,json_extract(city,'$.district.deliveries') deliveries FROM rooms JOIN members ON id=room WHERE owner=? ORDER BY updated DESC",
  );
  const team = sql("SELECT seat,seen FROM members WHERE room=?");
  const enter = sql("INSERT INTO members(room,owner,seat,seen) VALUES(?,?,?,?)");
  const member = sql("SELECT seat FROM members WHERE room=? AND owner=?");
  const room = sql("SELECT * FROM rooms WHERE id=?");
  const create = sql("INSERT INTO rooms VALUES(?,?,0,?,0,0,0,?)");
  const find = sql("SELECT id FROM rooms WHERE invite=? AND locked=0");
  const update = sql("UPDATE rooms SET updated=?,elapsed=?,rev=?,version=?,invite=?,locked=?,city=? WHERE id=?");
  const heartbeat = sql("UPDATE members SET seen=? WHERE room=? AND owner=?");
  const release = sql("DELETE FROM members WHERE room=? AND seat=?");
  const closeRoom = sql("DELETE FROM rooms WHERE id=?");
  const prune = sql("DELETE FROM rooms WHERE updated<?");
  const count = sql("SELECT COUNT(*) AS n FROM rooms");
  let sweep = 0;
  function session(key, request, now) {
    if (now >= sweep) {
      prune.run(now - expires);
      sweep = now + 3600000;
    }
    const { op } = request;
    if (op === "lobby") return { rooms: list.all(key) };
    let id = request.id,
      joined = false;
    if (op === "create" || op === "open") {
      if (list.all(key).length >= 8 || count.get().n >= roomLimit) return failure("limit");
      id = randomBytes(12).toString("hex");
      const seed = randomInt(1, 0x100000000);
      const city = op === "open" ? openWorld(request.snapshot, request.name, seed) : startCity(seed);
      if (!city) return failure("invalid");
      create.run(id, invite(), now, JSON.stringify(city));
      enter.run(id, key, "red", now);
    } else if (op === "join") {
      if (typeof request.code !== "string" || !/^[A-F0-9]{16}$/.test(request.code)) return failure("invite");
      id = find.get(request.code)?.id;
      if (!id) return failure("invite");
      if (!member.get(id, key)) {
        if (list.all(key).length >= 8) return failure("limit");
        const crew = team.all(id);
        const free = seats.find((s) => !crew.some((m) => m.seat === s));
        if (!free) return failure("full");
        if (request.name && JSON.parse(room.get(id).city).kind !== "world") return failure("invite");
        enter.run(id, key, free, now);
        joined = true;
      }
    }
    if (typeof id !== "string" || id.length !== 24) return failure("missing");
    const seat = member.get(id, key)?.seat;
    if (!seat) return failure("missing");
    const r = room.get(id);
    const host = seat === "red";
    const city = JSON.parse(r.city);
    const world = city.kind === "world";
    if (world && joined) {
      if (!joinWorld(city, seat, request.name)) {
        release.run(id, seat);
        return failure("invalid");
      }
      r.version++;
    }
    const removePartner = (who) => {
      if (!release.run(id, who).changes) return false;
      if (world) {
        removeFounder(city, who);
        r.version++;
        return true;
      }
      // Preserve the seat's shift cooldown so leaving and rejoining cannot
      // generate free goods. The next partner starts their own record.
      Object.assign(city.team[who], { shifts: 0, builds: 0, deliveries: 0 });
      city.log = city.log.filter((event) => event.seat !== who);
      r.version++;
      return true;
    };
    if (op === "leave") {
      if (host) closeRoom.run(id);
      else {
        removePartner(seat);
        update.run(r.updated, r.elapsed, r.rev + 1, r.version, r.invite, r.locked, JSON.stringify(city), id);
      }
      return { rooms: list.all(key) };
    }
    if (!["create", "open", "join", "sync", "act", "kick", "rotate", "lock"].includes(op)) return failure("invalid");
    // No unattended catch-up. A departed crew gets at most one final heartbeat.
    const delta = Math.min(3000, Math.max(0, now - r.updated));
    r.elapsed += delta * city.speed;
    const quantum = world ? 1000 : 6000;
    const cycles = Math.floor(r.elapsed / quantum);
    r.elapsed %= quantum;
    const controls = ["kick", "rotate", "lock"].includes(op);
    const act = op === "act";
    let error = null;
    if (!world && (controls || act) && r.rev !== request.rev) error = "stale";
    if (controls && !host) error = "forbidden";
    if (controls && !error) {
      if (op === "kick") {
        if (!seats.includes(request.seat) || request.seat === "red" || !removePartner(request.seat))
          return failure("invalid");
        r.invite = invite();
      }
      if (op === "rotate") r.invite = invite();
      if (op === "lock") r.locked = Number(!r.locked);
      r.rev++;
    }
    const command = act && !error;
    if (world && (cycles || command)) {
      const connected = team
        .all(id)
        .filter((m) => m.seat === seat || now - m.seen <= 12000)
        .map((m) => m.seat);
      const accepted = simulateWorld(city, cycles * quantum, seat, command ? request.action : null, connected);
      if (accepted) r.rev++;
      else if (command) error = "refused";
      if (cycles || accepted) r.version++;
    } else if (!world && (cycles || command || !city.circulation)) {
      const accepted = simulate(city, cycles, seat, command ? request.action : null);
      if (accepted) r.rev++;
      else if (command) error = "refused";
      if (cycles || accepted) r.version++;
    }
    const data = JSON.stringify(city);
    if (data.length > (world ? 2500000 : 420000)) return failure("limit");
    update.run(now, r.elapsed, r.rev, r.version, r.invite, r.locked, data, id);
    heartbeat.run(now, id, key);
    return {
      id,
      seat,
      rev: r.rev,
      version: r.version,
      elapsed: r.elapsed,
      code: host ? r.invite : null,
      locked: !!r.locked,
      members: team.all(id).map((m) => ({ seat: m.seat, online: now - m.seen <= 12000 })),
      city: op === "sync" && request.version === r.version ? null : world ? viewWorld(city, seat) : city,
      error,
    };
  }
  const command = (key, request, now) => {
    db.exec("BEGIN IMMEDIATE");
    try {
      const reply = session(key, request, now);
      db.exec(reply.error === "limit" ? "ROLLBACK" : "COMMIT");
      return reply;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  };
  return { command, close: () => db.close() };
}
