export type SyncMutationType =
  | "attendance_batch"
  | "grade_assessment_batch"
  | "grade_formative_batch";

export type SyncItemStatus = "pending" | "syncing" | "conflict" | "failed";

export interface SyncConflictItem {
  student_id: string;
  student_name: string;
  field: string;
  local_value: string | number | null;
  server_value: string | number | null;
  server_updated_at: string;
}

export interface SyncQueueItem {
  client_mutation_id: string;
  userId: string;
  userName: string;
  type: SyncMutationType;
  label: string;
  endpoint: string;
  payload: Record<string, unknown>;
  createdAt: number;
  status: SyncItemStatus;
  errorMessage?: string;
  conflicts?: SyncConflictItem[];
  retryCount: number;
}

interface CacheEntry<T = unknown> {
  compoundKey: string; // `${userId}::${key}`
  userId: string;
  key: string;
  data: T;
  updatedAt: number;
}

const DB_NAME = "superapp-offline-v1";
const DB_VERSION = 1;
const STORE_CACHE = "kv_cache";
const STORE_QUEUE = "sync_queue";
const STORE_META = "meta";

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB tidak didukung browser ini."));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_CACHE)) {
        const cacheStore = db.createObjectStore(STORE_CACHE, { keyPath: "compoundKey" });
        cacheStore.createIndex("userId", "userId", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        const queueStore = db.createObjectStore(STORE_QUEUE, { keyPath: "client_mutation_id" });
        queueStore.createIndex("userId", "userId", { unique: false });
        queueStore.createIndex("createdAt", "createdAt", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Gagal membuka IndexedDB."));
  });
}

function idbReq<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB request error."));
  });
}

export async function getCachedData<T>(userId: string, key: string): Promise<T | null> {
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_CACHE, "readonly");
    const entry = await idbReq<CacheEntry<T> | undefined>(
      tx.objectStore(STORE_CACHE).get(`${userId}::${key}`)
    );
    return entry ? entry.data : null;
  } catch {
    return null;
  }
}

export async function setCachedData<T>(userId: string, key: string, data: T): Promise<void> {
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_CACHE, "readwrite");
    const entry: CacheEntry<T> = {
      compoundKey: `${userId}::${key}`,
      userId,
      key,
      data,
      updatedAt: Date.now(),
    };
    await idbReq(tx.objectStore(STORE_CACHE).put(entry));
  } catch {
    // ignore quota / unavailable indexedDB
  }
}

export async function clearUserCacheOnly(userId: string): Promise<void> {
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_CACHE, "readwrite");
    const store = tx.objectStore(STORE_CACHE);
    const index = store.index("userId");
    const keys = await idbReq<IDBValidKey[]>(index.getAllKeys(userId));
    for (const k of keys) {
      store.delete(k);
    }
  } catch {
    // ignore
  }
}

export async function enqueueMutation(item: SyncQueueItem): Promise<void> {
  const db = await openOfflineDb();
  const tx = db.transaction(STORE_QUEUE, "readwrite");
  await idbReq(tx.objectStore(STORE_QUEUE).put(item));
}

export async function getUserQueue(userId: string): Promise<SyncQueueItem[]> {
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_QUEUE, "readonly");
    const items = await idbReq<SyncQueueItem[]>(
      tx.objectStore(STORE_QUEUE).index("userId").getAll(userId)
    );
    return items.sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    return [];
  }
}

export async function getOtherUsersPendingSummary(
  currentUserId: string
): Promise<{ count: number; userNames: string[] }> {
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_QUEUE, "readonly");
    const all = await idbReq<SyncQueueItem[]>(tx.objectStore(STORE_QUEUE).getAll());
    const others = all.filter((item) => item.userId !== currentUserId);
    const names = Array.from(new Set(others.map((o) => o.userName).filter(Boolean)));
    return { count: others.length, userNames: names };
  } catch {
    return { count: 0, userNames: [] };
  }
}

export async function updateMutation(item: SyncQueueItem): Promise<void> {
  const db = await openOfflineDb();
  const tx = db.transaction(STORE_QUEUE, "readwrite");
  await idbReq(tx.objectStore(STORE_QUEUE).put(item));
}

export async function removeMutation(clientMutationId: string): Promise<void> {
  const db = await openOfflineDb();
  const tx = db.transaction(STORE_QUEUE, "readwrite");
  await idbReq(tx.objectStore(STORE_QUEUE).delete(clientMutationId));
}

export async function getOfflineMeta<T>(key: string, fallback: T): Promise<T> {
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_META, "readonly");
    const res = await idbReq<{ key: string; value: T } | undefined>(
      tx.objectStore(STORE_META).get(key)
    );
    return res !== undefined ? res.value : fallback;
  } catch {
    return fallback;
  }
}

export async function setOfflineMeta<T>(key: string, value: T): Promise<void> {
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_META, "readwrite");
    await idbReq(tx.objectStore(STORE_META).put({ key, value }));
  } catch {
    // ignore
  }
}

export function generateClientMutationId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `mut-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
