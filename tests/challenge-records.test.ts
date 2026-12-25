import { afterEach, expect, test, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

test("keeps the fastest successful local run per scenario and per daily Rail Rush seed", async () => {
  const stored = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  });
  const { recordFinish, bestFinish } = await import("../src/components/game/challengeRecords");
  recordFinish("winter", 17, 0);
  recordFinish("winter", 17, 73);
  expect(bestFinish("winter", 17)).toBe(0);
  recordFinish("winter", 17, 72);
  recordFinish("winter", 42, 36);
  recordFinish("winter", 17, 37);
  expect(bestFinish("winter", 17)).toBe(36);
  expect(bestFinish("commons", 17)).toBe(0);
  recordFinish("rush", 20261224, 80);
  recordFinish("rush", 20261225, 85);
  vi.resetModules();
  const restored = await import("../src/components/game/challengeRecords");
  expect(restored.bestFinish("winter", 1729)).toBe(36);
  expect(restored.bestFinish("rush", 20261224)).toBe(80);
  expect(restored.bestFinish("rush", 20261225)).toBe(85);

  // The older tab should not overwrite a newer best from another tab.
  restored.recordFinish("winter", 42, 31);
  recordFinish("winter", 17, 34);
  expect(bestFinish("winter", 17)).toBe(31);
});

test("best finishes still work in memory with broken or unavailable storage", async () => {
  vi.stubGlobal("localStorage", {
    getItem: () => "{",
    setItem: () => {
      throw new Error("storage blocked");
    },
  });
  const { recordFinish, bestFinish } = await import("../src/components/game/challengeRecords");
  expect(bestFinish("commons", 17)).toBe(0);
  recordFinish("commons", 17, 40);
  expect(bestFinish("commons", 17)).toBe(40);
});
