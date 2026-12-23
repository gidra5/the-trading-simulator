import { online } from "../../partners/online";
import { openBooks } from "../../economy/opening";
import { newHousehold } from "../../economy/household";
import { newStory } from "../../economy/story";
import { newAuction } from "../../economy/auction";
import { offsetOf } from "../../economy/metropolis";
import { batch, createEffect, createSignal, on, onCleanup, onMount } from "solid-js";
import { t } from "../../i18n/game";
import { openBrowserSlots } from "../../storage/browserSlots";
import type { Store } from "../../storage/interface";
import { createManualStore } from "../../storage/manual";
import { binarySerializer, jsonSerializer } from "../../storage/serializers";
import { createWebFileSystemStore, webFileSystemDirectory } from "../../storage/webFileSystem";
import { assert } from "../../utils";
import {
  actor,
  district,
  market,
  resetProgress,
  restore,
  saveSnapshot,
  settings,
  snapshot,
  type GameSnapshot,
} from "./state";
import { Resource } from "../../economy/inventory";
import { newFabrication } from "../../economy/fabrication";
import { validSave, versionedStore, type SaveFile } from "./saveFormat";

declare global {
  interface Window {
    capitalCitySaveOnExit?: () => Promise<boolean>;
  }
}

const [ready, setReady] = createSignal(false);
const [warning, setWarning] = createSignal("");
const [damaged, setDamaged] = createSignal(false);
const [busy, setBusy] = createSignal(false);
const [message, setMessage] = createSignal("");
const [checkpoint, setCheckpoint] = createSignal<Store<SaveFile> | null>(null);
const [away, setAway] = createSignal(0);
const [history, setHistory] = createSignal<GameSnapshot[]>([]);
const clearTimeline = () => {
  setHistory([]);
  setAway(0);
};
const remember = () => {
  if (
    (!district.state().contracts.length && !actor.progression.metrics().Handwork) ||
    actor.sleep.sleeping() ||
    actor.needs.dead()
  )
    return;
  const frame = structuredClone(snapshot());
  setHistory((frames) => [frame, ...frames.slice(0, 2)]);
};
const shape = snapshot();
let resume: Store<SaveFile> | null = null;

// A truncated history can still replay successfully. Reconcile it with the
// owners' pending orders before any trades can settle against a stale balance.
const checkPendingOrders = (data: SaveFile) => {
  const book = market.orderBook();
  const { buy, sell } = data.simulation.ownedOrders.orders;
  const orders = [...buy, ...sell, ...data.actor.account.activeOrders];
  const pending = new Map(orders.map((order) => [order.id, order]));
  assert(pending.size === orders.length);
  for (const side of ["buy", "sell"] as const) {
    for (const order of book[side]) {
      const owner = pending.get(order.id);
      assert(owner?.side === side && owner.price === order.price && owner.size === order.size);
      pending.delete(order.id);
    }
  }
  assert(pending.size === 0);
};

const applySave = (data: SaveFile, ask: boolean) => {
  // Keep the live preview's existing downtown builds on their original parcels.
  if (Array.isArray(data.district?.plots)) {
    data.district.plots = Object.fromEntries(Object.entries(data.district.plots).filter(([, p]) => p));
    data.district.metro.center = offsetOf(data.district.metro.current) + 276;
  }
  if (data.district && !("fabrication" in data.district))
    Object.assign(data.district, { fabrication: newFabrication() });
  if (data.district?.fabrication) {
    data.district.fabrication.brand ??= newFabrication().brand;
    data.district.fabrication.installed ??= [];
    data.district.fabrication.missions ??= { completed: 0 };
  }
  if (data.district?.academy) {
    data.district.academy.mastery ??= {};
    data.district.academy.plan ??= [];
  }
  if (data.district?.metro) data.district.metro.bookmarks ??= [];
  if (data.district?.finance) data.district.finance.future ??= null;
  if (data.district?.council) data.district.council.grant ??= null;
  if (data.district?.council) data.district.council.laborMarket ??= null;
  if (data.district?.work) {
    data.district.work.story ??= newStory();
    data.district.work.household ??= newHousehold();
  }
  if (data.district?.auction) data.district.auction.book ??= newAuction().book;
  if (data.district?.finance) data.district.finance.bulletin ??= null;
  if (data.district?.neighbors) data.district.neighbors.invoice ??= null;
  if (data.actor?.inventory && data.district?.network && data.district.council)
    data.actor.inventory.circulation ??= openBooks(
      data.district,
      data.actor.inventory.resources.Money,
      data.actor.account.portfolio.Money,
    );
  if (!validSave(data, shape)) throw new Error(t("saves.invalid"));
  if (ask && !window.confirm(t("saves.loadConfirm"))) return false;
  const previous = snapshot();
  batch(() => {
    try {
      restore(data);
      checkPendingOrders(data);
    } catch {
      restore(previous);
      throw new Error(t("saves.invalid"));
    }
  });
  clearTimeline();
  return true;
};

const saveResume = async () => {
  if (online.seat()) return true;
  if (!ready() || !resume || damaged()) return false;
  try {
    await saveSnapshot(versionedStore(resume));
    setWarning("");
    return true;
  } catch {
    setWarning(t("saves.failed"));
    return false;
  }
};

const autosave = async () => !ready() || !settings.autosaveEnabled() || saveResume();

const reset = async (initialize: () => void = () => {}) => {
  if (online.seat()) return false;
  batch(() => {
    clearTimeline();
    resetProgress();
    initialize();
    settings.setLastSaveAt(null);
    setDamaged(false);
  });
  const saved = await saveResume();
  setMessage(t(saved ? "settings.saveLoad.resetSaved" : "settings.saveLoad.resetDone"));
  return saved;
};

