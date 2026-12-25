import { batch, createSignal } from "solid-js";
import type { PriceScaleKind, QuotePriceKind } from "../market";
import { createRngSeed } from "../rng";
import type { StoreEncoding } from "../storage/interface";
import type { AutosaveStatus } from "./autosaveStatus";

export const enum HistogramNormalization {
  Linear = "linear",
  Logarithmic = "logarithmic",
}
export const alertDirections = ["above", "below"] as const;
export type AlertDirection = (typeof alertDirections)[number];
type PriceAlert = { id: number; direction: AlertDirection; price: number; triggered: boolean };
export const maxPriceAlerts = 4;
export const validAlertPrice = (price: number) => Number.isFinite(price) && price > 0 && price <= 1_000_000;

export const createChartToggles = () => {
  const [isEmaEnabled, setIsEmaEnabled] = createSignal(false);
  const [isSmaEnabled, setIsSmaEnabled] = createSignal(false);
  const [isBollingerEnabled, setIsBollingerEnabled] = createSignal(false);
  const [showChartLevels, setShowChartLevels] = createSignal(true);
  return {
    isEmaEnabled,
    setIsEmaEnabled,
    isSmaEnabled,
    setIsSmaEnabled,
    isBollingerEnabled,
    setIsBollingerEnabled,
    showChartLevels,
    setShowChartLevels,
  };
};

