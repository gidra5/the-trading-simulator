import { DatabaseSync, constants } from "node:sqlite";

export const kinds = ["bug", "feature", "other"];
export const states = ["new", "reviewing", "planned", "resolved", "declined", "answered"];
export const databasePath = "/var/lib/capital-feedback/inbox.sqlite";

export function openInbox(path) {
  const db = new DatabaseSync(path, { timeout: 1500, allowExtension: false });
  db.enableDefensive(true);
  db.exec(`
    PRAGMA trusted_schema=OFF;
    PRAGMA max_page_count=32768;
    CREATE TABLE IF NOT EXISTS feedback (
      id INTEGER PRIMARY KEY,
      owner TEXT NOT NULL CHECK(length(owner) = 64),
      kind TEXT NOT NULL CHECK(kind IN ('bug','feature','other')),
      message TEXT NOT NULL CHECK(length(message) BETWEEN 5 AND 2000),
      status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','reviewing','planned','resolved','declined','answered')),
      answer TEXT CHECK(length(answer) BETWEEN 1 AND 2000),
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS by_owner ON feedback(owner,id);
    CREATE INDEX IF NOT EXISTS by_status ON feedback(status,id);
  `);
  return db;
}

export function publicInbox(path) {
  const db = openInbox(path);
  // Only these operations can be compiled by the public process. There is
  // no HTTP command for editing status, posting answers or viewing all rows.
  db.setAuthorizer((action, table) => {
    const { SQLITE_OK, SQLITE_DENY, SQLITE_SELECT, SQLITE_READ, SQLITE_INSERT, SQLITE_FUNCTION } = constants;
    if (action === SQLITE_SELECT || action === SQLITE_FUNCTION) return SQLITE_OK;
    return table === "feedback" && (action === SQLITE_READ || action === SQLITE_INSERT) ? SQLITE_OK : SQLITE_DENY;
  });
  const create = db.prepare("INSERT INTO feedback (owner,kind,message,createdAt,updatedAt) VALUES (?,?,?,?,?)");
  const history = db.prepare(
    "SELECT id,kind,message,createdAt,updatedAt,status,answer FROM feedback WHERE owner=? ORDER BY id DESC LIMIT 50",
  );
  return {
    add(owner, kind, message) {
      const timestamp = new Date().toISOString();
      create.run(owner, kind, message, timestamp, timestamp);
    },
    history(owner) {
      return history.all(owner);
    },
    close() {
      db.close();
    },
  };
}

// Reject malformed Unicode, directional overrides, terminal controls and
// invisible formatting marks while preserving emoji, accents and newlines.
export function validText(value, min) {
  return (
    typeof value === "string" &&
    value.isWellFormed() &&
    Array.from(value).length >= min &&
    value.length <= 2000 &&
    !/[\p{Cc}\p{Bidi_Control}\u200B\uFEFF]/u.test(value.replaceAll("\n", ""))
  );
}
