import { batch, createMemo, createSignal, type Accessor } from "solid-js";
import {
  cloneMarketModelSettings,
  defaultMarketModelSettings,
  eventExcitationMatrix,
  eventVector,
  simulationEventTypes,
  type MarketModelSettings,
  type MarketRegime,
  type MarketEventSetting,
  type OrderPriceDistribution,
  type OrderSelectionDistribution,
  type OrderSizeDistribution,
  type SimulationEventVector,
  type SimulationExcitationMatrix,
  type SimulationEventSettingGroup,
} from "./types";
import { clamp, halfLifeToDecay } from "../utils";
import type { Distributions } from "../distributions";
import type { SimulationCapitalState } from "./capital";
import type { SimulationOrderPlacementOptions } from "./orderPlacement";

type ScalarMarketModelSetting = Exclude<
  keyof MarketModelSettings,
  "excitementHalfLife" | "excitationMatrix" | "publicInterest"
>;

type SimulationOrchestrator = {
  cancellation: {
    sampleOrderIndex: (orderCount: number) => number;
  };
  orderPlacement: Omit<SimulationOrderPlacementOptions, "capital" | "market" | "time">;
  eventStream: {
    applyMarketParameterEvents: (dt: number, capital: SimulationCapitalState) => void;
    excitementDecay: Accessor<number[]>;
    baselineActivity: Accessor<number[]>;
    excitationMatrix: Accessor<number[][]>;
    distributions: Distributions;
  };
};

export type SimulationOrchestratorSnapshot = {
  regime: MarketRegime;
  marketModelSettings: MarketModelSettings;
  marketParameterEffectInstances: MarketParameterEffectInstance[];
  marketParameterEffects: MarketParameterEffects;
  orderPriceDistribution: OrderPriceDistribution;
  orderSelectionDistribution: OrderSelectionDistribution;
  orderSizeDistribution: OrderSizeDistribution;
};

export type SimulationOrchestratorController = {
  regime: Accessor<MarketRegime>;
  getMarketModelSettings: () => MarketModelSettings;
  getOrderPriceDistribution: Accessor<OrderPriceDistribution>;
  getOrderSelectionDistribution: Accessor<OrderSelectionDistribution>;
  getOrderSizeDistribution: Accessor<OrderSizeDistribution>;
  restore: (snapshot: SimulationOrchestratorSnapshot) => void;
  setMarketModelEventSetting: (
    group: SimulationEventSettingGroup,
    eventType: MarketEventSetting,
    value: number,
  ) => void;
  setMarketModelExcitation: (source: MarketEventSetting, target: MarketEventSetting, value: number) => void;
  setMarketModelSetting: (key: ScalarMarketModelSetting, value: number) => void;
  setMarketModelSettings: (settings: MarketModelSettings) => void;
  setOrderPriceDistribution: (distribution: OrderPriceDistribution) => void;
  setOrderSelectionDistribution: (distribution: OrderSelectionDistribution) => void;
  setOrderSizeDistribution: (distribution: OrderSizeDistribution) => void;
  snapshot: () => SimulationOrchestratorSnapshot;
};

type SimulationOrchestratorOptions = {
  distributions: Distributions;
};

type MarketParameterEffects = MarketModelSettings;

type PartialSimulationExcitationMatrix = Partial<Record<MarketEventSetting, Partial<SimulationEventVector>>>;
type MarketParameterEffectOverrides = Partial<
  Omit<MarketParameterEffects, "excitementHalfLife" | "excitationMatrix" | "publicInterest">
> & {
  excitementHalfLife?: Partial<SimulationEventVector>;
  excitationMatrix?: PartialSimulationExcitationMatrix;
  publicInterest?: Partial<SimulationEventVector>;
};

type MarketParameterEvent = {
  effects: MarketParameterEffects;
  meanHalfLifeMs: number;
};

type MarketParameterEffectInstance = {
  effects: MarketParameterEffects;
  halfLifeMs: number | null;
  startsInMs: number;
  capitalFlowApplied: boolean;
};

