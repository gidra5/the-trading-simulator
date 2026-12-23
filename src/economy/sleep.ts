import { createSignal, type Accessor } from "solid-js";

export type SleepSnapshot = {
  startedAt: number;
  wakeAt: number;
};

const inactive: SleepSnapshot = { startedAt: 0, wakeAt: 0 };
const rampMs = 8_000;
// The diner's 60-second night stands in for a full eight hours of sleep.
const fullNightMs = 60_000;
// Integrate the ramp over the actual time asleep, including the first tick.
// This keeps a skip and a series of short market steps on the same curve.
const restedTime = (elapsed: number) => elapsed + rampMs * Math.expm1(-elapsed / rampMs);

export const createSleep = (time: Accessor<number>, sampleDuration: (durationMs: number) => number) => {
  const [snapshot, setSleep] = createSignal<SleepSnapshot>(inactive);
  const restore = (value: SleepSnapshot) => {
    setSleep(value);
  };
  const wakeAt = () => snapshot().wakeAt;
  const sleeping = () => wakeAt() > time();
  const start = (durationMs: number) => {
    const startedAt = time();
    const wakeAt = startedAt + Math.round(sampleDuration(durationMs));
    restore({ startedAt, wakeAt });
    return wakeAt;
  };
  const interrupt = () => restore(inactive);

  const recovery = (elapsed: number) => {
    const { startedAt, wakeAt } = snapshot();
    if (!wakeAt) return null;
    const now = time();
    const end = Math.min(now, wakeAt) - startedAt;
    const start = Math.max(0, now - elapsed - startedAt);
    // Summing fractional market-event durations can leave the clock just shy
    // of wakeAt. Finish the sleep and apply its last sliver in the same tick.
    if (wakeAt - now < 0.00001) interrupt();
    if (end <= start) return null;
    return {
      duration: Math.min(elapsed, end - start),
      effective: restedTime(end) - restedTime(start),
      full: end >= fullNightMs - 0.00001,
    };
  };

  return { sleep: { interrupt, restore, sleeping, snapshot, start, wakeAt }, recovery };
};
