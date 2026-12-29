import { createRoot } from "solid-js";
import { simulationTickTime } from "../src/simulation/types";
import { existsSync, readFileSync } from "node:fs";
import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import { gameSaves, useGameSaves } from "../src/routes/game/saves";
import { actor, district, market, resetProgress, settings, simulation, time } from "../src/routes/game/state";
import { Resource } from "../src/economy/inventory";
import { accounts } from "../src/economy/circulation";
import { plans } from "../src/economy/district";
import { ProgressionMetric, ProgressionNode } from "../src/progression/data";
import { openBrowserSlots } from "../src/storage/browserSlots";
import type { SaveFile } from "../src/routes/game/saveFormat";
import { createConfirmHost } from "../src/ui-kit/confirmAction";

vi.mock("../src/storage/browserSlots", () => ({ openBrowserSlots: vi.fn() }));

let dispose = () => {};
const files = new Map<string, SaveFile>();
const buildStarter = (kind: "farm" | "mill") => {
  actor.progression.grant(ProgressionNode.Roads);
  actor.inventory.transferCash("employers", plans[kind].cost);
  district.build(274, kind);
};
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

const riverside = "release/Riverside.json";
test.runIf(existsSync(riverside))("the bundled Riverside save opens with funded market makers", async () => {
  const file: SaveFile = JSON.parse(readFileSync(riverside, "utf8"));
  files.set("resume", file);
  const saves = await startGame();
  expect(saves.warning()).toBe("");
  expect(actor.inventory.resources()).toEqual(file.actor.inventory.resources);
  expect(simulation.snapshot().capital.reserved).toEqual(file.simulation.capital.reserved);
  expect(actor.account.exchangeBalances()).toEqual({ Stock: 100_000, Money: 100_000 });
  const books = accounts(actor.inventory.circulation.state(), district.state(), actor.inventory.resources().Money, 0);
  expect(books.held).toBeCloseTo(books.issued, 6);
});

test("pagehide saves the latest city without touching the player's checkpoint", async () => {
  const saves = await startGame();
  buildStarter("farm");
  await saves.save();
  district.move(274, 275);
  window.dispatchEvent(new Event("pagehide"));
  expect(files.get("resume")!.district.plots[275]?.kind).toBe("farm");
  expect(files.get("checkpoint")!.district.plots[274]?.kind).toBe("farm");
  dispose();
  resetProgress();
  await startGame();
  expect(district.state().plots[275]?.kind).toBe("farm");
  await gameSaves.load();
  expect(district.state().plots[274]?.kind).toBe("farm");
  await saves.reset(() => district.inherit(3));
  expect(files.get("resume")!.district.legacy).toBe(3);
  expect(files.get("checkpoint")!.district.plots[274]?.kind).toBe("farm");
});

test("a damaged resume is preserved until explicit replacement", async () => {
  const broken = { format: "broken" } as unknown as SaveFile;
  files.set("resume", broken);
  const control = await startGame();
  expect(control.warning()).toContain("could not be read");
  expect(gameSaves.autosaveStatus()).toBe("error");
  expect(await window.capitalCitySaveOnExit!()).toBe(false);
  actor.inventory.addResource(Resource.Money, 20);
  window.dispatchEvent(new Event("pagehide"));
  expect(files.get("resume")).toEqual(broken);
  gameSaves.recover();
  await vi.waitFor(() => expect(control.warning()).toBe(""));
  expect(gameSaves.autosaveStatus()).toBe("active");
  expect(files.get("resume")!.actor.inventory.resources.Money).toBe(20);
});

test("turning off autosave keeps the last explicit save intact", async () => {
  expect(gameSaves.autosaveStatus()).toBe("checking");
  const saves = await startGame();
  expect(gameSaves.autosaveStatus()).toBe("active");
  gameSaves.toggle(false);
  expect(gameSaves.autosaveStatus()).toBe("disabled");
  await saves.save();
  actor.inventory.addResource(Resource.Money, 50);
  expect(await window.capitalCitySaveOnExit!()).toBe(true);
  window.dispatchEvent(new Event("pagehide"));
  expect(files.get("resume")!.actor.inventory.resources.Money).toBe(0);
  expect(files.get("resume")!.settings.autosaveEnabled).toBe(false);
  settings.setAutosaveEnabled(true);
  expect(gameSaves.autosaveStatus()).toBe("active");
});

test("the desktop can await an exit save immediately after construction", async () => {
  await startGame();
  buildStarter("farm");
  expect(await window.capitalCitySaveOnExit!()).toBe(true);
  expect(files.get("resume")!.district.plots[274]?.kind).toBe("farm");
  expect(files.has("checkpoint")).toBe(false);
  dispose();
  expect(window.capitalCitySaveOnExit).toBeUndefined();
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
  buildStarter("farm");
  await gameSaves.load();
  expect(gameSaves.message()).toContain("damaged");
  expect(district.state().plots[274]?.kind).toBe("farm");
});

