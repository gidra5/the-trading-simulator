import { createEffect, createMemo, createSignal, untrack, type Accessor } from "solid-js";
import { clamp, interpolate } from "../utils";
import type { createSleep } from "./sleep";

export enum Need {
  Food = "Food",
  Sleep = "Sleep",
  Health = "Health",
  Stress = "Stress",
}
const needValues = Object.values(Need) as Need[];

const healthSupportNeeds = [Need.Food, Need.Sleep, Need.Stress] as const;
export enum NeedStatus {
  Overflow = "overflow",
  Perfect = "perfect",
  Ok = "ok",
  Warning = "warning",
  Critical = "critical",
}
const statusValues = [
  NeedStatus.Critical,
  NeedStatus.Warning,
  NeedStatus.Ok,
  NeedStatus.Perfect,
  NeedStatus.Overflow,
] as const;
export type Needs = Record<Need, number>;
export type NeedThresholds = Record<Need, number[]>;
export type NeedsSnapshot = {
  needs: Needs;
};

const healthRecoveryRate = 0.00005;
const sleepRecoveryRate = 0.0024;
const calmRecoveryRate = 0.002;

// Good health buffers the effect of a bad night or a missed meal. Apply the
// strongest penalty once so several low meters cannot compound into a trap.
function condition(current: Needs, base: Needs, thresholds: NeedThresholds) {
  let perfect = true;
  let penalty = 0;
  for (const need of needValues) {
    const ratio = current[need] / base[need];
    const [critical, warning, excellent, overflow] = thresholds[need];
    if (ratio < excellent) perfect = false;
    if (ratio < critical || ratio >= overflow) penalty = 0.4;
    else if (ratio < warning) penalty = Math.max(penalty, 0.2);
  }
  if (penalty) return 1 - penalty * (1 - 0.5 * Math.min(1, current.Health / base.Health));
  return perfect ? 1.1 : 1;
}

// Duration above a threshold, including a partial tick that crosses it.
function timeAbove(amount: number, threshold: number, rate: number, elapsed: number) {
  if (amount < threshold) return 0;
  return rate ? Math.min(elapsed, (amount - threshold) / rate) : elapsed;
}

type NeedsOptions = {
  dt: Accessor<number>;
  recovery: ReturnType<typeof createSleep>["recovery"];
  decayRates: Accessor<Needs>;
  base: Accessor<Needs>;
  thresholds: Accessor<NeedThresholds>;
};

export const createNeeds = (options: NeedsOptions) => {
  const [needs, setNeeds] = createSignal<Needs>(options.base());
  const needRatio = (need: Need) => needs()[need] / options.base()[need];
  const thresholdIdx = (need: Need) => options.thresholds()[need].findIndex((threshold) => needRatio(need) < threshold);
  const needStatus = (need: Need): NeedStatus => {
    return statusValues[thresholdIdx(need)] ?? NeedStatus.Overflow;
  };
  const needProgress = (need: Need): number => {
    const thresholds = options.thresholds()[need];
    const idx = thresholdIdx(need);
    const status = statusValues[idx] ?? NeedStatus.Overflow;
    const ratio = needRatio(need);
    if (status === NeedStatus.Overflow) {
      const overflow = thresholds[thresholds.length - 1];
      return 1 - Math.exp(-(ratio - overflow));
    }

    return interpolate(ratio, thresholds[idx - 1] ?? 0, thresholds[idx]);
  };
  const overflowedNeeds = createMemo(() => needValues.filter((need) => needs()[need] > options.base()[need]));
  const underflowedNeeds = createMemo(() => needValues.filter((need) => needs()[need] < options.base()[need]));
  const dead = createMemo(() => needs().Health <= 0);

  const fulfillNeed = (need: Need, amount: number) => {
    setNeeds((needs) => ({ ...needs, [need]: Math.min(options.base()[need], needs[need] + amount) }));
  };
  const consumeNeed = (need: Need, amount: number) => {
    setNeeds((needs) => ({ ...needs, [need]: Math.max(0, needs[need] - amount) }));
  };

  createEffect(() => {
    const elapsed = options.dt();
    if (!elapsed || untrack(dead)) return;
    const base = untrack(options.base);
    const rates = untrack(options.decayRates);
    const thresholds = untrack(options.thresholds);
    const rest = untrack(() => options.recovery(elapsed));

    setNeeds((current) => {
      const next = { ...current };
      let awake = elapsed;
      if (rest) {
        const rate = rates.Food * 0.25;
        const fed = timeAbove(next.Food, base.Food * thresholds.Food[1], rate, rest.duration);
        const hungry = rest.duration - timeAbove(next.Food, base.Food * thresholds.Food[0], rate, rest.duration);
        const quality = condition(next, base, thresholds);
        next.Food = Math.max(0, next.Food - rate * rest.duration);
        next.Sleep = rest.full
          ? base.Sleep
          : Math.min(base.Sleep, next.Sleep + rest.effective * sleepRecoveryRate * quality);
        next.Stress = Math.min(base.Stress, next.Stress + rest.effective * calmRecoveryRate);
        next.Health = clamp(next.Health + fed * healthRecoveryRate - hungry * rates.Health, 0, base.Health);
        awake -= rest.duration;
      }
      if (!awake || next.Health <= 0) return next;

      const calmDecay = rates.Stress / condition(next, base, thresholds);
      let safe = awake;
      let perfect = awake;
      for (const need of healthSupportNeeds) {
        const rate = need === Need.Stress ? calmDecay : rates[need];
        safe = Math.min(safe, timeAbove(next[need], base[need] * thresholds[need][0], rate, awake));
        perfect = Math.min(perfect, timeAbove(next[need], base[need] * thresholds[need][2], rate, awake));
        next[need] = Math.max(0, next[need] - rate * awake);
      }
      const recovered = Math.min(base.Health, next.Health + perfect * healthRecoveryRate);
      next.Health = Math.max(0, recovered - (awake - safe) * rates.Health);
      return next;
    });
  });

  const snapshot = (): NeedsSnapshot => ({
    needs: needs(),
  });

  const restore = (snapshot: NeedsSnapshot): void => {
    setNeeds(snapshot.needs);
  };

  return {
    needs,
    needProgress,
    needStatus,
    overflowedNeeds,
    underflowedNeeds,
    fulfillNeed,
    consumeNeed,
    dead,
    restore,
    snapshot,
  };
};