const transfer = async (operation: () => Promise<string>) => {
  if (busy() || online.seat()) return;
  setBusy(true);
  setMessage("");
  try {
    setMessage(await operation());
  } catch (error) {
    setMessage(
      error instanceof SyntaxError ? t("saves.invalid") : error instanceof Error ? error.message : t("saves.failed"),
    );
  } finally {
    setBusy(false);
  }
};

const load = async (store: Store<SaveFile>) => {
  const data = await store.load();
  if (!data || !applySave(data, true)) return t("settings.saveLoad.loadCanceled");
  setDamaged(false);
  await saveResume();
  return t("saves.imported");
};

const save = () =>
  transfer(async () => {
    const store = checkpoint();
    if (!store) return t("saves.unavailable");
    await saveSnapshot(versionedStore(store));
    await saveResume();
    return t("saves.saved");
  });

const fileOptions = () => ({
  name: settings.autosaveFileName,
  serializer: settings.autosaveEncoding() === "binary" ? binarySerializer : jsonSerializer,
});
const manual = () => createManualStore<SaveFile, BlobPart>(fileOptions());

const rewind = (frame: GameSnapshot) =>
  transfer(async () => {
    const index = history().indexOf(frame);
    if (index < 0 || !window.confirm(t("time.rewindConfirm"))) return "";
    const current = settings.snapshot();
    batch(() => {
      restore({ ...frame, settings: { ...current, isSimulationPaused: true } });
      actor.inventory.removeResource(Resource.Money, actor.inventory.resources().Money * 0.05);
      setHistory((frames) => frames.slice(index + 1));
    });
    await saveResume();
    return t("time.rewound");
  });

export const gameSaves = {
  history,
  rewind,
  busy,
  message,
  damaged,
  warning,
  checkpoint,
  save,
  reset,
  load: () =>
    transfer(async () => {
      const store = checkpoint();
      return store ? load(store) : t("saves.unavailable");
    }),
  exportFile: () =>
    transfer(async () => {
      await saveSnapshot(versionedStore(manual()));
      return t("saves.exported");
    }),
  importFile: () => transfer(() => load(manual())),
  folder: (action: "write" | "read") =>
    transfer(async () => {
      const directory = await webFileSystemDirectory();
      if (!directory) return t("settings.saveLoad.loadCanceled");
      const store = createWebFileSystemStore<SaveFile, BlobPart>({ ...fileOptions(), directory: () => directory });
      if (action === "read") return load(store);
      if (!window.confirm(t("saves.folderConfirm", { file: settings.autosaveFileName() }))) return "";
      await saveSnapshot(versionedStore(store));
      return t("saves.savedFolder");
    }),
  toggle: (enabled: boolean) => {
    settings.setAutosaveEnabled(enabled);
    void saveResume();
  },
  recover: () => {
    if (!window.confirm(t("saves.replaceConfirm"))) return;
    setDamaged(false);
    void saveResume();
  },
};

export const useGameSaves = () => {
  // Save the solo frame before entering a world. While online the server
  // owns the clock and a pagehide event must never copy that actor here.
  createEffect(
    on(online.starting, (entering) => {
      if (entering && district.state().campaign.started) void autosave();
    }),
  );
  onMount(() => {
    setWarning("");
    setDamaged(false);
    setMessage("");
    let closed = false;
    let close = () => {};
    void (async () => {
      const storage = await openBrowserSlots<SaveFile>();
      if (closed) return storage?.close();
      try {
        if (!storage) {
          setWarning(t("saves.unavailable"));
          return;
        }
        close = storage.close;
        resume = storage.slot("resume");
        setCheckpoint(storage.slot("checkpoint"));
        const data = await resume.load();
        if (data && !closed) {
          applySave(data, false);
          const elapsed = Date.now() - Date.parse(data.settings.lastSaveAt ?? "");
          if (
            elapsed >= 60_000 &&
            !district.settling() &&
            data.district.campaign.started &&
            (data.district.contracts.length || data.actor.progression.metrics.Handwork) &&
            !data.settings.isSimulationPaused &&
            !actor.sleep.sleeping() &&
            !actor.needs.dead()
          ) {
            setAway(Math.min(300_000, Math.floor(elapsed / 1000) * 1000));
          }
        }
      } catch {
        setDamaged(true);
        setWarning(t("saves.damaged"));
      } finally {
        if (!closed) setReady(true);
      }
    })();
    const hidden = () => {
      if (document.visibilityState === "hidden") autosave();
    };
    // The desktop process can wait for the storage transaction before exiting.
    window.capitalCitySaveOnExit = autosave;
    window.addEventListener("pagehide", autosave);
    document.addEventListener("visibilitychange", hidden);
    onCleanup(() => {
      closed = true;
      clearTimeline();
      delete window.capitalCitySaveOnExit;
      window.removeEventListener("pagehide", autosave);
      document.removeEventListener("visibilitychange", hidden);
      close();
      resume = null;
      setReady(false);
      setCheckpoint(null);
    });
  });
  createEffect(() => {
    if (!ready()) return;
    const enabled = settings.autosaveEnabled();
    settings.setBrowserSaveStatus(
      warning()
        ? { variant: "error", reason: "store-error", entry: null }
        : enabled
          ? { variant: "active", reason: "automatic-ready", entry: null }
          : { variant: "disabled", reason: "autosave-disabled", entry: null },
    );
    if (!enabled) return;
    const interval = window.setInterval(autosave, settings.autosaveIntervalMinutes() * 60_000);
    onCleanup(() => window.clearInterval(interval));
  });
  return { ready, warning, save, reset, away, dismissAway: () => setAway(0), remember };
};
