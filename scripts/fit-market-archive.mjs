import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createReadStream } from "node:fs";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createInterface } from "node:readline";
import { createGunzip } from "node:zlib";
import { build } from "vite";
import { percentile, tape } from "./market-statistics.ts";

const base = "c6ee82f120e82def60890b1bb96959cf64b5146f";
const hour = "2026-12-24T15";
const start = Date.parse(hour + ":01:00Z");
const seconds = 1800;
const directory = "/var/lib/btc-collector/archive/binance-event-tape";

async function stream(feed, consume) {
  const dir = resolve(directory, feed);
  const name = (await readdir(dir)).find((name) => name.startsWith(hour + ".") && /\.jsonl\.(gz|lzst)$/.test(name));
  assert(name, "Missing " + hour + " for " + feed);
  const path = resolve(dir, name);
  if (name.endsWith(".gz")) {
    const input = createReadStream(path, { highWaterMark: 1024 * 1024 });
    try {
      for await (const line of createInterface({ input: input.pipe(createGunzip({ chunkSize: 256 * 1024 })) }))
        if (!consume(line)) return;
    } finally {
      input.destroy();
    }
  } else {
    // MKT-LZST2 is a framed collector format, not a bare zstd stream.
    const { readArchive } = await import("/opt/btc-collector/scripts/lib/lossless-archive.ts");
    const done = new Error();
    try {
      await readArchive(path, async (block) => {
        for (const line of block.toString().trimEnd().split("\n")) if (!consume(line)) throw done;
      });
    } catch (error) {
      if (error === done) return;
      throw error;
    }
  }
  throw Error("Incomplete window in " + name);
}

async function archive() {
  const samples = [];
  for (const [feeds, symbols] of [
    [["spot-public-000"], ["BTCUSDT", "ETHUSDT", "SOLUSDT"]],
    [["usdm-futures-public-001", "usdm-futures-market-001"], ["XAUUSDT"]],
    [
      ["usdm-futures-public-002", "usdm-futures-market-002"],
      ["NVDAUSDT", "GOOGLUSDT"],
    ],
  ]) {
    const books = new Map(symbols.map((symbol) => [symbol, { data: tape(), next: 0 }]));
    for (const feed of feeds)
      await stream(feed, (line) => {
        const { payload: p, recordedAt } = JSON.parse(line);
        const elapsed = recordedAt - start;
        if (elapsed > seconds * 1000) return false;
        const book = books.get(p.symbol);
        if (!book || p.kind !== "wire" || p.deliveryRole !== "active") return true;
        const { data: d } = JSON.parse(p.raw);
        if (p.stream.endsWith("@bookTicker")) {
          while (book.next < elapsed) {
            assert(book.bid && book.ask > book.bid);
            book.data.quote(book.bid, book.ask);
            book.next += 1000;
          }
          book.bid = +d.b;
          book.ask = +d.a;
        } else if (elapsed > 0 && (d.e === "trade" || d.e === "aggTrade")) {
          book.data.trade(d.T, d.m ? -1 : 1, +d.q);
        } else if (elapsed > 0 && d.e === "depthUpdate") {
          for (const [price, size] of d.b) book.data.depth(+price, book.bid, +size);
          for (const [price, size] of d.a) book.data.depth(+price, book.ask, +size);
        }
        return true;
      });
    for (const [symbol, book] of books) {
      assert(book.next >= seconds * 1000 - 5000, "Missing quotes for " + symbol);
      while (book.next <= seconds * 1000) {
        book.data.quote(book.bid, book.ask);
        book.next += 1000;
      }
      const result = book.data.stats();
      assert(Object.values(result).every(Number.isFinite), "Missing data for " + symbol);
      samples.push(result);
    }
  }
  return samples;
}

