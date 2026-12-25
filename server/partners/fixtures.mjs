import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { runnerImport } from "vite";

// Use the same qualification paths as the simulation without exposing grants
// in the service bundle, command registry or HTTP requests.
const { module } = await runnerImport(resolve("tests/trainSeat.ts"), {
  configFile: false,
  resolve: { alias: [{ find: /^solid-js$/, replacement: resolve("node_modules/solid-js/dist/solid.js") }] },
});
export const { trainSeat } = module;

export function roomPath(t) {
  const dir = mkdtempSync(join(tmpdir(), "partners-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return join(dir, "test.db");
}

// Pre-qualify the seats in a temporary SQLite save. The live room still
// processes jobs, settlement and the shared clock through regular commands.
export function trainRoom(path, id, courses) {
  const db = new DatabaseSync(path);
  try {
    const city = JSON.parse(db.prepare("SELECT city FROM rooms WHERE id=?").get(id).city);
    for (const [seat, skills] of Object.entries(courses)) trainSeat(city.players[seat], ...skills);
    db.prepare("UPDATE rooms SET city=? WHERE id=?").run(JSON.stringify(city), id);
  } finally {
    db.close();
  }
}
