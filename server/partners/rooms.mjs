import { DatabaseSync } from "node:sqlite";
import { randomBytes, randomInt } from "node:crypto";
import { seats, openWorld, joinWorld, removeFounder, simulateWorld, viewWorld } from "../../.partners-build/engine.mjs";

const invite = () => randomBytes(8).toString("hex").toUpperCase();
const expires = 30 * 86400000;
const roomLimit = 512;
const cityLimit = 2_500_000;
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
   city TEXT NOT NULL, host TEXT NOT NULL DEFAULT '', seed INTEGER NOT NULL DEFAULT 0,
   kind TEXT NOT NULL DEFAULT 'world'
  ) STRICT;
  CREATE TABLE IF NOT EXISTS members(
   room TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
   owner TEXT NOT NULL, seat TEXT NOT NULL, seen INTEGER NOT NULL,
   PRIMARY KEY(room,owner), UNIQUE(room,seat)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS receipts(
    room TEXT NOT NULL, owner TEXT NOT NULL, token TEXT NOT NULL, accepted INTEGER NOT NULL,
    PRIMARY KEY(room,owner,token),
    FOREIGN KEY(room,owner) REFERENCES members(room,owner) ON DELETE CASCADE
  ) STRICT;
  CREATE INDEX IF NOT EXISTS by_owner ON members(owner);
 `);
  const sql = (text) => db.prepare(text);
  if (
    !sql("PRAGMA table_info(rooms)")
      .all()
      .some((column) => column.name === "host")
  ) {
    db.exec(`
      BEGIN;
      ALTER TABLE rooms ADD COLUMN host TEXT NOT NULL DEFAULT '';
      ALTER TABLE rooms ADD COLUMN seed INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE rooms ADD COLUMN kind TEXT NOT NULL DEFAULT 'world';
      UPDATE rooms SET host=coalesce(json_extract(city,'$.players.red.actor.meta.name'),''),
        seed=coalesce(json_extract(city,'$.seed'),0),kind=coalesce(json_extract(city,'$.kind'),'');
      COMMIT;
    `);
  }
  const list = sql(
    "SELECT id,seat,updated,host,seed FROM rooms JOIN members ON id=room WHERE owner=? AND kind='world' ORDER BY updated DESC",
  );
  const team = sql("SELECT seat,seen FROM members WHERE room=?");
  const enter = sql("INSERT INTO members(room,owner,seat,seen) VALUES(?,?,?,?)");
  const member = sql("SELECT seat FROM members WHERE room=? AND owner=?");
  const room = sql("SELECT invite,locked,updated,elapsed,rev,version FROM rooms WHERE id=? AND kind='world'");
  const load = sql("SELECT city FROM rooms WHERE id=?");
  const touch = sql("UPDATE rooms SET updated=?,elapsed=? WHERE id=?");
  const create = sql(
    "INSERT INTO rooms(id,invite,locked,updated,elapsed,rev,version,city,host,seed,kind) VALUES(?,?,0,?,0,0,0,?,?,?,?) RETURNING invite,locked,elapsed,rev,version",
  );
  const find = sql("SELECT id FROM rooms WHERE invite=? AND locked=0 AND kind='world'");
  const update = sql("UPDATE rooms SET updated=?,elapsed=?,rev=?,version=?,invite=?,locked=?,city=? WHERE id=?");
  const heartbeat = sql("UPDATE members SET seen=? WHERE room=? AND owner=?");
  const receipt = sql("SELECT accepted FROM receipts WHERE room=? AND owner=? AND token=?");
  const remember = sql("INSERT INTO receipts(room,owner,token,accepted) VALUES(?,?,?,?)");
  const trim = sql(
    "DELETE FROM receipts WHERE rowid IN (SELECT rowid FROM receipts WHERE room=? AND owner=? ORDER BY rowid DESC LIMIT -1 OFFSET 16)",
  );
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
    function respond(seat, r, city, error) {
      if (op !== "open") heartbeat.run(now, id, key);
      return {
        id,
        seat,
        rev: r.rev,
        version: r.version,
        elapsed: r.elapsed,
        code: seat === "red" ? r.invite : null,
        locked: !!r.locked,
        members: team.all(id).map((m) => ({ seat: m.seat, online: now - m.seen <= 12000 })),
        city: city ? viewWorld(city, seat) : null,
        error,
      };
    }
    if (op === "open") {
      if (list.all(key).length >= 8 || count.get().n >= roomLimit) return failure("limit");
      id = randomBytes(12).toString("hex");
      const seed = randomInt(1, 0x100000000);
      const city = openWorld(request.snapshot, request.name, seed);
      if (!city) return failure("invalid");
      const data = JSON.stringify(city);
      if (data.length > cityLimit) return failure("limit");
      const r = create.get(id, invite(), now, data, city.players.red.actor.meta.name, city.seed, city.kind);
      enter.run(id, key, "red", now);
      return respond("red", r, city, null);
    }
    if (op === "join") {
      if (typeof request.code !== "string" || !/^[A-F0-9]{16}$/.test(request.code)) return failure("invite");
      id = find.get(request.code)?.id;
      if (!id) return failure("invite");
      if (!member.get(id, key)) {
        if (list.all(key).length >= 8) return failure("limit");
        const crew = team.all(id);
        const free = seats.find((s) => !crew.some((m) => m.seat === s));
        if (!free) return failure("full");
        enter.run(id, key, free, now);
        joined = true;
      }
    }
    if (typeof id !== "string" || id.length !== 24) return failure("missing");
    const seat = member.get(id, key)?.seat;
    if (!seat) return failure("missing");
    const r = room.get(id);
    const host = seat === "red";
    if (!r) return failure("missing");
    // No unattended catch-up. A departed crew gets at most one final heartbeat.
    const delta = Math.min(3000, Math.max(0, now - r.updated));
    const elapsed = r.elapsed + delta;
    const quantum = 1000;
    const cycles = Math.floor(elapsed / quantum);
    const remainder = elapsed % quantum;
    if (op === "sync" && !cycles) {
      r.elapsed = remainder;
      touch.run(now, r.elapsed, id);
      return respond(seat, r, request.version === r.version ? null : JSON.parse(load.get(id).city), null);
    }
    const city = JSON.parse(load.get(id).city);
    if (joined) {
      if (!joinWorld(city, seat, request.name)) {
        release.run(id, seat);
        return failure("invalid");
      }
      r.version++;
      r.rev++;
    }
    const removePartner = (who) => {
      if (!release.run(id, who).changes) return false;
      removeFounder(city, who);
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
    if (!["join", "sync", "act", "kick", "rotate", "lock"].includes(op)) return failure("invalid");
    r.elapsed = remainder;
    const controls = ["kick", "rotate", "lock"].includes(op);
    const act = op === "act";
    let error = null;
    if (controls && r.rev !== request.rev) error = "stale";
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
    // Retrying a lost response must never pay a wage or place an order twice.
    const token = act ? request.token : undefined;
    if (token !== undefined && (typeof token !== "string" || !/^[a-f0-9-]{36}$/.test(token))) return failure("invalid");
    const prior = token && receipt.get(id, key, token);
    if (prior && !prior.accepted) error = "refused";
    const command = act && !error && !prior;
    if (cycles || command) {
      const connected = team
        .all(id)
        .filter((m) => m.seat === seat || now - m.seen <= 12000)
        .map((m) => m.seat);
      const accepted = simulateWorld(city, cycles * quantum, seat, command ? request.action : null, connected);
      if (command && !accepted) error = "refused";
      if (cycles || accepted) r.version++;
    }
    if (command && token) {
      remember.run(id, key, token, Number(!error));
      trim.run(id, key);
    }
    const data = JSON.stringify(city);
    if (data.length > cityLimit) return failure("limit");
    update.run(now, r.elapsed, r.rev, r.version, r.invite, r.locked, data, id);
    return respond(seat, r, op === "sync" && request.version === r.version ? null : city, error);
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
