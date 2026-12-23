import { batch, createEffect, createSignal, onCleanup, onMount } from "solid-js";
import { t } from "../../i18n/game";
import { openBrowserSlots } from "../../storage/browserSlots";
import type { Store } from "../../storage/interface";
import { createManualStore } from "../../storage/manual";
import { binarySerializer, jsonSerializer } from "../../storage/serializers";
import { createWebFileSystemStore, webFileSystemDirectory } from "../../storage/webFileSystem";
import { market, resetProgress, restore, saveSnapshot, settings, snapshot } from "./state";
import { validSave, versionedStore, type SaveFile } from "./saveFormat";

const [ready, setReady] = createSignal(false);
const [warning, setWarning] = createSignal("");
const [damaged, setDamaged] = createSignal(false);
const [busy, setBusy] = createSignal(false);
const [message, setMessage] = createSignal("");
const [checkpoint, setCheckpoint] = createSignal<Store<SaveFile> | null>(null);
const shape = snapshot();
let resume: Store<SaveFile> | null = null;

const applySave = (data: SaveFile, ask: boolean) => {
  if (!validSave(data, shape)) throw new Error(t("saves.invalid"));
  if (ask && !window.confirm(t("saves.loadConfirm"))) return false;
  const previous = snapshot();
  batch(() => {
    try {
      restore(data);
      // Replay the saved changes while we can still roll back the whole batch.
      market.orderBook();
    } catch {
      restore(previous);
      throw new Error(t("saves.invalid"));
    }
  });
  return true;
};

const saveResume = async () => {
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

const autosave = () => {
  if (settings.autosaveEnabled()) void saveResume();
};

const reset = async (initialize: () => void = () => {}) => {
  batch(() => {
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
  if (busy()) return;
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

export const gameSaves = {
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
        if (data && !closed) applySave(data, false);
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
    window.addEventListener("pagehide", autosave);
    document.addEventListener("visibilitychange", hidden);
    onCleanup(() => {
      closed = true;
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
  return { ready, warning, save, reset };
};
