import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "vite";
import { archive } from "./market-panel.mjs";
import { percentile } from "./market-statistics.ts";

const base = "6339628";
const seconds = 3600;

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

const started = performance.now();
const panel = await archive();
const extractionSeconds = (performance.now() - started) / 1000;
const all = panel.flatMap((group) => group.samples.map((sample) => sample.fields));
const classes = ["Crypto Spot", "Commodities", "Equity Perps"];
const byClass = classes.map((asset) =>
  panel.filter((group) => group.asset === asset).flatMap((group) => group.samples.map((sample) => sample.fields)),
);
const hours = [...new Set(panel.map((group) => group.hour))];
const files = panel.flatMap((group) => group.paths);
const packed = files.filter((path) => path.endsWith(".lzst")).length;
const symbols = Object.groupBy(
  panel.flatMap((group) => group.samples),
  (sample) => sample.symbol,
);
const coverage = Object.entries(symbols)
  .map(([name, samples]) => name + " (" + samples.length + ")")
  .join(", ");
assert(all.length >= 40 && byClass.every((group) => group.length));
const before = await simulate(true);
const after = await simulate(false);
const median = (samples, key) =>
  percentile(
    samples.map((row) => row[key]),
    0.5,
  );
const rows = Object.keys(before[0]).filter((key) => !["low", "high", "minDepth", "maxDepth"].includes(key));
function table(labels, columns, keys) {
  const line = (cells) => "| " + cells.join(" | ") + " |";
  return [
    line(["Statistic", ...labels]),
    line(["---", ...labels.map(() => "---:")]),
    ...keys.map((key) =>
      line([key, ...columns.map((column) => (key in column[0] ? median(column, key).toFixed(3) : "—"))]),
    ),
  ].join("\n");
}
function range(samples) {
  const min = (key) => Math.min(...samples.map((row) => row[key]));
  const max = (key) => Math.max(...samples.map((row) => row[key]));
  return `mid ${min("low").toFixed(4)}–${max("high").toFixed(4)}, ${min("minDepth")}–${max("maxDepth")} orders per side`;
}
const speed = 100 * (1 - median(after, "ms/tick") / median(before, "ms/tick"));
const report = `## ${new Date().toISOString().slice(0, 10)} · Milestone 14 · Phase 3 multi-day market calibration

Reproduce on the collector host with \`source ~/.nvm/nvm.sh && pnpm calibrate:market --write\` using Node ${process.version}. Omit \`--write\` to print only. Three workers read complete hourly files. The first run decodes the tape and caches per-instrument statistics in \`profiling/market-panel\`. Repeat runs hash the raw inputs and analysis code to reuse unchanged samples. Pass \`--refresh\` to force a fresh decode.

The initial extraction took 19m 20s on the shared collector host. This run spent ${extractionSeconds.toFixed(2)} seconds loading the panel, including input verification.

### Archive coverage

${hours.length} UTC hours across ${new Set(hours.map((h) => h.slice(0, 10))).size} dates, ${files.length} files (${packed} packed and ${files.length - packed} gzip), ${all.length} usable instrument-hours (${(all.length / 3).toFixed(1)}× the previous sample). Each window starts at the top of the hour and runs for 3,600 seconds.

- UTC starts — ${hours.map((hour) => hour + ":00Z").join(", ")}.
- Instrument-hours — ${coverage}.
- Class totals — ${classes.map((name, i) => name + " " + byClass[i].length).join(", ")}.

Each second uses the last available bid and ask, seeded with the first quote in the file. Both ends of the hour must have a quote within 30 seconds. We omit instrument-hours with undefined statistics, including motionless stretches with zero 10th-percentile volatility. Each column gives the median of individual instrument-hours or seeds. Returns are non-overlapping midpoint log changes in basis points. AC is Pearson autocorrelation. Abs AC uses absolute returns. VR divides interval variance by interval seconds times one-second variance. Each run has 60 one-minute returns. Five-minute volatility is the square root of the sum of squared one-second returns in each of 12 disjoint blocks. Max swing is the log high/low range in basis points.

Spread is relative to midpoint. Depth is distance to the same-side touch. Public zero-size updates include fills and positive updates include revisions. The simulator counts actual cancellations and adds. Gap, direction and size use spot prints, futures aggregate trades and individual simulated fills.

${table([...classes, "XAU only"], [...byClass, symbols.XAUUSDT.map((s) => s.fields)], Object.keys(all[0]))}

### Preset calibration

Gold uses XAU alone because silver has a much wider tick. Equity and crypto use the class medians. To retain playable quotes, each preset scales the default price distances by the square root of its one-second volatility relative to the panel, and market order intensity by the square root of that distance factor. A quarter of the spread threshold follows the square root of relative median spread. Size dispersion follows the square root of relative size CV. Same-side excitation is 0.24 plus 0.065 times sign AC1. These are scaled profiles, so their absolute spreads and trade sizes differ from the exchange.

### One-hour replay

The benchmark builds \`${base}\` and the working tree separately. Each revision runs seeds 17, 42 and 314 at 200 ms per tick after 30 seconds of warmup. Timing uses a separate run without recording trades. Wall time includes contention on the live host. CPU time sums process user and system time. Retained heap change and ending process RSS follow forced GC. Median tick time ${speed >= 0 ? "fell" : "rose"} by ${Math.abs(speed).toFixed(1)}%. Milestone 13 had ${range(before)}. Phase 3 had ${range(after)}.

${table(["Archive (all)", "Milestone 13", "Phase 3"], [all, before, after], rows)}

The active regime moves to calm or turbulent with equal probability. Each returns to active. Transitions average 250 trading seconds apart. Calm and turbulent sweep rates are 0.65× and 1.38× baseline, with quote distances of 0.85× and 1.15×. Makers replenish faster in calm stretches and cancel more often in turbulence. Headlines decay across transitions. Both sides use identical regime multipliers and integrated Hawkes rows remain capped at 0.76. The game retains wider spreads and larger one-second moves for readable candles. Three seeds and 60 one-minute observations per seed leave longer-lag estimates noisy.

`;
for (const row of after) {
  assert(row.minDepth > 0 && row.maxDepth < 1024 && row.low > 0.85 && row.high < 1.2);
}
for (const [step, lags] of [
  [1, [1, 3, 5, 10]],
  [5, [1, 3, 5, 10]],
  [15, [1, 3, 5]],
  [60, [1]],
]) {
  for (const lag of lags) {
    const key = step + "s abs AC" + lag;
    assert(median(after, key) > 0, key);
  }
}
assert(median(after, "5m Vol p90/p10") > 1.5);
console.log(report);
if (process.argv.includes("--write")) {
  const path = "docs/simulation-profiling.md";
  await writeFile(path, report + (await readFile(path, "utf8")));
}
