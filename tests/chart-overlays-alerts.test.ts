import { expect, test } from "vitest";
import { computeBollinger, computeEma, computeSma, selectChartLevels } from "../src/components/chartIndicators";
import { createSettings, type SettingsSnapshot } from "../src/settings/settings";
import { validSave, type SaveFile } from "../src/routes/game/saveFormat";
import { snapshot } from "../src/routes/game/state";

function candles(count: number, start: number, step: number) {
  return Array.from({ length: count }, (_, i) => ({
    time: i * 1000,
    open: 1,
    high: 100,
    low: 0,
    close: start + i * step,
  }));
}

test("indicators wait for a full window and a flat series has zero band width", () => {
  const flat = candles(24, 7, 0);
  expect(computeEma(flat.slice(0, 11))).toEqual([]);
  expect(computeSma(flat.slice(0, 19))).toEqual([]);
  expect(computeBollinger(flat.slice(0, 19))).toEqual([]);
  expect(computeEma(flat)).toHaveLength(13);
  expect(computeSma(flat)).toHaveLength(5);
  expect(computeBollinger(flat)).toEqual(flat.slice(19).map(({ time }) => ({ time, middle: 7, upper: 7, lower: 7 })));
});

test.each([1, -1])("closing prices in a trend with step %i use population variance", (step) => {
  const data = candles(30, 40, step);
  expect(computeEma(data)[0]).toEqual({ time: 11000, value: 40 + 5.5 * step });
  expect(computeEma(data).at(-1)).toEqual({ time: 29000, value: 40 + 23.5 * step });
  const middle = 40 + 19.5 * step;
  expect(computeSma(data).at(-1)).toEqual({ time: 29000, value: middle });
  expect(computeBollinger(data).at(-1)).toEqual({
    time: 29000,
    middle,
    upper: middle + 2 * Math.sqrt(33.25),
    lower: middle - 2 * Math.sqrt(33.25),
  });
  data[29].close += 13;
  expect(computeEma(data).at(-1)?.value).toBeCloseTo(40 + 23.5 * step + 2);
});

test("only the twelve nearest orders are displayed, without reordering the account", () => {
  const orders = Array.from({ length: 24 }, (_, id) => ({
    id,
    price: id + 1,
    side: id < 12 ? ("buy" as const) : ("sell" as const),
    size: 1,
    initialSize: 1,
    createdAt: 0,
  }));
  const levels = selectChartLevels(0, null, orders, 12.5);
  expect(levels.orders.map((o) => o.price).sort((a, b) => a - b)).toEqual([
    7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18,
  ]);
  expect(orders[0].price).toBe(1);
});

test.each([1, -1])("fixed and trailing exits for stock %i show only active triggers", (stock) => {
  const plan = { low: 8, high: 12, trail: null, triggered: null };
  const stop = stock > 0 ? 8 : 12;
  const target = stock > 0 ? 12 : 8;
  expect(selectChartLevels(stock, plan, [], 10)).toMatchObject({ stop, target });
  expect(selectChartLevels(stock, { ...plan, trail: 5 }, [], 10)).toMatchObject({ stop, target: null });
  expect(selectChartLevels(stock, { ...plan, triggered: "stop" }, [], 10)).toMatchObject({ stop: null, target: null });
  expect(selectChartLevels(0, plan, [], 10)).toMatchObject({ stop: null, target: null });
});

test("unavailable mid prices leave alerts armed in both directions", () => {
  const settings = createSettings(() => true);
  settings.addPriceAlert("above", 11);
  settings.addPriceAlert("below", 9);
  for (const mid of [0, -1, NaN, Infinity, -Infinity]) {
    expect(settings.checkPriceAlerts(mid)).toEqual([]);
  }
  expect(settings.priceAlerts().map((alert) => alert.triggered)).toEqual([false, false]);
});

