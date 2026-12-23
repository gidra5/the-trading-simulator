import { createRoot } from "solid-js";
import { afterEach, expect, test, vi } from "vitest";
import { gameSaves, useGameSaves } from "../src/routes/game/saves";
import { actor, district, resetProgress, settings } from "../src/routes/game/state";
import { Resource } from "../src/economy/inventory";
import { openBrowserSlots } from "../src/storage/browserSlots";
import type { SaveFile } from "../src/routes/game/saveFormat";

vi.mock("../src/storage/browserSlots", () => ({ openBrowserSlots: vi.fn() }));

let dispose = () => {};
const files = new Map<string, SaveFile>();
const startGame = async () => {
  vi.stubGlobal("window", Object.assign(new EventTarget(), { setInterval, clearInterval, confirm: () => true }));
  vi.stubGlobal("document", new EventTarget());
  vi.mocked(openBrowserSlots<SaveFile>).mockResolvedValue({
    close: () => {},
    slot: (name) => ({
      async load() {
        return structuredClone(files.get(name) ?? null);
      },
      async save(data) {
        files.set(name, structuredClone(data));
      },
    }),
  });
  const control = createRoot((end) => {
    dispose = end;
    return useGameSaves();
  });
  await vi.waitFor(() => expect(control.ready()).toBe(true));
  return control;
};
afterEach(() => {
  dispose();
  vi.unstubAllGlobals();
  files.clear();
  resetProgress();
});

test("pagehide saves the latest city without touching the player's checkpoint", async () => {
  const saves = await startGame();
  district.build(5, "farm");
  await saves.save();
  district.move(5, 6);
  window.dispatchEvent(new Event("pagehide"));
  expect(files.get("resume")!.district.plots[6]?.kind).toBe("farm");
  expect(files.get("checkpoint")!.district.plots[5]?.kind).toBe("farm");
  dispose();
  resetProgress();
  await startGame();
  expect(district.state().plots[6]?.kind).toBe("farm");
  await gameSaves.load();
  expect(district.state().plots[5]?.kind).toBe("farm");
  await saves.reset(() => district.inherit(3));
  expect(files.get("resume")!.district.legacy).toBe(3);
  expect(files.get("checkpoint")!.district.plots[5]?.kind).toBe("farm");
});

test("a damaged resume is preserved until explicit replacement", async () => {
  const broken = { format: "broken" } as unknown as SaveFile;
  files.set("resume", broken);
  const control = await startGame();
  expect(control.warning()).toContain("could not be read");
  actor.inventory.addResource(Resource.Money, 20);
  window.dispatchEvent(new Event("pagehide"));
  expect(files.get("resume")).toEqual(broken);
  gameSaves.recover();
  await vi.waitFor(() => expect(control.warning()).toBe(""));
  expect(files.get("resume")!.actor.inventory.resources.Money).toBe(20);
});

test("turning off autosave keeps the last explicit save intact", async () => {
  const saves = await startGame();
  gameSaves.toggle(false);
  await saves.save();
  actor.inventory.addResource(Resource.Money, 50);
  window.dispatchEvent(new Event("pagehide"));
  expect(files.get("resume")!.actor.inventory.resources.Money).toBe(0);
  expect(files.get("resume")!.settings.autosaveEnabled).toBe(false);
  settings.setAutosaveEnabled(true);
});

test("a broken checkpoint cannot replace a live district", async () => {
  const saves = await startGame();
  await saves.save();
  files.get("checkpoint")!.market.orderBook.history.push({
    kind: "delta",
    timestamp: 0,
    revision: 1,
    changes: [{ kind: "remove", side: "buy", order: { id: 5, size: 1, price: 1 } }],
  });
  district.build(5, "farm");
  await gameSaves.load();
  expect(gameSaves.message()).toContain("damaged");
  expect(district.state().plots[5]?.kind).toBe("farm");
});
