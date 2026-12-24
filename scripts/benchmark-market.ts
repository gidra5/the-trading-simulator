import { createRoot } from "solid-js";
import { createGame } from "../src/routes/game/createGame";
import { simulationTickTime } from "../src/simulation/types";
import { sampleMarket } from "./market-statistics";

const seeds = [17, 42, 314];
const ticks = (Number(process.argv[2]) * 1000) / simulationTickTime;
const run = (seed: number, measure: boolean) =>
  createRoot((dispose) => {
    const game = createGame();
    game.settings.setSeed(seed);
    const { simulation } = game;
    for (let i = 0; i < 150; i++) simulation.tick(simulationTickTime);
    try {
      if (!measure) {
        const { fields, ...range } = sampleMarket(game, ticks, simulationTickTime);
        return { ...fields, ...range };
      }
      global.gc!();
      const heap = process.memoryUsage().heapUsed;
      const cpu = process.cpuUsage();
      const start = performance.now();
      for (let i = 0; i < ticks; i++) simulation.tick(simulationTickTime);
      const ms = (performance.now() - start) / ticks;
      const { user, system } = process.cpuUsage(cpu);
      global.gc!();
      const memory = process.memoryUsage();
      return {
        "ms/tick": ms,
        "CPU ms/tick": (user + system) / 1000 / ticks,
        "Retained heap Δ (MiB)": (memory.heapUsed - heap) / 2 ** 20,
        "RSS (MiB)": memory.rss / 2 ** 20,
      };
    } finally {
      dispose();
    }
  });

const performanceRows = seeds.map((seed) => run(seed, true));
console.log(JSON.stringify(seeds.map((seed, i) => ({ ...run(seed, false), ...performanceRows[i] }))));
