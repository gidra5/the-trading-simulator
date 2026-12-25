import { Resource } from "../src/economy/inventory";
import { plans } from "../src/economy/district";
import { expect, test, vi } from "vitest";
import { openBrowserSlots } from "../src/storage/browserSlots";
import { actor, district, restore, snapshot } from "../src/routes/game/state";
import { saveFormat, validSave, versionedStore, type SaveFile } from "../src/routes/game/saveFormat";
import { createOriginPrivateFileSystemStore } from "../src/storage/originPrivateFileSystem";
import { createWebFileSystemStore } from "../src/storage/webFileSystem";
import { binarySerializer, jsonSerializer } from "../src/storage/serializers";
import { ProgressionNode } from "../src/progression/data";

const initial = snapshot();

test("corrupt nested values are rejected before imported progress can affect play", () => {
  const file = (): SaveFile => ({ ...structuredClone(initial), format: saveFormat });
  expect(validSave(file(), initial)).toBe(true);
  const corrupt = (edit: (save: SaveFile) => void) => {
    const data = file();
    edit(data);
    expect(validSave(data, initial)).toBe(false);
  };
  corrupt((s) => s.district.contracts.push({ town: "station", reward: 20, due: 2, cargo: { Food: -1 } }));
  corrupt((s) => (s.district.routes.Food = { reserve: -1, floor: 2 }));
  corrupt((s) => s.district.network.lines.push({ from: 2, to: 3, good: Resource.Food }));
  corrupt((s) => (s.district.fabrication.lots.bread = { units: -1, grade: 100, made: 1 }));
  corrupt((s) => (s.district.sentiment = 1.1));
  corrupt((s) => (s.district.league.exports = -1));
  corrupt((s) => s.district.ledger.push(null!));
  corrupt((s) => (s.district.company.remaining = { Tools: -3 }));
  corrupt((s) => s.actor.progression.completed.push(ProgressionNode.TradingLeverage));
  corrupt((s) => (s.actor.sleep.wakeAt = 1e15));
  corrupt((s) => (s.settings.autosaveIntervalMinutes = 0.00001));
  corrupt((s) => (s.settings.histogramFanout = 1e9));
  corrupt((s) => s.actor.account.orderHistory.entries.push(null!));
  corrupt((s) => s.simulation.capital.total.Money++);
  corrupt((s) => s.simulation.capital.total.Stock--);
  corrupt((s) => s.simulation.excitedInterest.pop());
  corrupt((s) => (s.orchestrator.marketModelSettings.publicInterest["order-buy"] = -1));
  corrupt((s) => s.orchestrator.marketParameterEffectInstances!.push(null!));
});

test.each([jsonSerializer, binarySerializer])(
  "a portable save restores the district and rejects corrupt data",
  async (serializer) => {
    const store = versionedStore({
      async load() {
        return null;
      },
      async save(data) {
        const file = new File([serializer.serialize(data)], "capital-city");
        const loaded = await serializer.deserialize<SaveFile>(file);
        expect(validSave(loaded, initial)).toBe(true);
        restore(initial);
        expect(district.state().plots[274]).toBeUndefined();
        restore(loaded);
        expect(district.state().plots[274]?.kind).toBe("farm");
        expect(validSave({ ...loaded, format: "broken" } as unknown as SaveFile, initial)).toBe(false);
        expect(validSave({ ...loaded, district: { ...loaded.district, plots: [] } }, initial)).toBe(false);
        expect(validSave({ ...loaded, time: { time: 1e15 } }, initial)).toBe(false);
        expect(validSave({ ...loaded, settings: { ...loaded.settings, candleInterval: 0 } }, initial)).toBe(false);
      },
    });
    try {
      actor.progression.grant(ProgressionNode.Entrepreneur);
      actor.inventory.transferCash("employers", plans.farm.cost);
      district.build(274, "farm");
      await store.save(snapshot());
    } finally {
      restore(initial);
    }
  },
);

test.each([createWebFileSystemStore, createOriginPrivateFileSystemStore])(
  "failed writes discard the staged file",
  async (createStore) => {
    const log: string[] = [];
    const store = createStore({
      name: () => "city.json",
      serializer: jsonSerializer,
      directory: () => ({
        async getFileHandle() {
          return {
            async getFile() {
              return new File([], "city.json");
            },
            async createWritable() {
              return {
                async write() {
                  throw new Error("Quota exceeded");
                },
                async close() {
                  log.push("close");
                },
                async abort() {
                  log.push("abort");
                },
              };
            },
          };
        },
      }),
    });
    await expect(store.save(initial)).rejects.toThrow("Quota exceeded");
    expect(log).toEqual(["abort"]);
  },
);

test("browser slots use private files when IndexedDB is unavailable", async () => {
  const files = new Map<string, File>();
  const root = {
    async getFileHandle(name: string, options: { create?: boolean } = {}) {
      if (!files.has(name) && !options.create) throw new DOMException("Missing", "NotFoundError");
      return {
        getFile: async () => files.get(name),
        createWritable: async () => ({
          async write(data: BlobPart) {
            files.set(name, new File([data], name));
          },
          async close() {},
        }),
      };
    },
  };
  vi.stubGlobal("indexedDB", undefined);
  vi.stubGlobal("navigator", { storage: { getDirectory: async () => root } });
  try {
    const slots = await openBrowserSlots<number>();
    expect(await slots!.slot("resume").load()).toBeNull();
    await slots!.slot("resume").save(10);
    await slots!.slot("checkpoint").save(20);
    expect(await slots!.slot("resume").load()).toBe(10);
    expect(await slots!.slot("checkpoint").load()).toBe(20);
    slots!.close();
    vi.stubGlobal("navigator", {});
    expect(await openBrowserSlots()).toBeNull();
  } finally {
    vi.unstubAllGlobals();
  }
});
