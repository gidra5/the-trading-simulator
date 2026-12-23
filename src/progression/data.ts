import { Resource } from "../economy/inventory";

export enum ProgressionNode {
  Handwork = "Handwork",
  HandworkProficiency = "HandworkProficiency",
  Hardworking = "Hardworking",
  Habits = "Habits",

  Trading = "Trading",
  Journaling = "Journaling",
  TradingAdvanced = "TradingAdvanced",
  TradingLeverage = "TradingLeverage",
  LiquidationJournaling = "LiquidationJournaling",
}

export enum ProgressionMetric {
  Handwork = "Handwork",
  Trades = "Trades",
  LeveragedTime = "LeveragedTime",
}

export type ProgressionGraph = Record<ProgressionNode, ProgressionNodeData>;
export type ProgressionPrice = Partial<Record<Resource, number>>;
export type ProgressionMilestone = Partial<Record<ProgressionMetric, number>>;
export type ProgressionMetrics = Record<ProgressionMetric, number>;

export type ProgressionNodeData = {
  requirements: ProgressionNode[];
  milestones: ProgressionMilestone;
  prices: ProgressionPrice;
};

export const progressionGraph: ProgressionGraph = {
  [ProgressionNode.Handwork]: {
    requirements: [],
    milestones: {},
    prices: { [Resource.Money]: 2 },
  },

  [ProgressionNode.HandworkProficiency]: {
    requirements: [ProgressionNode.Handwork],
    milestones: { [ProgressionMetric.Handwork]: 10 },
    prices: { [Resource.Money]: 10 },
  },

  [ProgressionNode.Hardworking]: {
    requirements: [],
    milestones: { [ProgressionMetric.Handwork]: 30 },
    prices: {},
  },

  [ProgressionNode.Habits]: {
    requirements: [ProgressionNode.Handwork],
    milestones: { [ProgressionMetric.Handwork]: 18 },
    prices: {},
  },

  [ProgressionNode.Trading]: {
    requirements: [],
    milestones: {},
    prices: { [Resource.Money]: 100 },
  },

  [ProgressionNode.Journaling]: {
    requirements: [ProgressionNode.Trading],
    milestones: { [ProgressionMetric.Trades]: 1 },
    prices: { [Resource.Money]: 15 },
  },

  [ProgressionNode.TradingAdvanced]: {
    requirements: [ProgressionNode.Trading],
    milestones: { [ProgressionMetric.Trades]: 4 },
    prices: { [Resource.Money]: 180 },
  },

  [ProgressionNode.TradingLeverage]: {
    requirements: [ProgressionNode.TradingAdvanced],
    milestones: { [ProgressionMetric.Trades]: 10 },
    prices: { [Resource.Money]: 180 },
  },

  [ProgressionNode.LiquidationJournaling]: {
    requirements: [ProgressionNode.TradingLeverage],
    milestones: { [ProgressionMetric.Trades]: 15, [ProgressionMetric.LeveragedTime]: 30_000 },
    prices: { [Resource.Money]: 200 },
  },
};