type MarketParameterScenarioEvent = {
  effects: MarketParameterEffects;
  halfLifeMs: number | null;
  startsInMs: number;
};

type MarketParameterScenario = {
  events: MarketParameterScenarioEvent[];
};

type MarketParameterTrigger =
  | { kind: "event"; event: MarketParameterEvent }
  | { kind: "regime" }
  | { kind: "scenario"; scenario: MarketParameterScenario };

const zeroEventVector = (): SimulationEventVector => ({
  "market-buy": 0,
  "market-sell": 0,
  "order-buy": 0,
  "order-sell": 0,
  "cancel-buy": 0,
  "cancel-sell": 0,
});

const zeroExcitationMatrix = (): SimulationExcitationMatrix => ({
  "market-buy": zeroEventVector(),
  "market-sell": zeroEventVector(),
  "order-buy": zeroEventVector(),
  "order-sell": zeroEventVector(),
  "cancel-buy": zeroEventVector(),
  "cancel-sell": zeroEventVector(),
});

const defaultMarketParameterEffects: MarketParameterEffects = {
  publicInterest: zeroEventVector(),
  excitementHalfLife: zeroEventVector(),
  excitationMatrix: zeroExcitationMatrix(),
  meanPrice: 0,
  priceVariance: 0,
  meanSize: 0,
  sizeVariance: 0,
  cancellationCenter: 0,
  cancellationVariance: 0,
  capitalFlow: 0,
  spreadHalfRateSize: 0,
  spreadMaxFraction: 0,
  spreadMeanDistance: 0,
};

const marketParameterEventRatePerSecond = 1 / 75;
const cloneMarketParameterEffects = (effects: MarketParameterEffects): MarketParameterEffects =>
  createMarketParameterEffects(effects);

const cloneMarketParameterEffectInstance = (
  instance: MarketParameterEffectInstance,
): MarketParameterEffectInstance => ({
  effects: cloneMarketParameterEffects(instance.effects),
  halfLifeMs: instance.halfLifeMs,
  startsInMs: instance.startsInMs,
  capitalFlowApplied: instance.capitalFlowApplied,
});

const addEventVector = (left: SimulationEventVector, right: SimulationEventVector): SimulationEventVector => ({
  "market-buy": left["market-buy"] + right["market-buy"],
  "market-sell": left["market-sell"] + right["market-sell"],
  "order-buy": left["order-buy"] + right["order-buy"],
  "order-sell": left["order-sell"] + right["order-sell"],
  "cancel-buy": left["cancel-buy"] + right["cancel-buy"],
  "cancel-sell": left["cancel-sell"] + right["cancel-sell"],
});

const scaleEventVector = (vector: SimulationEventVector, factor: number): SimulationEventVector => ({
  "market-buy": vector["market-buy"] * factor,
  "market-sell": vector["market-sell"] * factor,
  "order-buy": vector["order-buy"] * factor,
  "order-sell": vector["order-sell"] * factor,
  "cancel-buy": vector["cancel-buy"] * factor,
  "cancel-sell": vector["cancel-sell"] * factor,
});

const hasVisibleEventVector = (vector: SimulationEventVector): boolean =>
  simulationEventTypes.some((eventType) => Math.abs(vector[eventType]) > 0.001);

const addExcitationMatrix = (
  left: SimulationExcitationMatrix,
  right: SimulationExcitationMatrix,
): SimulationExcitationMatrix => ({
  "market-buy": addEventVector(left["market-buy"], right["market-buy"]),
  "market-sell": addEventVector(left["market-sell"], right["market-sell"]),
  "order-buy": addEventVector(left["order-buy"], right["order-buy"]),
  "order-sell": addEventVector(left["order-sell"], right["order-sell"]),
  "cancel-buy": addEventVector(left["cancel-buy"], right["cancel-buy"]),
  "cancel-sell": addEventVector(left["cancel-sell"], right["cancel-sell"]),
});