// Compile both revisions in isolation. No checkout or modification of the live source.
async function simulate(old) {
  const temp = await mkdtemp(resolve(".fit-market-"));
  try {
    if (old) {
      const files = execFileSync("git", ["archive", base, "src"], { maxBuffer: 64 * 1024 * 1024 });
      execFileSync("tar", ["-x", "-C", temp], { input: files });
    }
    await build({
      configFile: false,
      publicDir: false,
      resolve: { alias: old ? [{ find: /^\.\.\/src\//, replacement: temp + "/src/" }] : [] },
      logLevel: "silent",
      build: {
        ssr: resolve("scripts/benchmark-market.ts"),
        outDir: temp,
        emptyOutDir: false,
        rolldownOptions: { output: { entryFileNames: "run.mjs" } },
      },
    });
    return JSON.parse(
      execFileSync(process.execPath, ["--conditions=browser", "--expose-gc", temp + "/run.mjs", String(seconds)], {
        stdio: ["ignore", "pipe", "inherit"],
      }),
    );
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

const targets = await archive();
const before = await simulate(true);
const after = await simulate(false);
const median = (samples, key) =>
  percentile(
    samples.map((row) => row[key]),
    0.5,
  );
const rows = Object.keys(before[0]).filter((key) => !["low", "high", "minDepth", "maxDepth"].includes(key));
const table = rows.map((key) => {
  const cells = [targets, before, after].map((samples) => (key in samples[0] ? median(samples, key).toFixed(3) : "—"));
  return "| " + [key, ...cells].join(" | ") + " |";
});
function range(samples) {
  const min = (key) => Math.min(...samples.map((row) => row[key]));
  const max = (key) => Math.max(...samples.map((row) => row[key]));
  return `mid ${min("low").toFixed(4)}–${max("high").toFixed(4)}, ${min("minDepth")}–${max("maxDepth")} orders per side`;
}
const speed = 100 * (1 - median(after, "ms/tick") / median(before, "ms/tick"));
const report = `## ${new Date().toISOString().slice(0, 10)} · Phase 2 exchange calibration against the live archive

Run \`source ~/.nvm/nvm.sh && pnpm calibrate:market\` on the collector host with Node ${process.version}. Add \`--write\` to prepend a new measurement. The script reads the 2026-12-24 15:01–15:31 UTC window for BTC, ETH and SOL spot and XAU, NVDA and GOOGL perpetuals against USDT. It uses the collector's read-only decoder for packed MKT-LZST2 files.

Each column reports the median of individual instrument or seed statistics. The benchmark builds \`${base.slice(0, 7)}\` and the working tree separately and runs createGame with seeds 17, 42 and 314 at 200 ms per tick for 30 minutes after 30 seconds of warmup. Timing uses a separate run without trade recording. Heap change and ending process RSS follow forced GC. Median tick time ${speed >= 0 ? "fell" : "rose"} by ${Math.abs(speed).toFixed(1)}%. Milestone 11 had ${range(before)}. Phase 2 had ${range(after)}.

Each second uses the last available bid and ask. Returns are non-overlapping log changes in the midpoint, in basis points. AC is Pearson autocorrelation and abs AC uses absolute returns. VR divides the interval variance by interval seconds times one-second variance. The 60-second estimates use only 30 observations per series. Spreads are relative to the midpoint. Depth measures absolute distance to the same-side touch. Public depth updates only approximate placements and cancellations. Zero-size updates include fills and positive updates include revisions. The simulator counts actual cancellations and adds. Gap and size statistics use spot trade prints, futures aggregate trades and individual simulator fills, including simultaneous fills in a sweep.

| Statistic | Archive | Milestone 11 | Phase 2 |
| --- | ---: | ---: | ---: |
${table.join("\n")}

With the maker skew coefficient at 2.25, a persistent institutional order shifts flow between buyers and sellers without changing total baseline activity. Faster same-side Hawkes sweeps still have an integrated excitation row bound of 0.76. Makers improve quotes in smaller steps so a single quote is less likely to erase a sweep. Spreads and one-second moves remain wider than the archive for playable candles.

`;
console.log(report);
if (process.argv.includes("--write")) {
  const path = "docs/simulation-profiling.md";
  await writeFile(path, report + (await readFile(path, "utf8")));
}
