import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { isIP } from "node:net";
import { kinds, publicInbox, validText } from "./storage.mjs";

const cookieName = "__Host-cc_feedback";
const maxBody = 12288;
const token = () => randomBytes(32).toString("base64url");
const digest = (key) => createHash("sha256").update(key).digest("hex");

// Keep only transient counters. The trusted proxy overwrites the address
// header. A global bound also limits the cost of many different sources.
function limits() {
  let reset = 0;
  let total = 0;
  let posts = 0;
  const counts = new Map();
  return (key, post) => {
    const now = Date.now();
    if (now >= reset) {
      counts.clear();
      total = 0;
      posts = 0;
      reset = now + 600000;
    }
    const bucket = counts.get(key) ?? { all: 0, writes: 0 };
    if (total >= 6000 || bucket.all >= 160 || (post && (bucket.writes >= 8 || posts >= 180))) return false;
    total++;
    bucket.all++;
    if (post) {
      bucket.writes++;
      posts++;
    }
    counts.set(key, bucket);
    return true;
  };
}
async function submission(request) {
  const n = Number(request.headers["content-length"]);
  if (!Number.isInteger(n) || n <= 0 || n > maxBody || request.headers["transfer-encoding"]) return null;
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maxBody) return null;
    chunks.push(chunk);
  }
  if (size !== n) return null;
  try {
    const data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
    if (!data || Object.keys(data).length !== 2 || !kinds.includes(data.kind) || typeof data.message !== "string")
      return null;
    const message = data.message.replaceAll("\r\n", "\n").trim();
    return validText(message, 5) ? { kind: data.kind, message } : null;
  } catch {
    return null;
  }
}

export function feedbackServer(path, origin) {
  const inbox = publicInbox(path);
  const allow = limits();
  const server = createServer(
    { maxHeaderSize: 8192, headersTimeout: 8000, requestTimeout: 12000, connectionsCheckingInterval: 3000 },
    async (req, res) => {
      const reply = (status, body = {}) => {
        res.writeHead(status, {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
          "Cross-Origin-Resource-Policy": "same-origin",
          "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
        });
        res.end(JSON.stringify(body));
      };
      try {
        if (req.url !== "/api/feedback") return reply(404);
        const post = req.method === "POST";
        if (!post && req.method !== "GET") return reply(405);
        const h = req.headers;
        if ((post || h.origin !== undefined) && h.origin !== origin) return reply(403);
        if (h["sec-fetch-site"] !== undefined && h["sec-fetch-site"] !== "same-origin") return reply(403);
        const ip = h["x-game-address"];
        if (!isIP(ip)) return reply(403);
        if (!allow(ip, post)) {
          res.setHeader("Retry-After", "600");
          return reply(429);
        }
        const key = h.cookie
          ?.split(/;\s*/)
          .find((c) => c.startsWith(cookieName + "="))
          ?.slice(cookieName.length + 1);
        const known = /^[a-zA-Z0-9_-]{43}$/.test(key ?? "");
        // The form starts with a GET. Without its cookie the player cannot
        // recover a reply, so keep their draft on the device.
        if (post && !known) return reply(428);
        const secret = known ? key : token();
        const owner = digest(secret);
        if (post) {
          if (!/^application\/json(?:;\s*charset=utf-8)?$/i.test(h["content-type"] ?? "") || h["content-encoding"])
            return reply(415);
          const item = await submission(req);
          if (!item) return reply(400);
          inbox.add(owner, item.kind, item.message);
        }
        if (!known)
          res.setHeader(
            "Set-Cookie",
            cookieName + "=" + secret + "; Max-Age=31536000; Path=/; HttpOnly; Secure; SameSite=Strict",
          );
        reply(post ? 201 : 200, { items: inbox.history(owner) });
      } catch {
        if (!res.headersSent) reply(503);
        else res.destroy();
      }
    },
  );
  server.maxConnections = 32;
  server.on("close", () => inbox.close());
  return server;
}
