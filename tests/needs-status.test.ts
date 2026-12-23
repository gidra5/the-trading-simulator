import { createRoot, createSignal } from "solid-js";
import { expect, test } from "vitest";
import { createSleep } from "../src/economy/sleep";
import { createSimulationTimeState } from "../src/simulation/time";
import { createNeeds, Need, NeedStatus, type Needs, type NeedThresholds } from "../src/economy/needs";

const baseNeeds: Needs = { Food: 100, Health: 100, Sleep: 100, Stress: 100 };
const thresholds = {
  Food: [0.35, 0.7, 0.9, 1.5],
  Health: [0.35, 0.7, 0.9, 1.5],
  Sleep: [0.35, 0.7, 0.9, 1.5],
  Stress: [0.35, 0.7, 0.9, 1.5],
} satisfies NeedThresholds;

const createTestNeeds = () =>
  createRoot(() =>
    createNeeds({
      base: () => baseNeeds,
      recovery: () => null,
      decayRates: () => ({ Food: 0, Health: 0, Sleep: 0, Stress: 0 }),
      dt: () => 0,
      thresholds: () => thresholds,
    }),
  );

const createDecayingTestNeeds = () =>
  createRoot(() => {
    const [dt, setDt] = createSignal(0, { equals: false });
    const needs = createNeeds({
      base: () => baseNeeds,
      recovery: () => null,
      decayRates: () => ({ Food: 0, Health: 1, Sleep: 0, Stress: 0 }),
      dt,
      thresholds: () => thresholds,
    });

    return { needs, tick: setDt };
  });

test("need status classifies ratios with configured thresholds", () => {
  const needs = createTestNeeds();

  needs.restore({
    needs: {
      Food: 96,
      Health: 80,
      Sleep: 50,
      Stress: 20,
    },
  });

  expect([Need.Food, Need.Sleep, Need.Health, Need.Stress].map((need) => [need, needs.needStatus(need)])).toEqual([
    [Need.Food, NeedStatus.Perfect],
    [Need.Sleep, NeedStatus.Warning],
    [Need.Health, NeedStatus.Ok],
    [Need.Stress, NeedStatus.Critical],
  ]);
});

test("need progress maps ratios into status bands", () => {
  const needs = createTestNeeds();

  needs.restore({
    needs: {
      Food: 160,
      Health: 96,
      Sleep: 80,
      Stress: 20,
    },
  });

  expect(needs.needProgress(Need.Food)).toBeCloseTo(1 - Math.exp(-0.1));
  expect(needs.needProgress(Need.Health)).toBeCloseTo((0.96 - 0.9) / (1.5 - 0.9));
  expect(needs.needProgress(Need.Sleep)).toBeCloseTo((0.8 - 0.7) / (0.9 - 0.7));
  expect(needs.needProgress(Need.Stress)).toBeCloseTo(0.2 / 0.35);
});

test("health does not decay when support needs are ok", () => {
  const { needs, tick } = createDecayingTestNeeds();

  needs.restore({
    needs: {
      Food: 70,
      Health: 80,
      Sleep: 70,
      Stress: 70,
    },
  });
  tick(1);

  expect(needs.needs()[Need.Health]).toBe(80);
});

test("health slowly recovers when support needs are perfect", () => {
  const { needs, tick } = createDecayingTestNeeds();

  needs.restore({
    needs: {
      Food: 90,
      Health: 80,
      Sleep: 90,
      Stress: 90,
    },
  });
  tick(1);

  expect(needs.needs()[Need.Health]).toBeGreaterThan(80);
});

const createDay = (values: Partial<Needs>, earlyBy = 0) => {
  const day = createRoot(() => {
    const clock = createSimulationTimeState();
    const { sleep, recovery } = createSleep(clock.time, (duration) => duration - earlyBy);
    const needs = createNeeds({
      base: () => baseNeeds,
      thresholds: () => thresholds,
      decayRates: () => ({ Food: 0.0001, Sleep: 0.0001, Stress: 0.0001, Health: 0.0001 }),
      dt: clock.dt,
      recovery,
    });
    return { clock, sleep, needs, read: needs.needs, advance: clock.advance };
  });
  day.needs.restore({ needs: { ...baseNeeds, ...values } });
  return day;
};

