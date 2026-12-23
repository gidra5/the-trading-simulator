import { createSignal } from "solid-js";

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

  const addResource = (resource: Resource, value: number, quality = 1) => {
    setResources((current) => {
      const next = current[resource] + value * quality;
      // Preserve sub-cent trading proceeds while making exact cent amounts spendable.
      const cents = Math.round(next * 100) / 100;
      return { ...current, [resource]: resource === Resource.Money && Math.abs(next - cents) < 1e-10 ? cents : next };
    });
  };

  const removeResource = (resource: Resource, value: number) => {
    addResource(resource, -value);
  };

  const snapshot = (): InventorySnapshot => ({
    resources: resources(),
  });

  const restore = (snapshot: InventorySnapshot): void => {
    setResources(snapshot.resources);
  };

  return {
    resources,
    addResource,
    removeResource,
    restore,
    snapshot,
  };
};
