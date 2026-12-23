import { chmodSync, rmSync } from "node:fs";
import { partnersServer } from "./http.mjs";
const socket = "/run/capital-partners/public.sock";
if (!process.env.GAME_HOST) throw new Error("Missing GAME_HOST");
rmSync(socket, { force: true });
const server = partnersServer("/var/lib/capital-partners/cities.sqlite", "https://" + process.env.GAME_HOST);
server.listen(socket, () => chmodSync(socket, 0o660));
process.once("SIGTERM", () => server.close());
