import { batch, createMemo, createRoot } from "solid-js";
import { createMarketState, type MarketSnapshot } from "../../market";
import { createTradingSimulationState, type TradingSimulationSnapshot } from "../../simulation";
import { freightActivity } from "../../simulation/types";
import { createSimulationTimeState, type SimulationTimeSnapshot } from "../../simulation/time";
import { createSettings, type SettingsSnapshot } from "../../settings/settings";
import { createDistrict, type DistrictSnapshot } from "../../economy/district";
import { createActor, type ActorSnapshot } from "../../economy/actor";
import { progressionGraph } from "../../progression/data";
import { createOrchestrator, type SimulationOrchestratorSnapshot } from "../../simulation/orchestrator";
import { createRng, type RngSnapshot } from "../../rng";
import { createDistributions } from "../../distributions";
import type { Store } from "../../storage/interface";

export type GameSnapshot = {
  actor: ActorSnapshot;
  district: DistrictSnapshot;
  market: MarketSnapshot;
  orchestrator: SimulationOrchestratorSnapshot;
  rng: RngSnapshot;
  settings: SettingsSnapshot;
  simulation: TradingSimulationSnapshot;
  time: SimulationTimeSnapshot;
};

export const { actor, district, market, resetProgress, restore, saveSnapshot, settings, simulation, snapshot, time } =
  createRoot(() => {
    const settings = createSettings();
    const currentRng = createMemo(() => createRng(settings.seed()));
    const rng = (): number => currentRng().sample();
    const distributions = createDistributions(rng);
    const time = createSimulationTimeState();
    const market = createMarketState({
      time: time.time,
      deltaSnapshotInterval: settings.deltaSnapshotInterval,
      orderBookFanout: settings.orderBookFanout,
      orderBookLevels: settings.orderBookLevels,
      histogramPriceReference: settings.histogramPriceReference,
      histogramFanout: settings.histogramFanout,
    });
    const { controller: orchestratorController, orchestrator } = createOrchestrator({ distributions });
    const actor = createActor({
      name: "Player",
      market,
      time,
      progressionGraph,
      sampleCraftingQuality: distributions.sampleLogNormal,
      sampleSleepDuration: (durationMs) => Math.max(1, distributions.sampleNormal(durationMs, durationMs / 12)),
      feeRate: (): number =>
        (district.state().work.deals.Trading === "partner" ? 0.00005 : 0.0001) *
        (district.academy().mastery.Trading === "mentor" ? 0.5 : 1),
      debtCapitalizationRate: () => 0.00001,
      maintenanceMargin: () => 0.05,

      needs: {
        base: () => ({ Food: 100, Sleep: 100, Health: 100, Stress: 100 }),
        decayRates: () => {
          const rate = district.settling() ? 0 : 1e-4;
          const recovery = district.academy().mastery.PersonalDevelopment === "mentor" ? 0.5 : 1;
          return { Food: rate * recovery, Sleep: rate, Health: rate * recovery, Stress: rate };
        },
        thresholds: () => ({
          Food: [0.35, 0.7, 0.9, 1.5],
          Sleep: [0.35, 0.7, 0.9, 1.5],
          Health: [0.35, 0.7, 0.9, 1.5],
          Stress: [0.35, 0.7, 0.9, 1.5],
        }),
      },
    });

    const district = createDistrict(actor.inventory, settings.seed, market.midPrice, actor.progression.isComplete);
    const simulation = createTradingSimulationState({
      market,
      time,
      initialCapital: { Money: 100_000, Stock: 100_000 },
      eventStream: {
        ...orchestrator.eventStream,
        baselineActivity: createMemo(() =>
          freightActivity(orchestrator.eventStream.baselineActivity(), district.state().sentiment),
        ),
      },
      orderPlacement: orchestrator.orderPlacement,
      cancellation: { ...orchestrator.cancellation, candidatesCount: settings.cancellationCandidatesCount },
    });
    const snapshot = (): GameSnapshot => ({
      district: district.state(),
      actor: actor.snapshot(),
      market: market.snapshot(),
      orchestrator: orchestratorController.snapshot(),
      rng: currentRng().snapshot(),
      settings: settings.snapshot(),
      simulation: simulation.snapshot(),
      time: time.snapshot(),
    });

    const restore = (snapshot: GameSnapshot): void =>
      batch(() => {
        settings.restore(snapshot.settings);
        currentRng().restore(snapshot.rng);
        orchestratorController.restore(snapshot.orchestrator);
        time.restore(snapshot.time);
        market.restore(snapshot.market);
        simulation.restore(snapshot.simulation);
        actor.restore(snapshot.actor);
        district.restore(snapshot.district);
      });

    const initialProgressSnapshot = structuredClone(snapshot());

    const resetProgress = (): void => {
      const currentSettings = settings.snapshot();

      restore({
        ...structuredClone(initialProgressSnapshot),
        rng: createRng(currentSettings.seed).snapshot(),
        settings: currentSettings,
      });
    };

    const saveSnapshot = async (store: Store<GameSnapshot>): Promise<void> => {
      const previousLastSaveAt = settings.lastSaveAt();
      settings.setLastSaveAt(new Date().toISOString());

      try {
        await store.save(snapshot());
      } catch (error) {
        settings.setLastSaveAt(previousLastSaveAt);
        throw error;
      }
    };

    return {
      actor,
      district,
      market,
      resetProgress,
      restore,
      saveSnapshot,
      settings,
      simulation,
      snapshot,
      time,
    };
  });
