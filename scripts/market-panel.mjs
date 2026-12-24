import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createReadStream, existsSync } from "node:fs";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createInterface } from "node:readline";
import { Worker, workerData, parentPort } from "node:worker_threads";
import { createGunzip } from "node:zlib";
import { tape } from "./market-statistics.ts";

const directory = "/var/lib/btc-collector/archive/binance-event-tape";
const cache = resolve("profiling/market-panel");
const sessions = ["13T08", "18T19", "20T02", "22T19", "23T23", "24T02", "24T08", "24T15"];
const groups = [
  { asset: "Crypto Spot", feeds: ["spot-public-000"], symbols: ["BTCUSDT", "ETHUSDT", "SOLUSDT"] },
  {
    asset: "Commodities",
    feeds: ["usdm-futures-public-001", "usdm-futures-market-001"],
    symbols: ["XAUUSDT", "XAGUSDT"],
  },
  {
    asset: "Equity Perps",
    feeds: ["usdm-futures-public-002", "usdm-futures-market-002"],
    symbols: ["NVDAUSDT", "GOOGLUSDT", "METAUSDT", "BABAUSDT"],
  },
];

async function stream(path, consume) {
  if (path.endsWith(".gz")) {
    const input = createReadStream(path, { highWaterMark: 1024 * 1024 });
    const output = input.pipe(createGunzip({ chunkSize: 256 * 1024 }));
    for await (const line of createInterface({ input: output })) consume(line);
  } else {
    const { readArchive } = await import("/opt/btc-collector/scripts/lib/lossless-archive.ts");
    await readArchive(path, async (block) => {
      for (const line of block.toString().trimEnd().split("\n")) consume(line);
    });
  }
}

async function extract({ hour, symbols, paths }) {
  const start = Date.parse(hour + ":00:00Z");
  const symbolField = '"symbol":"';
  const recordedAt = '{"recordedAt":'.length;
  const books = new Map(symbols.map((symbol) => [symbol, { data: tape(), next: 0 }]));
  for (const path of paths) {
    let first = Infinity,
      last = -Infinity;
    await stream(path, (line) => {
      // Collector records start with the millisecond timestamp. Filter by
      // symbol before decoding the much larger nested wire payload.
      const elapsed = Number(line.slice(recordedAt, line.indexOf(","))) - start;
      first = Math.min(first, elapsed);
      last = Math.max(last, elapsed);
      const offset = line.indexOf(symbolField) + symbolField.length;
      const symbol = line.slice(offset, line.indexOf('"', offset));
      const book = books.get(symbol);
      if (!book) return;
      const { payload: p } = JSON.parse(line);
      if (p.kind !== "wire" || p.deliveryRole !== "active") return;
      const { data: d } = JSON.parse(p.raw);
      if (p.stream.endsWith("@bookTicker")) {
        if (!book.bid) {
          book.first = elapsed;
          book.bid = +d.b;
          book.ask = +d.a;
        }
        while (book.next < elapsed) {
          book.data.quote(book.bid, book.ask);
          book.next += 1000;
        }
        book.bid = +d.b;
        book.ask = +d.a;
        book.last = elapsed;
      } else if (d.e === "trade" || d.e === "aggTrade") {
        book.data.trade(d.T, d.m ? -1 : 1, +d.q);
      } else if (d.e === "depthUpdate" && book.bid) {
        for (const [price, size] of d.b) book.data.depth(+price, book.bid, +size);
        for (const [price, size] of d.a) book.data.depth(+price, book.ask, +size);
      }
    });
    assert(
      first >= 0 && first < 5000 && last > 3595000 && last < 3600000,
      "Incomplete " + path + " " + first + " " + last,
    );
  }
  const samples = [];
  for (const [symbol, book] of books) {
    while (book.next <= 3600000) {
      book.data.quote(book.bid, book.ask);
      book.next += 1000;
    }
    const fields = book.data.stats();
    const missing = Object.keys(fields).filter((key) => !Number.isFinite(fields[key]));
    if (book.first < 30000 && book.last > 3570000 && !missing.length) samples.push({ symbol, fields });
    else console.error("Inactive", hour, symbol, book.first, book.last, missing);
  }
  return samples;
}

if (parentPort) parentPort.postMessage(await extract(workerData));

export async function archive() {
  await mkdir(cache, { recursive: true });
  const code = Buffer.concat(
    await Promise.all(
      ["./market-panel.mjs", "./market-statistics.ts"].map((path) => readFile(new URL(path, import.meta.url))),
    ),
  );
  const tasks = sessions.flatMap((session) => groups.map((group) => ({ ...group, hour: "2026-12-" + session })));
  const panel = [];
  async function next() {
    while (tasks.length) {
      const { hour, asset, feeds, symbols } = tasks.shift();
      const paths = [];
      const hash = createHash("sha256").update(code);
      for (const feed of feeds) {
        const dir = resolve(directory, feed);
        const files = (await readdir(dir)).filter(
          (name) => name.startsWith(hour + ".") && /\.jsonl\.(gz|lzst)$/.test(name),
        );
        assert.equal(files.length, 1, feed + " " + hour);
        const path = resolve(dir, files[0]);
        paths.push(path);
        for await (const chunk of createReadStream(path, { highWaterMark: 1024 * 1024 })) hash.update(chunk);
      }
      const file = resolve(cache, hash.digest("hex") + ".json");
      let samples;
      if (existsSync(file) && !process.argv.includes("--refresh")) {
        samples = JSON.parse(await readFile(file, "utf8"));
      } else {
        console.error("Extracting", hour, asset);
        samples = await new Promise((done, fail) => {
          const worker = new Worker(new URL(import.meta.url), { workerData: { hour, paths, symbols } });
          worker.once("message", done);
          worker.once("error", fail);
        });
        await writeFile(file, JSON.stringify(samples));
      }
      panel.push({ hour, asset, paths, samples });
    }
  }
  await Promise.all([next(), next(), next()]);
  return panel.sort((a, b) => a.hour.localeCompare(b.hour) || a.asset.localeCompare(b.asset));
}
