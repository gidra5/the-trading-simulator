import type { Store } from "./interface";
import { createOriginPrivateFileSystemStore, originPrivateFileSystemRoot } from "./originPrivateFileSystem";
import { jsonSerializer } from "./serializers";

type Slots<T> = {
  slot(name: string): Store<T>;
  close(): void;
};

const openDatabase = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open("capital-city-4", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("games");
    request.onblocked = () => reject(new Error("Database blocked"));
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });

// Keep the connection open. Starting a write transaction synchronously on pagehide
// lets the browser finish the commit even when it has already unloaded the page.
export const openBrowserSlots = async <T>(): Promise<Slots<T> | null> => {
  try {
    const db = await openDatabase();
    db.onversionchange = () => db.close();
    return {
      close: () => db.close(),
      slot: (name) => ({
        load: () =>
          new Promise((resolve, reject) => {
            const request = db.transaction("games").objectStore("games").get(name);
            request.onsuccess = () => resolve(request.result ?? null);
            request.onerror = () => reject(request.error);
          }),
        save: (snapshot) =>
          new Promise((resolve, reject) => {
            const transaction = db.transaction("games", "readwrite");
            transaction.oncomplete = () => resolve();
            transaction.onabort = () => reject(transaction.error);
            transaction.objectStore("games").put(snapshot, name);
          }),
      }),
    };
  } catch {
    const directory = await originPrivateFileSystemRoot();
    if (!directory) return null;
    return {
      close: () => {},
      slot: (name) =>
        createOriginPrivateFileSystemStore({
          directory: () => directory,
          name: () => `capital-city-4-${name}.json`,
          serializer: jsonSerializer,
        }),
    };
  }
};