test("four alerts maximum, each fires once at its inclusive threshold", () => {
  const s = createSettings(() => true);
  s.addPriceAlert("above", 0);
  s.addPriceAlert("above", 11);
  s.addPriceAlert("below", 9);
  s.addPriceAlert("above", 12);
  s.addPriceAlert("below", 8);
  s.addPriceAlert("above", 14);
  expect(s.priceAlerts().map((a) => a.price)).toEqual([11, 9, 12, 8]);
  expect(s.checkPriceAlerts(10)).toEqual([]);
  expect(s.checkPriceAlerts(11).map((a) => a.price)).toEqual([11]);
  expect(s.checkPriceAlerts(11.5)).toEqual([]);
  expect(s.checkPriceAlerts(9).map((a) => a.price)).toEqual([9]);
  expect(s.checkPriceAlerts(8.5)).toEqual([]);
  s.removePriceAlert(s.priceAlerts()[2].id);
  s.addPriceAlert("below", 7);
  expect(new Set(s.priceAlerts().map((a) => a.id)).size).toBe(4);
  s.clearTriggeredAlerts();
  expect(s.priceAlerts().map((a) => a.price)).toEqual([8, 7]);
  expect(s.checkPriceAlerts(6)).toHaveLength(2);
  expect(s.checkPriceAlerts(6)).toEqual([]);
});

test("chart options and fired alerts survive a save without re-announcing", () => {
  const s = createSettings(() => true);
  expect(s.snapshot()).toMatchObject({
    isEmaEnabled: false,
    isSmaEnabled: false,
    isBollingerEnabled: false,
    showChartLevels: true,
    priceAlerts: [],
  });
  s.setIsEmaEnabled(true);
  s.setIsSmaEnabled(true);
  s.setIsBollingerEnabled(true);
  s.setShowChartLevels(false);
  s.addPriceAlert("above", 10);
  s.addPriceAlert("below", 8);
  s.checkPriceAlerts(12);
  const shape = snapshot();
  const file: SaveFile = JSON.parse(JSON.stringify({ ...shape, format: "capital-city/5", settings: s.snapshot() }));
  expect(validSave(file, shape)).toBe(true);
  const restored = createSettings(() => true);
  restored.restore(file.settings);
  expect(restored.snapshot()).toEqual(s.snapshot());
  expect(restored.checkPriceAlerts(12)).toEqual([]);
  expect(restored.checkPriceAlerts(7)).toHaveLength(1);
});

test("strict save validation rejects malformed chart settings and alerts", () => {
  const shape = snapshot();
  const alert: SettingsSnapshot["priceAlerts"][number] = {
    id: 1,
    direction: "above",
    price: 1_000_000,
    triggered: false,
  };
  const valid = (overrides: Record<string, unknown>) =>
    validSave({ ...shape, format: "capital-city/5", settings: { ...shape.settings, ...overrides } }, shape);
  expect(valid({ priceAlerts: [alert] })).toBe(true);
  for (const key of ["isEmaEnabled", "isSmaEnabled", "isBollingerEnabled", "showChartLevels"]) {
    expect(valid({ [key]: 1 })).toBe(false);
    expect(valid({ [key]: undefined })).toBe(false);
  }
  for (const priceAlerts of [
    null,
    undefined,
    [null],
    [alert, alert],
    Array.from({ length: 5 }, (_, i) => ({ ...alert, id: i + 1 })),
  ])
    expect(valid({ priceAlerts })).toBe(false);
  for (const change of [
    { direction: "any" },
    { price: -1 },
    { price: 0 },
    { price: Infinity },
    { price: NaN },
    { price: 1_000_001 },
    { price: "1" },
    { id: 0 },
    { id: 1.2 },
    { id: Number.MAX_SAFE_INTEGER + 1 },
    { triggered: 0 },
    { extra: true },
  ])
    expect(valid({ priceAlerts: [{ ...alert, ...change }] })).toBe(false);
});

test("price alerts require training both to arm and to trigger after a founder change", () => {
  let trained = false;
  const settings = createSettings(() => trained);
  settings.addPriceAlert("above", 11);
  expect(settings.priceAlerts()).toEqual([]);
  trained = true;
  settings.addPriceAlert("above", 11);
  trained = false;
  expect(settings.checkPriceAlerts(12)).toEqual([]);
  expect(settings.priceAlerts()[0].triggered).toBe(false);
  trained = true;
  expect(settings.checkPriceAlerts(12)).toHaveLength(1);
});
