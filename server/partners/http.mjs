import { createServer } from "node:http";
import { isIP } from "node:net";
import { createHash, randomBytes } from "node:crypto";
import { openRooms } from "./rooms.mjs";

const cookieName = "__Host-cc_partners";
const digest = (key) => createHash("sha256").update(key).digest("hex");
function quota() {
  let reset = 0,
    all = 0;
  const addresses = new Map();
  return (address, op, now) => {
    if (now >= reset) {
      reset = now + 60000;
      all = 0;
      addresses.clear();
    }
    const bucket = addresses.get(address) ?? { calls: 0, rooms: 0, joins: 0 };
    if (all >= 9000 || bucket.calls >= 480) return false;
    if ((op === "create" || op === "open") && ++bucket.rooms > 6) return false;
    if (op === "join" && ++bucket.joins > 24) return false;
    all++;
    bucket.calls++;
    addresses.set(address, bucket);
    return true;
  };
}
async function body(req) {
  const n = Number(req.headers["content-length"]);
  if (
    !Number.isInteger(n) ||
    n < 2 ||
    n > 512000 ||
    req.headers["transfer-encoding"] ||
    req.headers["content-encoding"]
  )
    return null;
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > n) return null;
    chunks.push(chunk);
  }
  try {
    const value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
    if (n > (value?.op === "open" ? 512000 : value?.op === "act" ? 16384 : 1024)) return null;
    // A starting save is data, never a set of keys to apply to an object.
    // Cap nesting before validation or any structured clone.
    const safe = (input, depth) =>
      depth <= 48 &&
      (input === null ||
        typeof input !== "object" ||
        Object.keys(input).every(
          (k) => !["__proto__", "prototype", "constructor"].includes(k) && safe(input[k], depth + 1),
        ));
    return safe(value, 0) ? value : null;
  } catch {
    return null;
  }
}

export function partnersServer(path, origin, clock = Date.now) {
  const rooms = openRooms(path);
  const allow = quota();
  const server = createServer(
    { maxHeaderSize: 8192, headersTimeout: 8000, requestTimeout: 12000, connectionsCheckingInterval: 3000 },
    async (req, res) => {
      const reply = (status, data = {}) => {
        res.writeHead(status, {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
          "Cross-Origin-Resource-Policy": "same-origin",
          "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
        });
        res.end(JSON.stringify(data));
      };
      try {
        if (req.url !== "/api/partners") return reply(404);
        const get = req.method === "GET";
        if (!get && req.method !== "POST") return reply(405);
        const h = req.headers;
        if ((!get || h.origin !== undefined) && h.origin !== origin) return reply(403);
        if (h["sec-fetch-site"] !== undefined && h["sec-fetch-site"] !== "same-origin") return reply(403);
        const address = h["x-game-address"];
        if (!isIP(address)) return reply(403);
        const cookie = h.cookie
          ?.split(/;\s*/)
          .find((c) => c.startsWith(cookieName + "="))
          ?.slice(cookieName.length + 1);
        const known = /^[a-zA-Z0-9_-]{43}$/.test(cookie ?? "");
        if (!get && !known) return reply(428);
        if (!get && !/^application\/json(?:;\s*charset=utf-8)?$/i.test(h["content-type"] ?? "")) return reply(415);
        const request = get ? { op: "lobby" } : await body(req);
        if (!request || typeof request.op !== "string") return reply(400);
        const now = clock();
        if (!allow(address, request.op, now)) return reply(429);
        const key = known ? cookie : randomBytes(32).toString("base64url");
        if (!known)
          res.setHeader(
            "Set-Cookie",
            cookieName + "=" + key + "; Max-Age=31536000; Path=/; HttpOnly; Secure; SameSite=Strict",
          );
        reply(200, rooms.command(digest(key), request, now));
      } catch {
        if (!res.headersSent) reply(503);
        else res.destroy();
      }
    },
  );
  server.maxConnections = 96;
  server.on("close", () => rooms.close());
  return server;
}
