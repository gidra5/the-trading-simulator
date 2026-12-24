import { build } from "vite";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const tempDir = resolve(root, "node_modules/.cache/simulation-profile");
const entry = resolve(tempDir, "entry.ts");
const outFile = resolve(tempDir, "entry.mjs");
const tickMs = 200;
const sampleEveryTicks = 50;
const orderBookDeltaSnapshotInterval = Number(process.env.SIM_ORDER_BOOK_DELTA_INTERVAL);
const orderBookDeltaSnapshotFanout = Number(process.env.SIM_ORDER_BOOK_DELTA_FANOUT);
const orderBookDeltaSnapshotLevels = Number(process.env.SIM_ORDER_BOOK_DELTA_LEVELS);
const randomSeed = Number(process.env.SIM_RANDOM_SEED);
const orderBookRegionResolution = (process.env.SIM_ORDER_BOOK_REGION_RESOLUTION ?? "")
  .split("x")
  .map((value) => Number(value));

const durations = process.argv
  .slice(2)
  .map((value) => Number(value))
  .filter((value) => Number.isFinite(value) && value > 0);
const durationMinutes = durations.length > 0 ? durations : [1, 2, 3, 5];

await rm(tempDir, { recursive: true, force: true });
await mkdir(tempDir, { recursive: true });

await writeFile(
  entry,
  `
import { createRoot } from "solid-js";
import { performance } from "node:perf_hooks";
import { createGame } from ${JSON.stringify(resolve(root, "src/routes/game/createGame.ts"))};

const formatMb = (bytes: number) => bytes / 1024 / 1024;
const orderBookDeltaSnapshotInterval = ${JSON.stringify(orderBookDeltaSnapshotInterval)};
const orderBookDeltaSnapshotFanout = ${JSON.stringify(orderBookDeltaSnapshotFanout)};
const orderBookDeltaSnapshotLevels = ${JSON.stringify(orderBookDeltaSnapshotLevels)};
const randomSeed = ${JSON.stringify(randomSeed)};
const resolutionInput = ${JSON.stringify(orderBookRegionResolution)};
const regionResolution: [number, number] = [
  Number.isFinite(resolutionInput[0]) && resolutionInput[0] > 0 ? Math.floor(resolutionInput[0]) : 120,
  Number.isFinite(resolutionInput[1]) && resolutionInput[1] > 0 ? Math.floor(resolutionInput[1]) : 120,
];

export const runProfile = (durations: number[]) =>
  durations.map((minutes) =>
    createRoot((dispose) => {
      try {
        const game = createGame();
        if (Number.isFinite(randomSeed)) game.settings.setSeed(Math.floor(randomSeed));
        if (Number.isFinite(orderBookDeltaSnapshotInterval) && orderBookDeltaSnapshotInterval > 0)
          game.settings.setDeltaSnapshotInterval(orderBookDeltaSnapshotInterval);
        if (Number.isFinite(orderBookDeltaSnapshotFanout) && orderBookDeltaSnapshotFanout >= 2)
          game.settings.setOrderBookFanout(orderBookDeltaSnapshotFanout);
        if (Number.isFinite(orderBookDeltaSnapshotLevels) && orderBookDeltaSnapshotLevels > 0)
          game.settings.setOrderBookLevels(orderBookDeltaSnapshotLevels);

        const ticks = Math.round((minutes * 60 * 1000) / ${tickMs});
        const samples = [];
        let tickTimeMs = 0;

        globalThis.gc?.();
        const startMemory = process.memoryUsage();
        const start = performance.now();

        for (let tick = 1; tick <= ticks; tick += 1) {
          const tickStart = performance.now();
          game.simulation.tick(${tickMs});
          tickTimeMs += performance.now() - tickStart;

          if (tick % ${sampleEveryTicks} === 0 || tick === ticks) {
            const memory = process.memoryUsage();
            samples.push({
              tick,
              simulatedSeconds: (tick * ${tickMs}) / 1000,
              heapUsedMb: formatMb(memory.heapUsed),
              rssMb: formatMb(memory.rss),
              spread: game.market.marketPriceSpread(),
            });
          }
        }

        globalThis.gc?.();
        const endMemory = process.memoryUsage();
        const elapsedMs = performance.now() - start;
        const histogram = game.market.getOrderBookHistogram({
          price: [0, 2],
          priceScale: "linear",
          resolution: 200,
        }, null);
        const depthSize = histogram.reduce((total, item) => total + item.size, 0);
        const regionEnd = game.time.time();
        const regionStart = Math.max(0, regionEnd - minutes * 60 * 1000);
        const regionWindowMs = Math.min(60 * 1000, Math.max(regionEnd - regionStart, 1));
        const regionIterations = 25;
        let fullRegionTimeMs = 0;
        let tailRegionTimeMs = 0;

        for (let index = 0; index < regionIterations; index += 1) {
          const fullStart = performance.now();
          game.market.getOrderBookRegion({
            timestamp: [regionStart, regionEnd],
            price: [0, 2],
            priceScale: "linear",
            resolution: regionResolution,
          });
          fullRegionTimeMs += performance.now() - fullStart;

          const tailStart = performance.now();
          game.market.getOrderBookRegion({
            timestamp: [regionEnd - regionWindowMs, regionEnd],
            price: [0, 2],
            priceScale: "linear",
            resolution: regionResolution,
          });
          tailRegionTimeMs += performance.now() - tailStart;
        }

        return {
          minutes,
          ticks,
          elapsedMs,
          tickTimeMs,
          avgTickMs: tickTimeMs / ticks,
          ticksPerSecondWall: ticks / (elapsedMs / 1000),
          startHeapUsedMb: formatMb(startMemory.heapUsed),
          endHeapUsedMb: formatMb(endMemory.heapUsed),
          endRssMb: formatMb(endMemory.rss),
          heapGrowthMb: formatMb(endMemory.heapUsed - startMemory.heapUsed),
          depthSize,
          orderBookRegion: {
            iterations: regionIterations,
            resolution: regionResolution,
            fullRangeAvgMs: fullRegionTimeMs / regionIterations,
            tailRangeAvgMs: tailRegionTimeMs / regionIterations,
          },
          orderBookHistory: game.market.getOrderBookHistoryStats(),
          finalSpread: game.market.marketPriceSpread(),
          samples,
        };
      } finally {
        dispose();
      }
    }),
  );
`,
);

await build({
  configFile: false,
  logLevel: "silent",
  build: {
    ssr: entry,
    outDir: tempDir,
    emptyOutDir: false,
    target: "node22",
    rollupOptions: {
      output: { format: "es", entryFileNames: "entry.mjs" },
    },
  },
});

const mod = await import(`${pathToFileURL(outFile).href}?t=${Date.now()}`);
console.log(JSON.stringify(mod.runProfile(durationMinutes), null, 2));
