import { chmodSync, rmSync } from "node:fs";
import { feedbackServer } from "./http.mjs";
import { databasePath } from "./storage.mjs";

const socket = "/run/capital-feedback/public.sock";
if (!process.env.GAME_HOST) throw new Error("Missing GAME_HOST");
rmSync(socket, { force: true });
const server = feedbackServer(databasePath, "https://" + process.env.GAME_HOST);
server.listen(socket, () => chmodSync(socket, 0o660));
process.once("SIGTERM", () => server.close());
