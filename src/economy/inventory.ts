import { createCirculation, type CirculationSnapshot, type Sector } from "./circulation";
import { batch, createSignal } from "solid-js";

export enum Resource {
  Commodities = "Commodities",
  Food = "Food",
  Medicine = "Medicine",
  Tools = "Tools",
  Engines = "Engines",
  Money = "Money",
}
export const resourceValues = Object.values(Resource) as Resource[];

export type Inventory = Record<Resource, number>;
export type InventorySnapshot = {
  resources: Inventory;
  circulation: CirculationSnapshot;
};

const createEmptyInventory = (): Inventory => ({
  [Resource.Commodities]: 0,
  [Resource.Food]: 0,
  [Resource.Medicine]: 0,
  [Resource.Tools]: 0,
  [Resource.Engines]: 0,
  [Resource.Money]: 0,
});

export type InventoryState = ReturnType<typeof createInventory>;
export const createInventory = () => {
  const [resources, setResources] = createSignal<Inventory>(createEmptyInventory());

  const circulation = createCirculation();
  const transferCash = (other: Sector | "broker" | "neighbors", value: number) =>
    batch(() => {
      if (!value) return true;
      const next = resources().Money + value;
      if (next < -1e-9) return false;
      if (other === "neighbors" || other === "broker") {
        circulation.note(value > 0 ? other : "wallet", value > 0 ? "wallet" : other, "Money", Math.abs(value));
      } else if (!circulation.external(other, "wallet", -value)) return false;
      const cents = Math.round(next * 100) / 100;
      setResources((current) => ({ ...current, Money: Math.abs(next - cents) < 1e-10 ? cents : Math.max(0, next) }));
      return true;
    });
  const addResource = (resource: Resource, value: number) => {
    if (resource === Resource.Money) return transferCash("bank", value);
    const next = resources()[resource] + value;
    if (next < -1e-9) return false;
    setResources((current) => ({ ...current, [resource]: Math.max(0, next) }));
    return true;
  };
  const removeResource = (resource: Resource, value: number) => {
    addResource(resource, -value);
  };

  const snapshot = (): InventorySnapshot => ({
    resources: resources(),
    circulation: circulation.state(),
  });

  const restore = (snapshot: InventorySnapshot): void => {
    batch(() => {
      setResources(snapshot.resources);
      circulation.restore(snapshot.circulation);
    });
  };

  return {
    resources,
    circulation,
    transferCash,
    // A named worker's batch is paid from the owner's actual cash. The room
    // credits those same cents to the worker before publishing this cycle.
    payContractor: (amount: number) => setResources((stock) => ({ ...stock, Money: stock.Money - amount })),
    addResource,
    removeResource,
    restore,
    snapshot,
  };
};
