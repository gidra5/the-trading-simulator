import { createMemo, createSignal, onCleanup, type Accessor } from "solid-js";

export const assert: (condition: unknown, message?: string) => asserts condition = (
  condition: unknown,
  message = "Assertion failed",
): asserts condition => {
  if (!condition) {
    throw new Error(message);
  }
};

export const promiseYield = (): Promise<void> =>
  new Promise((resolve) => {
    window.setTimeout(resolve, 0);
  });

export const formatNumber = (value: number, digits: number): string => value.toFixed(digits);

// Decimal keyboards may emit a comma. Keep the raw field text editable, and
// let Number reject mixed or repeated separators instead of accepting a prefix.
export const parseDecimal = (value: string): number => Number(value.replace(",", "."));

export const bytesToArrayBuffer = (bytes: Uint8Array): ArrayBuffer => {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
};

export const bytesToHex = (bytes: Uint8Array): string =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(" ");

export const formatStorageBytes = (value: number | undefined): string => {
  if (typeof value !== "number") return "Unknown";
  return `${(value / 1024 / 1024).toFixed(1)} MiB`;
};

export const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), max);

export const binarySearchIndex = <T>(
  items: readonly T[],
  compare: (item: T, index: number, items: readonly T[]) => number,
): number => {
  let low = 0;
  let high = items.length;

  while (low < high) {
    const mid = Math.floor((low + high) / 2);

    if (compare(items[mid]!, mid, items) < 0) low = mid + 1;
    else high = mid;
  }

  return low;
};

export const positiveFiniteOrZero = (value: number): number => (Number.isFinite(value) && value > 0 ? value : 0);

export const halfLifeToDecay = (halfLifeSeconds: number): number => {
  const halfLife = positiveFiniteOrZero(halfLifeSeconds);
  return halfLife > 0 ? Math.LN2 / halfLife : 0;
};

export const inRange = (x: number, min: number, max: number) => x >= min && x < max;

export const sameItems = <T>(a: readonly T[], b: readonly T[]) =>
  a.length === b.length && a.every((item, i) => item === b[i]);

export const interpolate = (ratio: number, lower: number, upper: number): number =>
  clamp((ratio - lower) / (upper - lower), 0, 1);

export const createThrottledMemo = <Value>(
  computation: (previous: Value | undefined) => Value,
  timeoutMs: number,
): Accessor<Value> => {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  let lastUpdatedAt = 0;
  const [timerTick, setTimerTick] = createSignal(0);

  onCleanup(() => {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
      timeoutId = undefined;
    }
  });

  const memo = createMemo<Value | undefined>((previous) => {
    timerTick();

    if (timeoutMs <= 0 || previous === undefined) {
      lastUpdatedAt = Date.now();
      return computation(previous);
    }

    const now = Date.now();
    const elapsedMs = now - lastUpdatedAt;

    if (elapsedMs >= timeoutMs) {
      lastUpdatedAt = now;
      return computation(previous);
    }

    if (timeoutId === undefined) {
      timeoutId = setTimeout(() => {
        timeoutId = undefined;
        setTimerTick((current) => current + 1);
      }, timeoutMs - elapsedMs);
    }

    return previous;
  });

  return memo as Accessor<Value>;
};