test(
  "resuming a live market reconciles ownership and rolls back an inconsistent checkpoint",
  { timeout: 30_000 },
  async () => {
    const saves = await startGame();
    settings.setSeed(42);
    buildStarter("farm");
    // Cross the 8,192-change checkpoint boundary at normal exchange cadence.
    for (let i = 0; i < 3000 && market.revision() < 8200; i++) simulation.tick(simulationTickTime);
    district.advance(time.time());
    actor.inventory.addResource(Resource.Money, 300);
    actor.progression.addMetric(ProgressionMetric.Handwork, 10);
    actor.progression.grant(ProgressionNode.Trading);
    actor.account.addMoney(100);
    for (let i = 0; i < 4; i++) actor.account.placeMarketOrder("buy", 1);
    actor.progression.grant(ProgressionNode.TradingAdvanced);
    const limit = actor.account.placeLimitOrder("buy", 0.0001, 10, "gtc")!;
    await saves.save();
    district.move(274, 275);
    await gameSaves.load();
    expect(district.state().plots[274]?.kind).toBe("farm");
    expect(actor.account.activeOrders()[0].id).toBe(limit.order.id);
    const checkpoint = files.get("checkpoint")!;
    expect(checkpoint.market.orderBook.checkpoint.revision).toBeGreaterThan(0);
    checkpoint.simulation.ownedOrders.orders.buy[0].size += 5;
    simulation.tick(1_000);
    district.advance(time.time());
    district.move(274, 275);
    const before = market.snapshot();
    await gameSaves.load();
    expect(gameSaves.message()).toContain("damaged");
    expect(district.state().plots[275]?.kind).toBe("farm");
    expect(market.snapshot()).toEqual(before);
    actor.account.cancelActiveOrder(actor.account.activeOrders()[0]);
    expect(market.hasOrder(limit.order.id)).toBe(false);
    simulation.tick(1_000);
    expect(market.revision()).toBeGreaterThan(before.orderBook.history.at(-1)!.revision);
  },
);

test("returning owners can opt into a bounded absence, paused and manual saves stay put", async () => {
  const saves = await startGame();
  district.found("classic", "Jo");
  buildStarter("mill");
  settings.setIsSimulationPaused(false);
  await saves.save();
  dispose();
  const saved = files.get("resume")!;
  saved.settings.lastSaveAt = new Date(Date.now() - 3_600_000).toISOString();
  const orientation = await startGame();
  expect(orientation.away()).toBe(0);
  dispose();
  saved.district.orientation = 20;
  const resumed = await startGame();
  expect(resumed.away()).toBe(300_000);
  expect(time.time()).toBe(0);
  resumed.dismissAway();
  expect(resumed.away()).toBe(0);
  dispose();
  saved.settings.isSimulationPaused = true;
  const paused = await startGame();
  expect(paused.away()).toBe(0);
});

test("rewind charges the historical balance and cuts off the later timeline, keeping the manual save", async () => {
  const saves = await startGame();
  buildStarter("farm");
  await saves.save();
  for (let i = 0; i < 4; i++) {
    actor.inventory.addResource(Resource.Money, 100);
    saves.remember();
  }
  expect(gameSaves.history().length).toBe(3);
  await gameSaves.rewind(gameSaves.history()[1]);
  expect(actor.inventory.resources().Money).toBe(285);
  expect(files.get("resume")!.actor.inventory.resources.Money).toBe(285);
  expect(files.get("checkpoint")!.actor.inventory.resources.Money).toBe(0);
  expect(gameSaves.history()).toHaveLength(1);
  expect(settings.isSimulationPaused()).toBe(true);
  await gameSaves.load();
  expect(gameSaves.history()).toHaveLength(0);
});

test.each([1, 2, 3])("rewind keeps only older frames after %i history updates during confirmation", async (count) => {
  const saves = await startGame();
  const confirm = createRoot((end) => {
    onTestFinished(end);
    return createConfirmHost();
  });
  buildStarter("farm");
  saves.remember();
  actor.inventory.addResource(Resource.Money, 123.45);
  time.advance(1000);
  saves.remember();
  const [target, older] = gameSaves.history();
  const pending = gameSaves.rewind(target);
  expect(confirm.pending()).not.toBeNull();
  for (let i = 0; i < count; i++) {
    actor.inventory.addResource(Resource.Money, 10);
    time.advance(1000);
    saves.remember();
  }
  confirm.finish(true);
  await pending;
  expect(time.time()).toBe(target.time.time);
  expect(gameSaves.history().map((frame) => frame.time.time)).toEqual(count === 1 ? [older.time.time] : []);
  expect(actor.inventory.resources().Money).toBe(117.28);
  expect(files.get("resume")!.actor.inventory.resources.Money).toBe(117.28);
});
