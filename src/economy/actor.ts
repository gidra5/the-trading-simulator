import { batch, createSignal, type Accessor } from "solid-js";
import { type MarketState } from "../market";
import { type SimulationTimeState } from "../simulation/time";
import { createProgression, type ProgressionSnapshot } from "../progression/interface";
import type { ProgressionGraph } from "../progression/data";
import { createAccount, type AccountSnapshot } from "./account";
import { createCrafting, type CraftingSnapshot } from "./crafting";
import { createNeeds, type Needs, type NeedsSnapshot, type NeedThresholds } from "./needs";
import { createInventory, Resource, type InventorySnapshot } from "./inventory";
import { createSleep, type SleepSnapshot } from "./sleep";

let nextActorId = 0;

type ActorMeta = {
  id: number;
  name: Accessor<string>;
  setName: (name: string) => void;
  birthDate: number;
};

export type ActorSnapshot = {
  account: AccountSnapshot;
  crafting: CraftingSnapshot;
  inventory: InventorySnapshot;
  meta: {
    birthDate: number;
    name: string;
  };
  needs: NeedsSnapshot;
  progression: ProgressionSnapshot;
  sleep: SleepSnapshot;
};

type ActorOptions = {
  name: string;
  market: MarketState;
  time: SimulationTimeState;
  progressionGraph: ProgressionGraph;
  sampleCraftingQuality: (mean: number, standardDeviation: number) => number;
  sampleSleepDuration: (durationMs: number) => number;
  feeRate: Accessor<number>;
  debtCapitalizationRate: Accessor<number>;
  maintenanceMargin: Accessor<number>;
  needs: {
    decayRates: Accessor<Needs>;
    base: Accessor<Needs>;
    thresholds: Accessor<NeedThresholds>;
  };
};

// TODO: depend on recent returns for buy/sell with two "populations" of trend following and contrarians
// TODO: make depend on spread, book depth, volatlity, uncertainty.
// TODO: simulate order spitting for large ones
// TODO: stop loss, take profit liquidation simulations
// TODO: increase size if many wins for one actor, decrease for losses (or vice versa, depending on the gamblingness?)
// TODO: delays in price reaction
export const createActor = (options: ActorOptions) => {
  const id = nextActorId++;
  const inventory = createInventory();
  const crafting = createCrafting({ sampleQuality: options.sampleCraftingQuality });
  const progression = createProgression(options.progressionGraph);
  const account = createAccount({ ...options, progression, inventory });
  const { sleep, recovery } = createSleep(options.time.time, options.sampleSleepDuration);
  const needs = createNeeds({ ...options.needs, dt: options.time.dt, recovery });
  const recover = () =>
    batch(() => {
      if (!needs.dead()) return;
      sleep.interrupt();
      inventory.removeResource(Resource.Money, Math.round(inventory.resources().Money * 10) / 100);
      needs.restore({ needs: { Food: 90, Stress: 90, Sleep: 90, Health: 100 } });
    });
  const [name, setName] = createSignal(options.name);
  const meta: ActorMeta = { id, name, setName, birthDate: options.time.time() };

  const snapshot = (): ActorSnapshot => ({
    account: account.snapshot(),
    crafting: crafting.snapshot(),
    inventory: inventory.snapshot(),
    meta: {
      birthDate: meta.birthDate,
      name: name(),
    },
    needs: needs.snapshot(),
    progression: progression.snapshot(),
    sleep: sleep.snapshot(),
  });

  const restore = (snapshot: ActorSnapshot): void => {
    batch(() => {
      inventory.restore(snapshot.inventory);
      crafting.restore(snapshot.crafting);
      progression.restore(snapshot.progression);
      account.restore(snapshot.account);
      meta.birthDate = snapshot.meta.birthDate;
      needs.restore(snapshot.needs);
      sleep.restore(snapshot.sleep);
      setName(snapshot.meta.name);
    });
  };

  return { progression, inventory, account, crafting, needs, meta, recover, restore, sleep, snapshot };
};
