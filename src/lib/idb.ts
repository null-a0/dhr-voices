// A tiny promise-based key-value wrapper over IndexedDB.
// The database name and stores match earlier versions of the app, so devices keep their caches.

const DB_NAME = "dhr-voices";
const DB_VERSION = 3;
const STORES = ["stories", "audio", "kv", "tts", "media", "places"] as const;
export type IdbStoreName = (typeof STORES)[number];

let opening: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      for (const name of STORES) {
        if (!request.result.objectStoreNames.contains(name)) {
          request.result.createObjectStore(name);
        }
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return opening;
}

async function run<T>(
  storeName: IdbStoreName,
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest
): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, mode);
    const request = operation(transaction.objectStore(storeName));
    transaction.oncomplete = () => resolve(request.result as T);
    transaction.onerror = () => reject(transaction.error);
  });
}

export const idb = {
  get: <T>(store: IdbStoreName, key: string) =>
    run<T | undefined>(store, "readonly", (s) => s.get(key)),
  getAll: <T>(store: IdbStoreName) => run<T[]>(store, "readonly", (s) => s.getAll()),
  put: (store: IdbStoreName, key: string, value: unknown) =>
    run<void>(store, "readwrite", (s) => s.put(value, key)),
  delete: (store: IdbStoreName, key: string) =>
    run<void>(store, "readwrite", (s) => s.delete(key)),
};