test("a step crossing the critical boundary only damages health for the portion below 35%", () => {
  const player = createDay({ Food: 36, Health: 80 });
  player.advance(15_000);
  expect(player.read().Food).toBeCloseTo(34.5);
  expect(player.read().Health).toBeCloseTo(79.5);
});

test("good condition slows calm loss and health cushions a food shortage", () => {
  const remaining = (Food: number, Health = 100) => {
    const player = createDay({ Food, Health });
    player.advance(5_000);
    return player.read().Stress;
  };
  expect(remaining(100)).toBeGreaterThan(remaining(80));
  expect(remaining(80)).toBeGreaterThan(remaining(50));
  expect(remaining(50)).toBeGreaterThan(remaining(20));
  expect(remaining(20)).toBeGreaterThan(remaining(20, 25));
  expect(remaining(160)).toBeLessThan(remaining(80));
});

test("a full uninterrupted night restores sleep, slows hunger and heals a fed player", () => {
  const player = createDay({ Sleep: 0, Stress: 0, Health: 2 });
  player.sleep.start(60_000);
  player.advance(60_000);
  expect(player.sleep.sleeping()).toBe(false);
  expect(player.sleep.wakeAt()).toBe(0);
  expect(player.read()).toEqual({ Food: 98.5, Sleep: 100, Stress: 100, Health: 5 });
  const hungry = createDay({ Food: 15, Health: 20 });
  hungry.sleep.start(60_000);
  hungry.advance(60_000);
  expect(hungry.read().Health).toBeCloseTo(14);
});

test("early waking splits recovery from awake time, even in one long skip", () => {
  const player = createDay({ Sleep: 0, Health: 15 }, 10_000);
  expect(player.sleep.start(60_000)).toBe(50_000);
  player.advance(55_000);
  expect(player.sleep.sleeping()).toBe(false);
  expect(player.read().Food).toBeCloseTo(100 - 1.25 - 0.5);
  expect(player.read().Sleep).toBeGreaterThan(55);
  expect(player.read().Sleep).toBeLessThan(80);
});

test("interrupt preserves earned rest but the next nap starts slowly again", () => {
  const player = createDay({ Sleep: 10, Stress: 10 });
  player.sleep.start(60_000);
  player.advance(4_000);
  const first = player.read().Sleep - 10;
  player.advance(4_000);
  const second = player.read().Sleep - 10 - first;
  expect(second).toBeGreaterThan(first);
  player.sleep.interrupt();
  const wake = player.read().Sleep;
  player.advance(2_000);
  expect(player.read().Sleep).toBeCloseTo(wake - 0.2);
  player.sleep.start(60_000);
  player.advance(4_000);
  expect(player.read().Sleep).toBeCloseTo(wake - 0.2 + first);
});

test("a saved nap resumes the same ramp and small market events match one skip", () => {
  const player = createDay({ Sleep: 40, Stress: 40 });
  player.advance(1_000);
  player.sleep.start(60_000);
  player.advance(3_000);
  const copy = createDay(player.read());
  copy.clock.restore(player.clock.snapshot());
  copy.sleep.restore(player.sleep.snapshot());
  player.advance(4_000);
  for (let i = 0; i < 80; i++) copy.advance(50);
  for (const need of Object.values(Need)) expect(copy.read()[need]).toBeCloseTo(player.read()[need], 8);
  expect(copy.sleep.wakeAt()).toBe(player.sleep.wakeAt());
});

test("good condition also improves the first minutes of rest", () => {
  const gain = (Food: number) => {
    const player = createDay({ Food, Sleep: 90 });
    player.sleep.start(60_000);
    player.advance(5_000);
    return player.read().Sleep - 90;
  };
  expect(gain(100)).toBeGreaterThan(gain(80));
  expect(gain(80)).toBeGreaterThan(gain(40));
});

test("an exhausted player cannot revive through a scheduled recovery tick", () => {
  const player = createDay({ Health: 0 });
  player.sleep.start(60_000);
  player.advance(60_000);
  expect(player.needs.dead()).toBe(true);
  expect(player.read().Health).toBe(0);
});

test("a fractional event clock settles a completed night without leaving the sleep dialog active", () => {
  const player = createDay({ Sleep: 0, Health: 5 });
  player.sleep.start(60_000);
  player.advance(60_000 - 1e-8);
  expect(player.sleep.sleeping()).toBe(false);
  expect(player.read().Sleep).toBe(100);
});
