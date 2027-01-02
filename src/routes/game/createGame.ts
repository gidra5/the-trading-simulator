import { gateActions } from "../../progression/actions";
import { assert, clamp } from "../../utils";
import {
  handSkills,
  lunchOrderSize,
  progressionGraph,
  ProgressionMetric,
  ProgressionNode,
  seedKitPrice,
} from "../../progression/data";
import { createRoutines } from "../../economy/routine";
import { equipped } from "../../economy/household";
import { createJobs, exchangeFeeRate } from "../../economy/jobs";
import { Resource } from "../../economy/inventory";
import { Need } from "../../economy/needs";
import { handRecipes, goods, isRawGood, type Good } from "../../economy/district";
import { batch, createMemo } from "solid-js";
import { createMarketState, type MarketSnapshot } from "../../market";
import { createTradingSimulationState, type TradingSimulationSnapshot } from "../../simulation";
import { freightActivity } from "../../simulation/types";
import { createSimulationTimeState, type SimulationTimeSnapshot } from "../../simulation/time";
import { createSettings, type SettingsSnapshot } from "../../settings/settings";
import { createDistrict, type DistrictSnapshot } from "../../economy/district";
import { createActor, type ActorSnapshot } from "../../economy/actor";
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

export type Game = ReturnType<typeof createGame>;
export function createGame() {
  const settings = createSettings((): boolean => actor.progression.isComplete(ProgressionNode.PriceAlerts));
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
    feeRate: (): number => exchangeFeeRate(district.state().work),
    debtCapitalizationRate: () => 0.00001,
    maintenanceMargin: () => 0.05,

    needs: {
      base: () => ({ Food: 100, Sleep: 100, Health: 100, Stress: 100 }),
      decayRates: () => {
        const rate = district.settling() ? 0 : 1e-4;
        return { Food: rate, Sleep: rate, Health: rate, Stress: rate };
      },
      thresholds: () => ({
        Food: [0.35, 0.7, 0.9, 1.5],
        Sleep: [0.35, 0.7, 0.9, 1.5],
        Health: [0.35, 0.7, 0.9, 1.5],
        Stress: [0.35, 0.7, 0.9, 1.5],
      }),
    },
  });

  const train = actor.progression.grant;
  const district = createDistrict(actor.inventory, settings.seed, market.midPrice, actor.progression.isComplete, {
    train,
    brokerage: actor.account.netWorth,
  });
  const macroDrivers = createMemo(() => {
    const { sentiment, league, neighbors, civicEvent } = district.state();
    const { circulation } = actor.inventory;
    const pressures = [
      { id: "freight", value: sentiment },
      { id: "medals", value: Math.min(0.06, league.round * 0.01) },
      { id: "strike", value: circulation.strike() !== null ? -0.1 : 0 },
      { id: "inflation", value: -Math.min(0.08, circulation.printed() / 20_000) },
      { id: "creditShock", value: neighbors.invoice?.phase === "default" ? -0.08 : 0 },
      { id: "creditCrunch", value: civicEvent.active === "creditCrunch" ? -0.06 : 0 },
      { id: "expoBid", value: civicEvent.active === "expoBid" ? 0.06 : 0 },
    ] as const;
    const bias = clamp(
      pressures.reduce((total, driver) => total + driver.value, 0),
      -0.25,
      0.25,
    );
    const drivers = pressures.filter(({ value }) => Math.round(value * 100) !== 0);
    return { bias, drivers };
  });
  const simulation = createTradingSimulationState({
    market,
    time,
    initialCapital: actor.account.exchangeBalances,
    eventStream: {
      ...orchestrator.eventStream,
      baselineActivity: createMemo(() =>
        freightActivity(orchestrator.eventStream.baselineActivity(), macroDrivers().bias),
      ),
    },
    orderPlacement: orchestrator.orderPlacement,
    cancellation: { ...orchestrator.cancellation, candidatesCount: settings.cancellationCandidatesCount },
  });
  const snapshotExchange = (includeHistory: boolean) => ({
    market: includeHistory ? market.snapshot() : market.compactSnapshot(),
    simulation: simulation.snapshot(),
    orchestrator: orchestratorController.snapshot(),
  });
  const snapshot = (): GameSnapshot => ({
    district: district.state(),
    actor: actor.snapshot(),
    ...snapshotExchange(actor.progression.isComplete(ProgressionNode.Trading)),
    rng: currentRng().snapshot(),
    settings: settings.snapshot(),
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

  const skill = actor.progression.isComplete;
  const wellness = () => skill(ProgressionNode.PersonalDevelopment);
  const pay = createMemo(() => {
    const weakest = Math.min(...Object.values(actor.needs.needs()));
    return weakest < 35 ? 50 : weakest < 70 ? 80 : weakest < 90 ? 100 : 110;
  });
  const clickValue = createMemo(
    () =>
      (((skill(ProgressionNode.Handwork) ? 1 : 0.5) * (skill(ProgressionNode.HandworkProficiency) ? 2 : 1) +
        Number(skill(ProgressionNode.Hardworking))) *
        pay() *
        (wellness() ? 1.2 : 1)) /
      100,
  );
  const office = createJobs(actor, district, clickValue);
  const craftEffects = (g: Good) => district.expertise().effects({ tree: "skill", id: handSkills[g] });
  const craftCost = (g: Good) => {
    const base = (wellness() ? 2 : 3) - Number(skill(ProgressionNode.Stewardship));
    return base * (1 - craftEffects(g).stamina);
  };
  const handProducts: Partial<Record<Good, ProgressionMetric>> = {
    Commodities: ProgressionMetric.Timber,
    Stone: ProgressionMetric.Stone,
    Iron: ProgressionMetric.Iron,
    Copper: ProgressionMetric.Copper,
    Tools: ProgressionMetric.Tools,
    Medicine: ProgressionMetric.Medicine,
  };
  const makeResource = (resource: Good) =>
    batch(() => {
      const { circulation, resources, removeResource, addResource } = actor.inventory;
      const inputs = handRecipes[resource];
      const raw = isRawGood(resource);
      const room = district.capacity() - resources()[resource];
      if (
        room <= 0 ||
        !district.has(inputs) ||
        (raw && !circulation.state().plots[resource]) ||
        actor.needs.needs().Stress < craftCost(resource)
      )
        return;
      if (district.applies("apprentices")) district.study(2);
      const quality =
        (pay() / 100) *
        (1 + craftEffects(resource).quality) *
        (district.state().work.deals.Engineering === "partner" ? 1.5 : 1) *
        actor.crafting.craftResource(resource) *
        (skill(ProgressionNode.HandworkProficiency) ? 1.5 : 1);
      const { household } = district.state().work;
      const bonus = household.improvement === "workbench" && equipped(household) ? 1 : 0;
      const units = Math.min(room, Math.max(0, quality) + bonus, raw ? circulation.state().plots[resource] : Infinity);
      if (raw) circulation.harvest(resource, units, "wallet");
      else {
        for (const g of goods)
          if (inputs[g]) {
            removeResource(g, inputs[g]!);
            circulation.note("wallet", "workbench", g, inputs[g]!);
          }
        circulation.note("workbench", "wallet", resource, units);
      }
      actor.needs.consumeNeed(Need.Stress, craftCost(resource));
      addResource(resource, units);
      if (!raw) district.practice(3);
      actor.progression.addMetric(ProgressionMetric.Crafts, 1);
      const product = handProducts[resource];
      if (product) actor.progression.addMetric(product, 1);
    });
  // Planning a second livelihood never authorizes spending supplies.
  const canApprentice = () => {
    const { Money, Food } = actor.inventory.resources();
    const { SeedKits, LunchOrders } = actor.progression.metrics();
    if (actor.progression.origin() === ProgressionNode.Handwork)
      return !skill(ProgressionNode.Crafting) && !SeedKits && Money >= seedKitPrice;
    return (
      skill(ProgressionNode.Crafting) && !skill(ProgressionNode.Handwork) && !LunchOrders && Food >= lunchOrderSize
    );
  };
  const apprentice = () =>
    batch(() => {
      if (!canApprentice()) return;
      const { inventory, progression } = actor;
      if (skill(ProgressionNode.Handwork)) {
        if (inventory.transferCash("wholesale", -seedKitPrice)) progression.addMetric(ProgressionMetric.SeedKits, 1);
      } else {
        inventory.removeResource(Resource.Food, lunchOrderSize);
        inventory.circulation.note("wallet", "table", Resource.Food, lunchOrderSize);
        progression.addMetric(ProgressionMetric.LunchOrders, 1);
      }
    });
  const eatFood = (): void => {
    const amount = 1;
    assert(actor.inventory.resources().Food >= amount);

    batch(() => {
      actor.inventory.removeResource(Resource.Food, 1);
      actor.progression.addMetric(ProgressionMetric.Meals, 1);
      actor.needs.fulfillNeed(Need.Food, wellness() ? 40 : 25);
      actor.needs.fulfillNeed(Need.Health, wellness() ? 3 : 1);
      actor.needs.fulfillNeed(Need.Stress, wellness() ? 6 : 2);
    });
  };
  const useMedicine = (): void => {
    const amount = 1;
    assert(actor.inventory.resources().Medicine >= amount);

    batch(() => {
      actor.inventory.removeResource(Resource.Medicine, amount);
      actor.needs.fulfillNeed(Need.Health, 35);
      actor.needs.fulfillNeed(Need.Stress, 4);
    });
  };

  const tick = (dt: number, remember: () => void) => {
    const previous = district.state().cycle;
    const awake = !actor.sleep.sleeping();
    simulation.tick(dt);
    district.advance(time.time());
    const cycles = district.state().cycle - previous;
    if (awake && cycles > 0) office.tick();
    if (awake && cycles > 0 && skill(ProgressionNode.Habits)) office.shift("papers");
    if (cycles > 0) office.story.tick();
    if (awake && cycles > 0 && district.state().cycle % 10 === 0) remember();
  };

  const breakMs = 12000;
  // Integrate the same recovery curve over actual rest time for both
  // solo fast-forward and server clock steps, even if a break is cut short.
  const rest = (elapsed: number, dt: number, comfort: boolean) => {
    const ratio = (Math.min(breakMs, elapsed + dt) ** 2 - elapsed ** 2) / breakMs ** 2;
    actor.needs.fulfillNeed(Need.Stress, ratio * ((comfort ? 55 : 30) + (wellness() ? 15 : 0)));
    if (comfort) actor.needs.fulfillNeed(Need.Health, ratio * 5);
  };
  const economy = {
    regime: orchestratorController.regime,
    macroDrivers,
    train,
    breakMs,
    rest,
    routines: createRoutines(actor, district),
    office,
    wellness,
    clickValue,
    pay,
    eatFood,
    canApprentice,
    apprentice,
    useMedicine,
    makeResource,
    craftCost,
    tick,
  };
  const game = {
    actor,
    economy,
    district,
    market,
    resetProgress,
    restore,
    saveSnapshot,
    settings,
    simulation,
    snapshotExchange,
    snapshot,
    time,
  };
  gateActions(game);
  return game;
}