export type SettingsSnapshot = {
  isEmaEnabled: boolean;
  isSmaEnabled: boolean;
  isBollingerEnabled: boolean;
  showChartLevels: boolean;
  priceAlerts: PriceAlert[];
  autosaveEncoding: StoreEncoding;
  autosaveEnabled: boolean;
  autosaveFileName: string;
  autosaveIntervalMinutes: number;
  cancellationCandidatesCount: number;
  candleInterval: number;
  deltaSnapshotInterval: number;
  effectsVolume: number;
  frontierPickerSize: number;
  heatmapNormalization: PriceScaleKind;
  histogramFanout: number;
  histogramNormalization: HistogramNormalization;
  histogramPriceReference: number;
  histogramWindowFraction: number;
  isHeatmapEnabled: boolean;
  isHistogramCumulative: boolean;
  isHistogramEnabled: boolean;
  isSimulationPaused: boolean;
  lastSaveAt: string | null;
  masterVolume: number;
  musicVolume: number;
  orderBookFanout: number;
  orderBookLevels: number;
  priceScale: PriceScaleKind;
  quotePriceKind: QuotePriceKind;
  seed: number;
  showFrameRate: boolean;
  simulationSpeed: number;
};
export const createSettings = (alertsEnabled: () => boolean) => {
  const toggles = createChartToggles();
  const [priceAlerts, setPriceAlerts] = createSignal<PriceAlert[]>([]);
  const addPriceAlert = (direction: AlertDirection, price: number) => {
    const alerts = priceAlerts();
    if (!alertsEnabled() || alerts.length >= maxPriceAlerts || !validAlertPrice(price)) return;
    let id = 1;
    while (alerts.some((alert) => alert.id === id)) id++;
    setPriceAlerts([...alerts, { id, direction, price, triggered: false }]);
  };
  const removePriceAlert = (id: number) => setPriceAlerts((alerts) => alerts.filter((alert) => alert.id !== id));
  const clearTriggeredAlerts = () => setPriceAlerts((alerts) => alerts.filter((alert) => !alert.triggered));
  const triggerPriceAlert = (id: number) =>
    setPriceAlerts((alerts) => alerts.map((alert) => (alert.id === id ? { ...alert, triggered: true } : alert)));
  const checkPriceAlerts = (mid: number) => {
    if (!alertsEnabled() || !Number.isFinite(mid) || mid <= 0) return [];
    const crossed = priceAlerts().filter(
      (alert) => !alert.triggered && (alert.direction === "above" ? mid >= alert.price : mid <= alert.price),
    );
    batch(() => {
      for (const alert of crossed) triggerPriceAlert(alert.id);
    });
    return crossed;
  };

  const [cancellationCandidatesCount, setCancellationCandidatesCount] = createSignal(64);
  const [deltaSnapshotInterval, setDeltaSnapshotInterval] = createSignal(100);
  const [orderBookFanout, setOrderBookFanout] = createSignal(5);
  const [orderBookLevels, setOrderBookLevels] = createSignal(5);
  const [seed, setSeed] = createSignal(createRngSeed());
  const [histogramPriceReference, setHistogramPriceReference] = createSignal(1);
  const [histogramFanout, setHistogramFanout] = createSignal(5);
  const [frontierPickerSize, setFrontierPickerSize] = createSignal(3);
  const [candleInterval, setCandleInterval] = createSignal(1_000);
  const [priceScale, setPriceScale] = createSignal<PriceScaleKind>("linear");
  const [quotePriceKind, setQuotePriceKind] = createSignal<QuotePriceKind>("buy");
  const [isHeatmapEnabled, setIsHeatmapEnabled] = createSignal(false);
  const [heatmapNormalization, setHeatmapNormalization] = createSignal<PriceScaleKind>("logarithmic");
  const [isHistogramEnabled, setIsHistogramEnabled] = createSignal(false);
  const [isHistogramCumulative, setIsHistogramCumulative] = createSignal(true);
  const [histogramNormalization, setHistogramNormalization] = createSignal<HistogramNormalization>(
    HistogramNormalization.Linear,
  );
  const [histogramWindowFraction, setHistogramWindowFraction] = createSignal(0.01);
  const [showFrameRate, setShowFrameRate] = createSignal(false);
  const [autosaveEnabled, setAutosaveEnabled] = createSignal(true);
  const [autosaveEncoding, setAutosaveEncoding] = createSignal<StoreEncoding>("json");
  const [autosaveFileName, setAutosaveFileName] = createSignal("capital-city.json");
  const [autosaveIntervalMinutes, setAutosaveIntervalMinutes] = createSignal(0.5);
  const [lastSaveAt, setLastSaveAt] = createSignal<string | null>(null);
  const [simulationSpeed, setSimulationSpeed] = createSignal(1);
  const [isSimulationPaused, setIsSimulationPaused] = createSignal(false);
  const [masterVolume, setMasterVolume] = createSignal(70);
  const [musicVolume, setMusicVolume] = createSignal(70);
  const [effectsVolume, setEffectsVolume] = createSignal(70);
  const [autosaveStatus, setBrowserSaveStatus] = createSignal<AutosaveStatus<unknown>>({
    entry: null,
    reason: "storage-checking",
    variant: "needs-attention",
  });

  const snapshot = (): SettingsSnapshot => ({
    isEmaEnabled: toggles.isEmaEnabled(),
    isSmaEnabled: toggles.isSmaEnabled(),
    isBollingerEnabled: toggles.isBollingerEnabled(),
    showChartLevels: toggles.showChartLevels(),
    priceAlerts: priceAlerts(),
    autosaveEncoding: autosaveEncoding(),
    autosaveEnabled: autosaveEnabled(),
    autosaveFileName: autosaveFileName(),
    autosaveIntervalMinutes: autosaveIntervalMinutes(),
    cancellationCandidatesCount: cancellationCandidatesCount(),
    candleInterval: candleInterval(),
    deltaSnapshotInterval: deltaSnapshotInterval(),
    effectsVolume: effectsVolume(),
    frontierPickerSize: frontierPickerSize(),
    heatmapNormalization: heatmapNormalization(),
    histogramFanout: histogramFanout(),
    histogramNormalization: histogramNormalization(),
    histogramPriceReference: histogramPriceReference(),
    histogramWindowFraction: histogramWindowFraction(),
    isHeatmapEnabled: isHeatmapEnabled(),
    isHistogramCumulative: isHistogramCumulative(),
    isHistogramEnabled: isHistogramEnabled(),
    isSimulationPaused: isSimulationPaused(),
    lastSaveAt: lastSaveAt(),
    masterVolume: masterVolume(),
    musicVolume: musicVolume(),
    orderBookFanout: orderBookFanout(),
    orderBookLevels: orderBookLevels(),
    priceScale: priceScale(),
    quotePriceKind: quotePriceKind(),
    seed: seed(),
    showFrameRate: showFrameRate(),
    simulationSpeed: simulationSpeed(),
  });

  const restore = (snapshot: SettingsSnapshot): void => {
    batch(() => {
      toggles.setIsEmaEnabled(snapshot.isEmaEnabled);
      toggles.setIsSmaEnabled(snapshot.isSmaEnabled);
      toggles.setIsBollingerEnabled(snapshot.isBollingerEnabled);
      toggles.setShowChartLevels(snapshot.showChartLevels);
      setPriceAlerts(snapshot.priceAlerts);
      setAutosaveEncoding(snapshot.autosaveEncoding);
      setAutosaveEnabled(snapshot.autosaveEnabled);
      setAutosaveFileName(snapshot.autosaveFileName);
      setAutosaveIntervalMinutes(snapshot.autosaveIntervalMinutes);
      setCancellationCandidatesCount(snapshot.cancellationCandidatesCount);
      setCandleInterval(snapshot.candleInterval);
      setDeltaSnapshotInterval(snapshot.deltaSnapshotInterval);
      setEffectsVolume(snapshot.effectsVolume);
      setFrontierPickerSize(snapshot.frontierPickerSize);
      setHeatmapNormalization(snapshot.heatmapNormalization);
      setHistogramFanout(snapshot.histogramFanout);
      setHistogramNormalization(snapshot.histogramNormalization);
      setHistogramPriceReference(snapshot.histogramPriceReference);
      setHistogramWindowFraction(snapshot.histogramWindowFraction);
      setIsHeatmapEnabled(snapshot.isHeatmapEnabled);
      setIsHistogramCumulative(snapshot.isHistogramCumulative);
      setIsHistogramEnabled(snapshot.isHistogramEnabled);
      setIsSimulationPaused(snapshot.isSimulationPaused);
      setLastSaveAt(snapshot.lastSaveAt ?? null);
      setMasterVolume(snapshot.masterVolume);
      setMusicVolume(snapshot.musicVolume);
      setOrderBookFanout(snapshot.orderBookFanout);
      setOrderBookLevels(snapshot.orderBookLevels);
      setPriceScale(snapshot.priceScale);
      setQuotePriceKind(snapshot.quotePriceKind);
      setSeed(snapshot.seed);
      setShowFrameRate(snapshot.showFrameRate);
      setSimulationSpeed(snapshot.simulationSpeed);
    });
  };

  return {
    ...toggles,
    priceAlerts,
    addPriceAlert,
    removePriceAlert,
    clearTriggeredAlerts,
    checkPriceAlerts,
    deltaSnapshotInterval,
    orderBookFanout,
    orderBookLevels,
    histogramPriceReference,
    histogramFanout,
    frontierPickerSize,
    autosaveEncoding,
    autosaveEnabled,
    autosaveFileName,
    autosaveIntervalMinutes,
    autosaveStatus,
    setBrowserSaveStatus,
    candleInterval,
    effectsVolume,
    histogramNormalization,
    histogramWindowFraction,
    heatmapNormalization,
    isHeatmapEnabled,
    isHistogramCumulative,
    isHistogramEnabled,
    isSimulationPaused,
    lastSaveAt,
    masterVolume,
    musicVolume,
    priceScale,
    quotePriceKind,
    showFrameRate,
    simulationSpeed,
    seed,
    cancellationCandidatesCount,
    restore,
    snapshot,

    setDeltaSnapshotInterval,
    setOrderBookFanout,
    setOrderBookLevels,
    setHistogramPriceReference,
    setHistogramFanout,
    setAutosaveEncoding,
    setAutosaveEnabled,
    setAutosaveFileName,
    setAutosaveIntervalMinutes,
    setCandleInterval,
    setEffectsVolume,
    setHistogramNormalization,
    setHistogramWindowFraction,
    setHeatmapNormalization,
    setIsHeatmapEnabled,
    setIsHistogramCumulative,
    setIsHistogramEnabled,
    setIsSimulationPaused,
    setLastSaveAt,
    setMasterVolume,
    setMusicVolume,
    setPriceScale,
    setQuotePriceKind,
    setShowFrameRate,
    setSimulationSpeed,
    setSeed,
    setFrontierPickerSize,
    setCancellationCandidatesCount,
  };
};