const scaleExcitationMatrix = (matrix: SimulationExcitationMatrix, factor: number): SimulationExcitationMatrix => ({
  "market-buy": scaleEventVector(matrix["market-buy"], factor),
  "market-sell": scaleEventVector(matrix["market-sell"], factor),
  "order-buy": scaleEventVector(matrix["order-buy"], factor),
  "order-sell": scaleEventVector(matrix["order-sell"], factor),
  "cancel-buy": scaleEventVector(matrix["cancel-buy"], factor),
  "cancel-sell": scaleEventVector(matrix["cancel-sell"], factor),
});

const hasVisibleExcitationMatrix = (matrix: SimulationExcitationMatrix): boolean =>
  simulationEventTypes.some((eventType) => hasVisibleEventVector(matrix[eventType]));

const addMarketParameterEffects = (
  left: MarketParameterEffects,
  right: MarketParameterEffects,
): MarketParameterEffects => ({
  publicInterest: addEventVector(left.publicInterest, right.publicInterest),
  excitementHalfLife: addEventVector(left.excitementHalfLife, right.excitementHalfLife),
  excitationMatrix: addExcitationMatrix(left.excitationMatrix, right.excitationMatrix),
  meanPrice: left.meanPrice + right.meanPrice,
  priceVariance: left.priceVariance + right.priceVariance,
  meanSize: left.meanSize + right.meanSize,
  sizeVariance: left.sizeVariance + right.sizeVariance,
  cancellationCenter: left.cancellationCenter + right.cancellationCenter,
  cancellationVariance: left.cancellationVariance + right.cancellationVariance,
  capitalFlow: left.capitalFlow + right.capitalFlow,
  spreadHalfRateSize: left.spreadHalfRateSize + right.spreadHalfRateSize,
  spreadMaxFraction: left.spreadMaxFraction + right.spreadMaxFraction,
  spreadMeanDistance: left.spreadMeanDistance + right.spreadMeanDistance,
});

const scaleMarketParameterEffects = (effects: MarketParameterEffects, factor: number): MarketParameterEffects => ({
  publicInterest: scaleEventVector(effects.publicInterest, factor),
  excitementHalfLife: scaleEventVector(effects.excitementHalfLife, factor),
  excitationMatrix: scaleExcitationMatrix(effects.excitationMatrix, factor),
  meanPrice: effects.meanPrice * factor,
  priceVariance: effects.priceVariance * factor,
  meanSize: effects.meanSize * factor,
  sizeVariance: effects.sizeVariance * factor,
  cancellationCenter: effects.cancellationCenter * factor,
  cancellationVariance: effects.cancellationVariance * factor,
  capitalFlow: effects.capitalFlow * factor,
  spreadHalfRateSize: effects.spreadHalfRateSize * factor,
  spreadMaxFraction: effects.spreadMaxFraction * factor,
  spreadMeanDistance: effects.spreadMeanDistance * factor,
});

const hasVisibleMarketParameterEffect = (effects: MarketParameterEffects): boolean =>
  hasVisibleEventVector(effects.publicInterest) ||
  hasVisibleEventVector(effects.excitementHalfLife) ||
  hasVisibleExcitationMatrix(effects.excitationMatrix) ||
  Math.abs(effects.meanPrice) > 0.001 ||
  Math.abs(effects.priceVariance) > 0.001 ||
  Math.abs(effects.meanSize) > 0.001 ||
  Math.abs(effects.sizeVariance) > 0.001 ||
  Math.abs(effects.cancellationCenter) > 0.001 ||
  Math.abs(effects.cancellationVariance) > 0.001 ||
  Math.abs(effects.capitalFlow) > 0.001 ||
  Math.abs(effects.spreadHalfRateSize) > 0.001 ||
  Math.abs(effects.spreadMaxFraction) > 0.001 ||
  Math.abs(effects.spreadMeanDistance) > 0.001;

const effectFactor = (effect: number): number => Math.exp(clamp(effect, -1, 1));

const scaleEventRate = (rate: number, effect: number): number => rate * effectFactor(effect);

const scalePositiveSetting = (value: number, effect: number): number => value * effectFactor(effect);

