import { IndexeddbPersistence } from "y-indexeddb";
import * as Y from "yjs";

const durableKey = "writerflow:durable-fingerprint";
const closing = new Set<Promise<void>>();

function userPrefix(userId: string) {
  return `writerflow:${userId}:`;
}

async function fingerprint(bytes: Uint8Array) {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new Uint8Array(bytes)));
  return Array.from(hash, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function openDocumentCache(userId: string, id: string, epoch: number, doc: Y.Doc) {
  const name = `${userPrefix(userId)}${id}:${epoch}`;
  const locks = navigator.locks;
  let persistence: IndexeddbPersistence | undefined;
  let releasing = false;
  let release!: () => void;
  const hold = new Promise<void>((resolve) => { release = resolve; });
  let initialized!: () => void;
  const ready = new Promise<void>((resolve) => { initialized = resolve; });

  function open() {
    if (releasing) { initialized(); return; }
    persistence = new IndexeddbPersistence(name, doc);
    void persistence.whenSynced.then(initialized);
  }

  const lock = locks
    ? locks.request(name, { mode: "shared" }, async () => {
        open();
        await hold;
      })
    : Promise.resolve();
  if (!locks) open();
  void lock.catch(() => initialized());

  return {
    ready,
    get synced() { return persistence?.synced === true; },
    close(durable: boolean) {
      releasing = true;
      // A fingerprint is evidence about the exact acknowledged content, including deletions.
      // An unmatched log may contain edits from another tab and must be retained.
      const instance = persistence;
      const state = durable && locks && instance?.synced ? Y.encodeStateAsUpdate(doc) : undefined;
      const task = (async () => {
        try {
          if (instance && state) {
            await instance.set(durableKey, await fingerprint(state));
          }
        } finally {
          try {
            await instance?.destroy();
          } finally {
            release();
          }
        }
      })().then(async () => { await lock; }).catch(() => undefined);
      closing.add(task);
      void task.finally(() => closing.delete(task));
      return task;
    }
  };
}

function resultOf<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function removeIfDurable(name: string) {
  const request = indexedDB.open(name);
  request.onupgradeneeded = () => request.transaction?.abort();
  const database = await resultOf(request);
  let saved: string | undefined;
  let updates: Uint8Array[] = [];
  try {
    const transaction = database.transaction(["custom", "updates"], "readonly");
    [saved, updates] = await Promise.all([
      resultOf(transaction.objectStore("custom").get(durableKey)),
      resultOf(transaction.objectStore("updates").getAll())
    ]);
  } finally {
    database.close();
  }
  if (!saved) return false;
  const snapshot = new Y.Doc();
  try {
    for (const update of updates) Y.applyUpdate(snapshot, update);
    if (saved !== await fingerprint(Y.encodeStateAsUpdate(snapshot))) return false;
  } finally {
    snapshot.destroy();
  }

  // Other tabs using this cache hold a shared lock and prevent this branch.
  const deletion = indexedDB.deleteDatabase(name);
  return await resultOf(deletion).then(() => true);
}

export async function clearDurableDocumentCopies(userId: string) {
  const locks = navigator.locks;
  if (!locks || typeof indexedDB.databases !== "function") return { retained: true };
  await Promise.all([...closing]);
  const databases = await indexedDB.databases();
  const names = databases.flatMap(({ name }) => name?.startsWith(userPrefix(userId)) ? [name] : []);
  let retained = false;
  for (const name of names) {
    const removed = await locks.request(
      name, { mode: "exclusive", ifAvailable: true },
      (lock) => lock ? removeIfDurable(name) : false
    ).catch(() => false);
    if (!removed) retained = true;
  }
  return { retained };
}
