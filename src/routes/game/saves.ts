import { online } from "../../partners/online";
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
import { confirmAction } from "../../ui-kit/confirmAction";
import { validSave, versionedStore, type SaveFile } from "./saveFormat";

declare global {
  interface Window {
    capitalCitySaveOnExit?: () => Promise<boolean>;
  }
}

const [ready, setReady] = createSignal(false);
type Notice = "" | Extract<Parameters<typeof t>[0], `saves.${string}` | `settings.saveLoad.${string}` | "time.rewound">;
const [warning, setWarning] = createSignal<Notice>("");
const [damaged, setDamaged] = createSignal(false);
const [busy, setBusy] = createSignal(false);
const [message, setMessage] = createSignal<Notice>("");
const notice = (key: Notice) => key && t(key);
const [checkpoint, setCheckpoint] = createSignal<Store<SaveFile> | null>(null);
const [away, setAway] = createSignal(0);
const [history, setHistory] = createSignal<GameSnapshot[]>([]);
const clearTimeline = () => {
  setHistory([]);
  setAway(0);
};
const remember = () => {
  if (
    (!district.state().contracts.length && !actor.progression.origin()) ||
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

const applySave = async (data: SaveFile, ask: boolean) => {
  if (!validSave(data, shape)) throw new SyntaxError("Invalid game save");
  if (ask && !(await confirmAction(t("saves.loadConfirm")))) return false;
  const previous = snapshot();
  batch(() => {
    try {
      restore(data);
      checkPendingOrders(data);
    } catch {
      restore(previous);
      throw new SyntaxError("Invalid game save");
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
    setWarning("saves.failed");
    return false;
  }
};

const autosave = async () => !ready() || !settings.autosaveEnabled() || saveResume();

const reset = async (initialize: () => void) => {
  if (online.seat()) return false;
  batch(() => {
    clearTimeline();
    resetProgress();
    setMessage("");
    initialize();
    settings.setLastSaveAt(null);
    setDamaged(false);
  });
  return saveResume();
};

const transfer = async (operation: () => Promise<Notice>) => {
  if (busy() || online.seat()) return;
  setBusy(true);
  setMessage("");
  try {
    setMessage(await operation());
  } catch (error) {
    setMessage(error instanceof SyntaxError ? "saves.invalid" : "saves.failed");
  } finally {
    setBusy(false);
  }
};

const load = async (store: Store<SaveFile>): Promise<Notice> => {
  const data = await store.load();
  if (!data || !(await applySave(data, true))) return "settings.saveLoad.loadCanceled";
  setDamaged(false);
  await saveResume();
  return "saves.imported";
};

const save = () =>
  transfer(async () => {
    const store = checkpoint();
    if (!store) return "saves.unavailable";
    await saveSnapshot(versionedStore(store));
    await saveResume();
    return "saves.saved";
  });

const fileOptions = () => ({
  name: settings.autosaveFileName,
  serializer: settings.autosaveEncoding() === "binary" ? binarySerializer : jsonSerializer,
});
const manual = () => createManualStore<SaveFile, BlobPart>(fileOptions());

const rewind = (frame: GameSnapshot) =>
  transfer(async () => {
    const index = history().indexOf(frame);
    if (index < 0 || !(await confirmAction(t("time.rewindConfirm")))) return "";
    const current = settings.snapshot();
    batch(() => {
      restore({ ...frame, settings: { ...current, isSimulationPaused: true } });
      actor.inventory.removeResource(Resource.Money, actor.inventory.resources().Money * 0.05);
      setHistory((frames) => frames.slice(index + 1));
    });
    await saveResume();
    return "time.rewound";
  });

export const gameSaves = {
  history,
  rewind,
  busy,
  message: () => notice(message()),
  damaged,
  warning: () => notice(warning()),
  checkpoint,
  save,
  reset: async () => {
    const saved = await reset(() => {});
    setMessage(saved ? "settings.saveLoad.resetSaved" : "settings.saveLoad.resetDone");
  },
  load: () =>
    transfer(async () => {
      const store = checkpoint();
      return store ? load(store) : "saves.unavailable";
    }),
  exportFile: () =>
    transfer(async () => {
      await saveSnapshot(versionedStore(manual()));
      return "saves.exported";
    }),
  importFile: () => transfer(() => load(manual())),
  folder: (action: "write" | "read") =>
    transfer(async () => {
      const directory = await webFileSystemDirectory();
      if (!directory) return "settings.saveLoad.loadCanceled";
      const store = createWebFileSystemStore<SaveFile, BlobPart>({ ...fileOptions(), directory: () => directory });
      if (action === "read") return load(store);
      if (!(await confirmAction(t("saves.folderConfirm", { file: settings.autosaveFileName() })))) return "";
      await saveSnapshot(versionedStore(store));
      return "saves.savedFolder";
    }),
  toggle: (enabled: boolean) => {
    settings.setAutosaveEnabled(enabled);
    void saveResume();
  },
  recover: async () => {
    if (!(await confirmAction(t("saves.replaceConfirm"), true))) return;
    setDamaged(false);
    void saveResume();
  },
};

export const useGameSaves = () => {
  // Save the solo frame before entering a world. A pagehide event must
  // never copy a shared city's actor into the solo slot.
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
          setWarning("saves.unavailable");
          return;
        }
        close = storage.close;
        resume = storage.slot("resume");
        setCheckpoint(storage.slot("checkpoint"));
        const data = await resume.load();
        if (data && !closed) {
          await applySave(data, false);
          const elapsed = Date.now() - Date.parse(data.settings.lastSaveAt ?? "");
          if (
            elapsed >= 60_000 &&
            !district.settling() &&
            data.district.campaign.started &&
            (data.district.contracts.length || data.actor.progression.completed.length) &&
            !data.settings.isSimulationPaused &&
            !actor.sleep.sleeping() &&
            !actor.needs.dead()
          ) {
            setAway(Math.min(300_000, Math.floor(elapsed / 1000) * 1000));
          }
        }
      } catch {
        setDamaged(true);
        setWarning("saves.damaged");
      } finally {
        if (!closed) setReady(true);
      }
    })();
    const hidden = () => {
      if (document.visibilityState === "hidden") autosave();
    };
    // The desktop process can wait for the storage transaction before exiting.
    window.capitalCitySaveOnExit = () => (online.transport() === "p2p" ? online.saveHost() : autosave());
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
  return { ready, warning: gameSaves.warning, save, reset, away, dismissAway: () => setAway(0), remember };
};