const applyCapitalFlow = (capital: SimulationCapitalState, effect: number): void => {
  const money = capital.total.Money();
  const stock = capital.total.Stock();

  capital.addTotalCapital({
    Money: money * (Math.exp(effect) - 1),
    Stock: stock * (Math.exp(effect) - 1),
  });
};

const createMarketParameterEffectInstance = (
  effects: MarketParameterEffects,
  halfLifeMs: number | null,
  startsInMs: number,
): MarketParameterEffectInstance => ({
  effects,
  halfLifeMs,
  startsInMs,
  capitalFlowApplied: false,
});

const applyStartedMarketParameterEffect = (
  capital: SimulationCapitalState,
  instance: MarketParameterEffectInstance,
): MarketParameterEffectInstance => {
  if (instance.startsInMs > 0 || instance.capitalFlowApplied) return instance;

  if (instance.effects.capitalFlow !== 0) applyCapitalFlow(capital, instance.effects.capitalFlow);

  return { ...instance, capitalFlowApplied: true };
};

const createMarketParameterEffects = (effects: MarketParameterEffectOverrides): MarketParameterEffects => ({
  ...defaultMarketParameterEffects,
  ...effects,
  publicInterest: { ...defaultMarketParameterEffects.publicInterest, ...effects.publicInterest },
  excitementHalfLife: { ...defaultMarketParameterEffects.excitementHalfLife, ...effects.excitementHalfLife },
  excitationMatrix: {
    "market-buy": {
      ...defaultMarketParameterEffects.excitationMatrix["market-buy"],
      ...effects.excitationMatrix?.["market-buy"],
    },
    "market-sell": {
      ...defaultMarketParameterEffects.excitationMatrix["market-sell"],
      ...effects.excitationMatrix?.["market-sell"],
    },
    "order-buy": {
      ...defaultMarketParameterEffects.excitationMatrix["order-buy"],
      ...effects.excitationMatrix?.["order-buy"],
    },
    "order-sell": {
      ...defaultMarketParameterEffects.excitationMatrix["order-sell"],
      ...effects.excitationMatrix?.["order-sell"],
    },
    "cancel-buy": {
      ...defaultMarketParameterEffects.excitationMatrix["cancel-buy"],
      ...effects.excitationMatrix?.["cancel-buy"],
    },
    "cancel-sell": {
      ...defaultMarketParameterEffects.excitationMatrix["cancel-sell"],
      ...effects.excitationMatrix?.["cancel-sell"],
    },
  },
});

const marketParameterEvent = (
  effects: MarketParameterEffectOverrides,
  meanHalfLifeMs: number,
): MarketParameterEvent => ({
  effects: createMarketParameterEffects(effects),
  meanHalfLifeMs,
});

const scenarioEvent = (
  startsInMs: number,
  halfLifeMs: number | null,
  effects: MarketParameterEffectOverrides,
): MarketParameterScenarioEvent => ({
  effects: createMarketParameterEffects(effects),
  halfLifeMs,
  startsInMs,
});

const marketParameterScenario = (events: MarketParameterScenarioEvent[]): MarketParameterScenario => ({ events });

// News changes the intensity of trading and the willingness to quote near
// the touch together. All shocks decay so successive headlines cannot build
// up a permanent directional bias or push distances out of the basis-point range.
const rush = { "market-buy": 0.55, "market-sell": 0.55 };
const recovery = { spreadHalfRateSize: -0.3, spreadMeanDistance: -0.2 };
const marketParameterEvents: MarketParameterEvent[] = [
  marketParameterEvent({ publicInterest: { "market-buy": 0.45, "market-sell": -0.15 } }, 18_000),
  marketParameterEvent({ publicInterest: { "market-sell": 0.45, "market-buy": -0.15 } }, 18_000),
  marketParameterEvent({ publicInterest: rush, spreadHalfRateSize: 0.4 }, 12_000),
  marketParameterEvent({ meanPrice: 0.3, priceVariance: 0.35, spreadMeanDistance: 0.3 }, 25_000),
  marketParameterEvent(recovery, 30_000),
];

