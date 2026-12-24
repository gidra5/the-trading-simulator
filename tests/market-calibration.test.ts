import { createRoot } from "solid-js";
import { expect, test } from "vitest";
import { sampleMarket, percentile } from "../scripts/market-statistics";
import { createDistributions } from "../src/distributions";
import { createRng } from "../src/rng";
import { createGame } from "../src/routes/game/createGame";
import { validSave, type SaveFile } from "../src/routes/game/saveFormat";
import { createOrchestrator } from "../src/simulation/orchestrator";
import { defaultMarketModelSettings, simulationTickTime } from "../src/simulation/types";

test("the index keeps two-sided quotes through clustered, persistent sweeps", { timeout: 90000 }, () => {
  const results = [17, 42, 314].map((seed) =>
    createRoot((dispose) => {
      try {
        const game = createGame();
        game.settings.setSeed(seed);
        for (let i = 0; i < 150; i++) game.simulation.tick(simulationTickTime);
        const ticks = 1_800_000 / simulationTickTime;
        const start = performance.now();
        const { fields: result, low, high, minDepth, maxDepth } = sampleMarket(game, ticks, simulationTickTime);
        // Generous CI smoke budget. The uninstrumented comparison runs in calibrate:market.
        expect((performance.now() - start) / ticks).toBeLessThan(5);
        expect(minDepth).toBeGreaterThan(0);
        expect(maxDepth).toBeLessThan(1024);
        expect(low).toBeGreaterThan(0.85);
        expect(high).toBeLessThan(1.2);
        expect(result["Spread p50 (bp)"]).toBeLessThan(50);
        expect(result["Gap CV"]).toBeGreaterThan(1.2);
        expect(result["Sign AC1"]).toBeGreaterThan(0.15);
        expect(result["Sign AC5"]).toBeGreaterThan(0.1);
        expect(result["Size p99/p50"]).toBeGreaterThan(30);
        return result;
      } finally {
        dispose();
      }
    }),
  );
  const median = (key: string) =>
    percentile(
      results.map((row) => row[key]),
      0.5,
    );
  expect(median("1s AC1")).toBeGreaterThan(-0.04);
  expect(median("VR(5)")).toBeGreaterThan(0.9);
  expect(median("VR(5)")).toBeLessThan(1.3);
  expect(median("VR(15)")).toBeGreaterThan(0.9);
  expect(median("VR(15)")).toBeLessThan(1.35);
  expect(median("Sign AC5")).toBeGreaterThan(0.36);
  expect(median("Sign AC15")).toBeGreaterThan(0.22);
  expect(median("Spread p50 (bp)")).toBeGreaterThan(5);
  expect(median("Spread p50 (bp)")).toBeLessThan(18);
  expect(median("1s σ (bp)")).toBeGreaterThan(4);
  expect(median("1s σ (bp)")).toBeLessThan(15);
  expect(median("1s excess kurtosis")).toBeGreaterThan(3);
  expect(median("5s excess kurtosis")).toBeGreaterThan(2);
  for (const lag of [1, 3, 5, 10]) expect(median("1s abs AC" + lag)).toBeGreaterThan(0);
});

test("lognormal orders use arithmetic moments with a bounded block size and a long distance tail", () =>
  createRoot((dispose) => {
    const { orchestrator, controller } = createOrchestrator({
      distributions: createDistributions(createRng(42).sample),
    });
    const { sampleOrderSize, sampleOrderDistance } = orchestrator.orderPlacement;
    const { meanSize, sizeVariance, meanPrice, priceVariance } = defaultMarketModelSettings;
    for (const [sample, mean, sd] of [
      [sampleOrderSize, meanSize, sizeVariance],
      [sampleOrderDistance, meanPrice, priceVariance],
    ] as const) {
      const values = Array.from({ length: 20000 }, sample);
      const median = mean / Math.sqrt(1 + (sd / mean) ** 2);
      expect(Math.abs(percentile(values, 0.5) / median - 1)).toBeLessThan(0.06);
      expect(Math.min(...values)).toBeGreaterThan(0);
      expect(percentile(values, 0.99)).toBeGreaterThan(10 * median);
      if (sample === sampleOrderSize) expect(Math.max(...values)).toBe(25 * mean);
    }
    controller.setMarketModelSetting("sizeVariance", 0);
    expect(sampleOrderSize()).toBe(meanSize);
    const { excitementDecay, excitationMatrix } = orchestrator.eventStream;
    for (const row of excitationMatrix()) {
      expect(row.reduce((total, x, i) => total + x / excitementDecay()[i], 0)).toBeLessThan(0.78);
    }
    dispose();
  }));

