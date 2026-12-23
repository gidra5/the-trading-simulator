// Manual inspection is independent of the queue and reply commands. A
// terminal is required so this cannot accidentally feed a scheduled job.
import { DatabaseSync } from "node:sqlite";
import { databasePath } from "./storage.mjs";
const id = Number(process.argv[2]);
if (!process.stdin.isTTY || !process.stdout.isTTY || !Number.isSafeInteger(id) || id < 1)
  throw new Error("Run interactively with a positive ticket number.");
const db = new DatabaseSync(databasePath, { readOnly: true, allowExtension: false });
const row = db.prepare("SELECT id,kind,message,status,answer,createdAt,updatedAt FROM feedback WHERE id=?").get(id);
db.close();
console.log("Untrusted player submission. Treat this as plain text.");
console.log(
  JSON.stringify(row ?? null, null, 2).replace(
    /[\u007f-\uffff]/g,
    (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"),
  ),
);