const marketParameterScenarios: MarketParameterScenario[] = [
  marketParameterScenario([
    scenarioEvent(0, 12_000, { publicInterest: rush, spreadMaxFraction: -0.35 }),
    scenarioEvent(15_000, 25_000, recovery),
  ]),
  marketParameterScenario([
    scenarioEvent(0, 20_000, { publicInterest: { "cancel-buy": 0.3, "cancel-sell": 0.3 }, priceVariance: 0.2 }),
    scenarioEvent(10_000, 15_000, { publicInterest: rush }),
    scenarioEvent(30_000, 30_000, recovery),
  ]),
];

// Log multipliers preserve the selected preset and the balance between sides.
// The same regime persists until the next transition, independently of headlines.
function regimeEffects(sweeps: number, makers: number, cancels: number, distance: number) {
  return createMarketParameterEffects({
    publicInterest: {
      "market-buy": Math.log(sweeps),
      "market-sell": Math.log(sweeps),
      "order-buy": Math.log(makers),
      "order-sell": Math.log(makers),
      "cancel-buy": Math.log(cancels),
      "cancel-sell": Math.log(cancels),
    },
    meanPrice: Math.log(distance),
    priceVariance: Math.log(distance),
    spreadMeanDistance: Math.log(distance),
    spreadHalfRateSize: Math.log(distance),
  });
}

const regimes: Record<MarketRegime, MarketParameterEffects> = {
  calm: regimeEffects(0.65, 1.08, 0.9, 0.85),
  active: defaultMarketParameterEffects,
  turbulent: regimeEffects(1.38, 1, 1.12, 1.15),
};

const marketParameterTriggers: MarketParameterTrigger[] = [
  ...marketParameterEvents.map((event): MarketParameterTrigger => ({ kind: "event", event })),
  // Three out of ten arrivals change regime, once every 250 trading seconds on average.
  { kind: "regime" },
  { kind: "regime" },
  { kind: "regime" },
  ...marketParameterScenarios.map((scenario): MarketParameterTrigger => ({ kind: "scenario", scenario })),
];

const marketParameterEventInstances = (
  event: MarketParameterEvent,
  distributions: Pick<Distributions, "sampleExponential">,
): MarketParameterEffectInstance[] => {
  const halfLifeMs = distributions.sampleExponential(event.meanHalfLifeMs);

  return [createMarketParameterEffectInstance(event.effects, halfLifeMs, 0)];
};

const marketParameterScenarioInstances = (
  scenario: MarketParameterScenario,
  elapsedSinceTriggeredMs: number,
): MarketParameterEffectInstance[] =>
  scenario.events.map((event) =>
    createMarketParameterEffectInstance(
      event.effects,
      event.halfLifeMs,
      Math.max(0, event.startsInMs - elapsedSinceTriggeredMs),
    ),
  );