test("a strict save resumes the same order stream with live excitation", () =>
  createRoot((dispose) => {
    const game = createGame();
    game.settings.setSeed(17);
    const shape = game.snapshot();
    const advance = () => {
      for (let i = 0; i < 125; i++) game.economy.tick(simulationTickTime, () => {});
    };
    advance();
    const save: SaveFile = JSON.parse(JSON.stringify({ ...game.snapshot(), format: "capital-city/4" }));
    expect(Math.abs(save.simulation.institution)).toBe(1);
    const damaged = structuredClone(save);
    Object.assign(damaged.simulation, { institution: 0.5 });
    expect(validSave(damaged, shape)).toBe(false);
    Reflect.deleteProperty(damaged.simulation, "institution");
    expect(validSave(damaged, shape)).toBe(false);
    expect(save.simulation.excitedInterest.every((n) => n > 0)).toBe(true);
    expect(save.orchestrator.orderSizeDistribution).toBe("lognormal");
    expect(save.orchestrator.orderPriceDistribution).toBe("lognormal");
    expect(validSave(save, shape)).toBe(true);
    for (const [key, value] of [
      ["orderSelectionDistribution", "lognormal"],
      ["orderSizeDistribution", "other"],
      ["orderPriceDistribution", "other"],
    ]) {
      expect(validSave({ ...save, orchestrator: { ...save.orchestrator, [key]: value } }, shape)).toBe(false);
    }
    advance();
    const expected = game.snapshot();
    game.restore(save);
    advance();
    expect(game.snapshot()).toEqual(expected);
    dispose();
  }));

test("rejected Hawkes proposals still advance execution timestamps", () => {
  // The excited rate falls from 1 to 0.5 in the first half second.
  // Reject that candidate, then accept the next one after 250 ms.
  const draws = [1 - Math.exp(-0.5), 0.9, 1 - Math.exp(-0.125), 0.1, 0.5, 0.99];
  const gaps: number[] = [];
  createDistributions(() => draws.shift()!).sampleMultivariateHawkesProcessEventTypes(
    [0],
    [[0]],
    [Math.LN2 * 2],
    1000,
    [1],
    (_, dt) => gaps.push(dt),
  );
  expect(gaps).toHaveLength(1);
  expect(gaps[0]).toBeCloseTo(750);
});

test("civic news shifts the same seeded order stream as equivalent freight sentiment", () =>
  createRoot((dispose) => {
    const game = createGame();
    game.settings.setSeed(17);
    const start = game.snapshot();
    const run = (active: "creditCrunch" | "expoBid" | null, sentiment: number) => {
      game.restore(start);
      game.district.restore({ ...start.district, sentiment, civicEvent: { ...start.district.civicEvent, active } });
      for (let i = 0; i < 100; i++) game.simulation.tick(simulationTickTime);
      return game.simulation.snapshot();
    };
    const up = run("expoBid", 0);
    expect(run(null, 0.06)).toEqual(up);
    const down = run("creditCrunch", 0);
    expect(run(null, -0.06)).toEqual(down);
    expect(up).not.toEqual(down);
    dispose();
  }));

test("zero trading activity preserves the institutional side while the city clock advances", () =>
  createRoot((dispose) => {
    const game = createGame();
    game.settings.setSeed(17);
    game.simulation.tick(simulationTickTime);
    const { institution } = game.simulation.snapshot();
    expect(Math.abs(institution)).toBe(1);
    for (let i = 0; i < 20; i++) {
      game.simulation.tick(2500, 0);
      expect(game.simulation.snapshot().institution).toBe(institution);
    }
    expect(game.time.time()).toBe(simulationTickTime + 50_000);
    dispose();
  }));
