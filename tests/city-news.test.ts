import { createRoot } from "solid-js";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createCityNews } from "../src/components/game/CityNews";
import { t } from "../src/i18n/game";
import { ProgressionNode } from "../src/progression/data";
import { district, economy, market, resetProgress, settings } from "../src/routes/game/state";

vi.mock("../src/ui-kit/Notice", () => ({ Notice: () => null }));

let dispose: () => void;
let message: () => string;
beforeEach(() => {
  vi.stubGlobal("window", globalThis);
  message = createRoot((stop) => {
    dispose = stop;
    return createCityNews({ pay: 100, office: economy.office });
  });
});
afterEach(() => {
  dispose();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  settings.restore({ ...settings.snapshot(), priceAlerts: [] });
  resetProgress();
});

test("a peer's annexation welcomes the new borough while the viewer stays in Riverside", () => {
  const state = district.state();
  district.restore({ ...state, metro: { ...state.metro, open: ["riverside", "foundry"] } });
  expect(district.state().metro.current).toBe("riverside");
  expect(message()).toBe(t("borough.welcome", { name: t("borough.foundry") }));
});

test("saved alerts stay armed without a price check until the founder trains Price Alerts", () => {
  const check = vi.spyOn(settings, "checkPriceAlerts");
  settings.restore({
    ...settings.snapshot(),
    priceAlerts: [{ id: 1, direction: "above", price: 0.5, triggered: false }],
  });
  expect(check).not.toHaveBeenCalled();
  expect(message()).toBe("");
  expect(settings.priceAlerts()[0].triggered).toBe(false);
  economy.train(ProgressionNode.PriceAlerts);
  market.makeOrder("sell", { price: 2, size: 1 });
  expect(settings.priceAlerts()[0].triggered).toBe(true);
  expect(message()).toContain("Price alert");
});