export const createOrchestrator = (
  options: SimulationOrchestratorOptions,
): {
  orchestrator: SimulationOrchestrator;
  controller: SimulationOrchestratorController;
} => {
  const { distributions } = options;
  const [regime, setRegime] = createSignal<MarketRegime>("active");
  const [modelSettings, setModelSettings] = createSignal(defaultMarketModelSettings);
  const [orderPriceDistribution, setOrderPriceDistribution] = createSignal<OrderPriceDistribution>("lognormal");
  const [orderSizeDistribution, setOrderSizeDistribution] = createSignal<OrderSizeDistribution>("lognormal");
  const [orderSelectionDistribution, setOrderSelectionDistribution] =
    createSignal<OrderSelectionDistribution>("uniform");
  const [marketParameterEffectInstances, setMarketParameterEffectInstances] = createSignal<
    MarketParameterEffectInstance[]
  >([]);
  const getMarketModelSettings = (): MarketModelSettings => cloneMarketModelSettings(modelSettings());
  const setMarketModelSettings = (settings: MarketModelSettings): void => {
    setModelSettings(cloneMarketModelSettings(settings));
  };
  const setMarketModelSetting = (key: ScalarMarketModelSetting, value: number): void => {
    setModelSettings((current) => ({ ...current, [key]: value }));
  };
  const setMarketModelEventSetting = (
    group: SimulationEventSettingGroup,
    eventType: MarketEventSetting,
    value: number,
  ): void => {
    setModelSettings((current) => ({
      ...current,
      [group]: { ...current[group], [eventType]: value },
    }));
  };
  const setMarketModelExcitation = (source: MarketEventSetting, target: MarketEventSetting, value: number): void => {
    setModelSettings((current) => ({
      ...current,
      excitationMatrix: {
        ...current.excitationMatrix,
        [source]: { ...current.excitationMatrix[source], [target]: value },
      },
    }));
  };
  const updateOrderPriceDistribution = (distribution: OrderPriceDistribution): void => {
    setOrderPriceDistribution(distribution);
  };
  const updateOrderSizeDistribution = (distribution: OrderSizeDistribution): void => {
    setOrderSizeDistribution(distribution);
  };
  const updateOrderSelectionDistribution = (distribution: OrderSelectionDistribution): void => {
    setOrderSelectionDistribution(distribution);
  };
  const snapshot = (): SimulationOrchestratorSnapshot => ({
    regime: regime(),
    marketModelSettings: getMarketModelSettings(),
    marketParameterEffectInstances: marketParameterEffectInstances().map(cloneMarketParameterEffectInstance),
    marketParameterEffects: cloneMarketParameterEffects(marketParameterEffects()),
    orderPriceDistribution: orderPriceDistribution(),
    orderSelectionDistribution: orderSelectionDistribution(),
    orderSizeDistribution: orderSizeDistribution(),
  });
  const restore = (snapshot: SimulationOrchestratorSnapshot): void => {
    batch(() => {
      // Room snapshots can cross a service update without passing through the solo file validator.
      setRegime(snapshot.regime ?? "active");
      setMarketModelSettings(snapshot.marketModelSettings);
      setMarketParameterEffectInstances(
        snapshot.marketParameterEffectInstances.map(cloneMarketParameterEffectInstance),
      );
      setOrderPriceDistribution(snapshot.orderPriceDistribution);
      setOrderSelectionDistribution(snapshot.orderSelectionDistribution);
      setOrderSizeDistribution(snapshot.orderSizeDistribution);
    });
  };

  const marketParameterEffects = createMemo((): MarketParameterEffects => {
    return marketParameterEffectInstances()
      .filter((instance) => instance.startsInMs <= 0)
      .reduce((effects, instance) => addMarketParameterEffects(effects, instance.effects), regimes[regime()]);
  });

  const excitementDecay = createMemo(() => {
    const parameters = modelSettings();
    const effects = marketParameterEffects();

    return eventVector({
      "market-buy": Math.max(0, parameters.excitementHalfLife["market-buy"] + effects.excitementHalfLife["market-buy"]),
      "market-sell": Math.max(
        0,
        parameters.excitementHalfLife["market-sell"] + effects.excitementHalfLife["market-sell"],
      ),
      "order-buy": Math.max(0, parameters.excitementHalfLife["order-buy"] + effects.excitementHalfLife["order-buy"]),
      "order-sell": Math.max(0, parameters.excitementHalfLife["order-sell"] + effects.excitementHalfLife["order-sell"]),
      "cancel-buy": Math.max(0, parameters.excitementHalfLife["cancel-buy"] + effects.excitementHalfLife["cancel-buy"]),
      "cancel-sell": Math.max(
        0,
        parameters.excitementHalfLife["cancel-sell"] + effects.excitementHalfLife["cancel-sell"],
      ),
    }).map(halfLifeToDecay);
  });
  const excitationMatrix = createMemo((): number[][] => {
    const parameters = modelSettings();
    const effects = marketParameterEffects();
    const effectMatrix = eventExcitationMatrix(effects.excitationMatrix);

    const decay = excitementDecay();
    // Bound the expected follow-up count per event across overlapping news shocks.
    // Zero half-life disables the corresponding aftershock.
    return eventExcitationMatrix(parameters.excitationMatrix).map((row, source) => {
      const rates = row.map((rate, target) =>
        decay[target] === 0 ? 0 : Math.max(0, rate + effectMatrix[source][target]),
      );
      const count = rates.reduce((total, rate, target) => total + (rate === 0 ? 0 : rate / decay[target]), 0);
      return count > 0.76 ? rates.map((rate) => (rate * 0.76) / count) : rates;
    });
  });

  const baselineActivity = createMemo((): number[] => {
    const parameters = modelSettings();
    const effects = marketParameterEffects();

    return eventVector({
      "market-buy": scaleEventRate(parameters.publicInterest["market-buy"], effects.publicInterest["market-buy"]),
      "market-sell": scaleEventRate(parameters.publicInterest["market-sell"], effects.publicInterest["market-sell"]),
      "order-buy": scaleEventRate(parameters.publicInterest["order-buy"], effects.publicInterest["order-buy"]),
      "order-sell": scaleEventRate(parameters.publicInterest["order-sell"], effects.publicInterest["order-sell"]),
      "cancel-buy": scaleEventRate(parameters.publicInterest["cancel-buy"], effects.publicInterest["cancel-buy"]),
      "cancel-sell": scaleEventRate(parameters.publicInterest["cancel-sell"], effects.publicInterest["cancel-sell"]),
    });
  });

  const applyMarketParameterEvents = (dt: number, capital: SimulationCapitalState): void => {
    const eventTimes = distributions.samplePoissonProcessEventTimes(marketParameterEventRatePerSecond, dt);
    if (!eventTimes.length && !marketParameterEffectInstances().length) return;
    let nextRegime = regime();

    setMarketParameterEffectInstances((current) => {
      const next = current
        .map((instance) => {
          const startsInMs = Math.max(0, instance.startsInMs - dt);
          const activeTimeMs = instance.startsInMs <= 0 ? dt : Math.max(0, dt - instance.startsInMs);
          let nextInstance = applyStartedMarketParameterEffect(capital, { ...instance, startsInMs });

          if (nextInstance.halfLifeMs !== null && activeTimeMs > 0) {
            const decay = Math.exp((-Math.LN2 * activeTimeMs) / nextInstance.halfLifeMs);
            nextInstance = { ...nextInstance, effects: scaleMarketParameterEffects(nextInstance.effects, decay) };
          }

          return nextInstance;
        })
        .filter(
          (instance) =>
            instance.startsInMs > 0 ||
            instance.halfLifeMs === null ||
            hasVisibleMarketParameterEffect(instance.effects),
        );

      for (const eventTime of eventTimes) {
        const trigger = marketParameterTriggers[distributions.sampleUniformInteger(0, marketParameterTriggers.length)];
        if (trigger.kind === "regime") {
          nextRegime = nextRegime === "active" ? (distributions.sampleBernoulli(0.5) ? "calm" : "turbulent") : "active";
          continue;
        }
        const instances =
          trigger.kind === "event"
            ? marketParameterEventInstances(trigger.event, distributions)
            : marketParameterScenarioInstances(trigger.scenario, dt - eventTime);
        for (const instance of instances) {
          next.push(applyStartedMarketParameterEffect(capital, instance));
        }
      }

      return next;
    });

    setRegime(nextRegime);
  };

  const sampleUniformWithStandardDeviation = (mean: number, standardDeviation: number, min: number): number => {
    const halfRange = Math.max(0, standardDeviation) * Math.sqrt(3);
    const low = Math.max(min, mean - halfRange);
    const high = Math.max(low, mean + halfRange);

    return distributions.sampleUniform(low, high);
  };

  const sampleLogNormal = (mean: number, sd: number): number => {
    if (mean === 0) return 0;
    const ratio = 1 + (sd / mean) ** 2;
    return distributions.sampleLogNormal(mean / Math.sqrt(ratio), Math.sqrt(Math.log(ratio)));
  };

  const sampleOrderDistance = (): number => {
    const parameters = modelSettings();
    const effects = marketParameterEffects();
    const mean = scalePositiveSetting(parameters.meanPrice, effects.meanPrice);
    const standardDeviation = scalePositiveSetting(parameters.priceVariance, effects.priceVariance);

    const distance = (() => {
      switch (orderPriceDistribution()) {
        case "lognormal":
          return sampleLogNormal(mean, standardDeviation);
        case "uniform":
          return sampleUniformWithStandardDeviation(mean, standardDeviation, -Infinity);
        case "normal":
          return distributions.sampleNormal(mean, standardDeviation);
      }
    })();
    return Math.max(Number.EPSILON, Math.abs(distance));
  };

  const sampleOrderSize = (): number => {
    const parameters = modelSettings();
    const effects = marketParameterEffects();
    const mean = scalePositiveSetting(parameters.meanSize, effects.meanSize);
    const standardDeviation = scalePositiveSetting(parameters.sizeVariance, effects.sizeVariance);

    switch (orderSizeDistribution()) {
      case "lognormal":
        return Math.min(25 * mean, sampleLogNormal(mean, standardDeviation));
      case "uniform":
        return sampleUniformWithStandardDeviation(mean, standardDeviation, Number.EPSILON);
      case "normal":
        return Math.max(Number.EPSILON, Math.abs(distributions.sampleNormal(mean, standardDeviation)));
    }
  };

  const sampleCancellationOrderIndex = (orderCount: number): number => {
    if (orderCount <= 1) return 0;

    switch (orderSelectionDistribution()) {
      case "uniform":
      case "normal": {
        const parameters = modelSettings();
        const effects = marketParameterEffects();
        const mean = clamp(parameters.cancellationCenter + effects.cancellationCenter, 0, 1) * (orderCount - 1);
        const standardDeviation =
          Math.max(0, scalePositiveSetting(parameters.cancellationVariance, effects.cancellationVariance)) * orderCount;
        const sample =
          orderSelectionDistribution() === "uniform"
            ? sampleUniformWithStandardDeviation(mean, standardDeviation, 0)
            : distributions.sampleNormal(mean, standardDeviation);

        return Math.round(clamp(sample, 0, orderCount - 1));
      }
    }
  };

  const orchestrator: SimulationOrchestrator = {
    cancellation: {
      // todo: price movement - if moved awy from order, increase cancel prob and decrease if moved to the order
      // todo: distance?
      // todo: time
      // todo: queue volume
      sampleOrderIndex: sampleCancellationOrderIndex,
    },
    orderPlacement: {
      // todo: anchoring - min, max in interval(s)
      // todo: anchoring - round anchor,
      // todo: anchoring - liquidity anchors (place right before a wall)
      // todo: near/far distributions.
      distributions,
      inSpread: {
        max: () => {
          const parameters = modelSettings();
          const effects = marketParameterEffects();

          return clamp(scalePositiveSetting(parameters.spreadMaxFraction, effects.spreadMaxFraction), 0, 1);
        },
        halfRateSize: () => {
          const parameters = modelSettings();
          const effects = marketParameterEffects();

          return scalePositiveSetting(parameters.spreadHalfRateSize, effects.spreadHalfRateSize);
        },
        mean: () => {
          const parameters = modelSettings();
          const effects = marketParameterEffects();

          return scalePositiveSetting(parameters.spreadMeanDistance, effects.spreadMeanDistance);
        },
      },
      sampleOrderSize,
      sampleOrderDistance,
    },
    eventStream: {
      applyMarketParameterEvents,
      excitementDecay,
      baselineActivity,
      excitationMatrix,
      distributions,
    },
  };

  const controller: SimulationOrchestratorController = {
    regime,
    getMarketModelSettings,
    getOrderPriceDistribution: orderPriceDistribution,
    getOrderSelectionDistribution: orderSelectionDistribution,
    getOrderSizeDistribution: orderSizeDistribution,
    restore,
    setMarketModelEventSetting,
    setMarketModelExcitation,
    setMarketModelSetting,
    setMarketModelSettings,
    setOrderPriceDistribution: updateOrderPriceDistribution,
    setOrderSelectionDistribution: updateOrderSelectionDistribution,
    setOrderSizeDistribution: updateOrderSizeDistribution,
    snapshot,
  };

  return { orchestrator, controller };
};
