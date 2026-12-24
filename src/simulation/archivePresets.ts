import { cloneMarketModelSettings, defaultMarketModelSettings } from "./types";

// Relative to the full panel, compress the range of price moves and spreads
// so even a one-tick gold quote is visible on the simulator's unit-price book.
function profile(sigmaBp: number, spreadBp: number, sizeCV: number, signAC1: number) {
  const settings = cloneMarketModelSettings(defaultMarketModelSettings);
  const distance = Math.sqrt(sigmaBp / 0.608);
  settings.meanPrice *= distance;
  settings.priceVariance *= distance;
  settings.spreadMeanDistance *= distance;
  settings.spreadHalfRateSize *= 0.75 + 0.25 * Math.sqrt(spreadBp / 0.345);
  settings.sizeVariance *= Math.sqrt(sizeCV / 4.5);
  for (const side of ["market-buy", "market-sell"] as const) {
    settings.publicInterest[side] *= Math.sqrt(distance);
    settings.excitationMatrix[side][side] = 0.24 + 0.065 * signAC1;
  }
  return settings;
}

// Phase 3 instrument-hour medians. Gold uses XAU alone, excluding silver.
export const archivePresets = [
  { id: "archive-gold", settings: profile(0.279, 0.027, 4.989, 0.568) },
  { id: "archive-equity", settings: profile(0.353, 0.534, 2.692, 0.356) },
  { id: "archive-crypto", settings: profile(0.833, 0.065, 7.785, 0.936) },
] as const;
