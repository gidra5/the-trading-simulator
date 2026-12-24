import type { OrderSide } from "../market/index";

export const marketRegimes = ["calm", "active", "turbulent"] as const;
export type MarketRegime = (typeof marketRegimes)[number];

export type OrderSizeDistribution = "uniform" | "normal" | "lognormal";
export type OrderPriceDistribution = "uniform" | "normal" | "lognormal";
export type OrderSelectionDistribution = "uniform" | "normal";

export const simulationTickTime = 200;

export const simulationEventTypes = [
  "market-buy",
  "market-sell",
  "order-buy",
  "order-sell",
  "cancel-buy",
  "cancel-sell",
] as const;
// Move a share of the smaller flow between sides, preserving total activity
// even when the market narrator has already shifted the balance.
export function freightActivity(base: number[], sentiment: number) {
  const buy = simulationEventTypes.indexOf("market-buy");
  const sell = simulationEventTypes.indexOf("market-sell");
  const shift = Math.min(base[buy], base[sell]) * sentiment;
  const rates = [...base];
  rates[buy] += shift;
  rates[sell] -= shift;
  return rates;
}
export type SimulationEventType = (typeof simulationEventTypes)[number];
export type SimulationEventVector = Record<SimulationEventType, number>;
export type SimulationExcitationMatrix = Record<SimulationEventType, SimulationEventVector>;
export type SimulationEventSettingGroup = "excitementHalfLife" | "publicInterest";
export type MarketEventSetting = SimulationEventType;

export type MarketModelSettings = {
  publicInterest: SimulationEventVector;
  excitementHalfLife: SimulationEventVector;
  excitationMatrix: SimulationExcitationMatrix;

  meanPrice: number;
  priceVariance: number;
  meanSize: number;
  sizeVariance: number;
  cancellationCenter: number;
  cancellationVariance: number;
  capitalFlow: number;
  spreadHalfRateSize: number;
  spreadMaxFraction: number;
  spreadMeanDistance: number;
};

export type RestingOrder = {
  id: number;
  side: OrderSide;
  price: number;
  size: number;
  createdAt: number;
};

export const eventVector = (vector: SimulationEventVector): number[] =>
  simulationEventTypes.map((eventType) => vector[eventType]);

export const eventExcitationMatrix = (matrix: SimulationExcitationMatrix): number[][] =>
  simulationEventTypes.map((eventType) => eventVector(matrix[eventType]));

export const defaultMarketModelSettings: MarketModelSettings = {
  publicInterest: {
    "market-buy": 1.1,
    "market-sell": 1.1,
    "order-buy": 9,
    "order-sell": 9,
    "cancel-buy": 17,
    "cancel-sell": 17,
  }, // attempts per second, thinned by free or reserved capital
  excitementHalfLife: {
    "market-buy": 1.5,
    "market-sell": 1.5,
    "order-buy": 1.2,
    "order-sell": 1.2,
    "cancel-buy": 0.8,
    "cancel-sell": 0.8,
  },
  // Source rows add rates per second. The integrated market diagonal is
  // 0.29 × 1.5 / ln(2) ≈ 0.63. Maker and cancel events cannot trigger trades.
  excitationMatrix: {
    "market-buy": {
      "market-buy": 0.29,
      "market-sell": 0,
      "order-buy": 0.014,
      "order-sell": 0.026,
      "cancel-buy": 0,
      "cancel-sell": 0.05,
    },
    "market-sell": {
      "market-buy": 0,
      "market-sell": 0.29,
      "order-buy": 0.026,
      "order-sell": 0.014,
      "cancel-buy": 0.05,
      "cancel-sell": 0,
    },
    "order-buy": {
      "market-buy": 0,
      "market-sell": 0,
      "order-buy": 0.04,
      "order-sell": 0.02,
      "cancel-buy": 0.035,
      "cancel-sell": 0,
    },
    "order-sell": {
      "market-buy": 0,
      "market-sell": 0,
      "order-buy": 0.02,
      "order-sell": 0.04,
      "cancel-buy": 0,
      "cancel-sell": 0.035,
    },
    "cancel-buy": {
      "market-buy": 0,
      "market-sell": 0,
      "order-buy": 0.04,
      "order-sell": 0,
      "cancel-buy": 0.055,
      "cancel-sell": 0,
    },
    "cancel-sell": {
      "market-buy": 0,
      "market-sell": 0,
      "order-buy": 0,
      "order-sell": 0.04,
      "cancel-buy": 0,
      "cancel-sell": 0.055,
    },
  },
  meanPrice: 0.005,
  priceVariance: 0.014,
  meanSize: 200,
  sizeVariance: 3200,
  cancellationCenter: 0.5, // normalized sorted-order index
  cancellationVariance: 0.29,
  capitalFlow: 0,
  spreadHalfRateSize: 0.016,
  spreadMaxFraction: 0.85,
  spreadMeanDistance: 0.005,
};

const cloneExcitationMatrix = (matrix: SimulationExcitationMatrix): SimulationExcitationMatrix => ({
  "market-buy": { ...matrix["market-buy"] },
  "market-sell": { ...matrix["market-sell"] },
  "order-buy": { ...matrix["order-buy"] },
  "order-sell": { ...matrix["order-sell"] },
  "cancel-buy": { ...matrix["cancel-buy"] },
  "cancel-sell": { ...matrix["cancel-sell"] },
});

export const cloneMarketModelSettings = (settings: MarketModelSettings): MarketModelSettings => ({
  ...settings,
  publicInterest: { ...settings.publicInterest },
  excitementHalfLife: { ...settings.excitementHalfLife },
  excitationMatrix: cloneExcitationMatrix(settings.excitationMatrix),
});
