import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, apiRequest, isNetworkError, pingServer } from "./api";
import {
  SyncConflictItem,
  SyncMutationType,
  SyncQueueItem,
  enqueueMutation,
  generateClientMutationId,
  getOfflineMeta,
  getOtherUsersPendingSummary,
  getUserQueue,
  removeMutation,
  setCachedData,
  setOfflineMeta,
  updateMutation,
} from "./offlineDb";
import { useAuth } from "../modules/auth/AuthContext";

export type SyncStatus = "synced" | "pending" | "syncing" | "action_required";

interface EnqueueInput {
  type: SyncMutationType;
  label: string;
  endpoint: string;
  payload: Record<string, unknown>;
}

interface OfflineSyncContextValue {
  isOnline: boolean;
  syncStatus: SyncStatus;
  autoSync: boolean;
  setAutoSync: (enabled: boolean) => Promise<void>;
  queue: SyncQueueItem[];
  pendingCount: number;
  actionRequiredCount: number;
  otherUsersPending: { count: number; userNames: string[] };
  lastSyncAt: number | null;
  lastSyncMessage: string | null;
  prefetching: boolean;
  offlineSummary: { classrooms: number; subjects: number; updatedAt: number | null };
  checkingConnection: boolean;
  checkConnection: () => Promise<boolean>;
  syncNow: () => Promise<void>;
  enqueueOfflineMutation: (input: EnqueueInput) => Promise<SyncQueueItem>;
  resolveConflict: (clientMutationId: string, choice: "local" | "server") => Promise<void>;
  retryMutation: (clientMutationId: string) => Promise<void>;
  discardMutation: (clientMutationId: string) => Promise<void>;
  prefetchNow: () => Promise<void>;
}

const OfflineSyncContext = createContext<OfflineSyncContextValue | null>(null);

export function OfflineSyncProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [autoSync, setAutoSyncState] = useState<boolean>(true);
  const [queue, setQueue] = useState<SyncQueueItem[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [prefetching, setPrefetching] = useState(false);
  const [checkingConnection, setCheckingConnection] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<number | null>(null);
  const [lastSyncMessage, setLastSyncMessage] = useState<string | null>(null);
  const [offlineSummary, setOfflineSummary] = useState<{
    classrooms: number;
    subjects: number;
    updatedAt: number | null;
  }>({ classrooms: 0, subjects: 0, updatedAt: null });
  const [otherUsersPending, setOtherUsersPending] = useState<{ count: number; userNames: string[] }>({
    count: 0,
    userNames: [],
  });
  const syncingRef = useRef(false);
  const prefetchedUserRef = useRef<string | null>(null);

  const refreshQueue = useCallback(async () => {
    if (!user) {
      setQueue([]);
      setOtherUsersPending({ count: 0, userNames: [] });
      return;
    }
    const [items, others] = await Promise.all([
      getUserQueue(user.id),
      getOtherUsersPendingSummary(user.id),
    ]);
    setQueue(items);
    setOtherUsersPending(others);
  }, [user]);

  useEffect(() => {
    getOfflineMeta<boolean>("auto_sync_enabled", true).then(setAutoSyncState);
  }, []);

  useEffect(() => {
    if (!user) {
      setOfflineSummary({ classrooms: 0, subjects: 0, updatedAt: null });
      return;
    }
    getOfflineMeta<{ classrooms: number; subjects: number; updatedAt: number | null }>(
      `offline_summary_${user.id}`,
      { classrooms: 0, subjects: 0, updatedAt: null }
    ).then(setOfflineSummary);
  }, [user]);

  useEffect(() => {
    refreshQueue();
  }, [refreshQueue]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onNetworkStatus = (event: Event) => {
      const online = Boolean((event as CustomEvent<boolean>).detail);
      setIsOnline(online);
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("superapp:network-status", onNetworkStatus);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("superapp:network-status", onNetworkStatus);
    };
  }, []);

  const setAutoSync = useCallback(async (enabled: boolean) => {
    setAutoSyncState(enabled);
    await setOfflineMeta("auto_sync_enabled", enabled);
  }, []);

  const checkConnection = useCallback(async (): Promise<boolean> => {
    if (checkingConnection) return isOnline;
    setCheckingConnection(true);
    try {
      const browserOnline = typeof navigator === "undefined" ? true : navigator.onLine;
      if (!browserOnline) {
        setIsOnline(false);
        setLastSyncMessage("Perangkat masih offline (tidak ada jaringan).");
        return false;
      }
      const reachable = await pingServer();
      setIsOnline(reachable);
      setLastSyncMessage(
        reachable
          ? "Koneksi terhubung (Online)."
          : "Masih offline atau server belum dapat dijangkau."
      );
      return reachable;
    } finally {
      setCheckingConnection(false);
    }
  }, [checkingConnection, isOnline]);

  const syncNow = useCallback(async () => {
    if (!user || syncingRef.current) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setIsOnline(false);
      setLastSyncMessage("Perangkat sedang offline. Sinkronisasi ditunda.");
      return;
    }

    const currentQueue = await getUserQueue(user.id);
    const candidates = currentQueue.filter((q) => q.status === "pending" || q.status === "failed");
    if (candidates.length === 0) {
      await refreshQueue();
      return;
    }

    syncingRef.current = true;
    setSyncing(true);
    setLastSyncMessage(null);
    let syncedCount = 0;

    try {
      for (const item of candidates) {
        const activeItem: SyncQueueItem = { ...item, status: "syncing", errorMessage: undefined };
        await updateMutation(activeItem);
        await refreshQueue();

        try {
          await apiRequest(item.endpoint, {
            method: "PUT",
            body: JSON.stringify(item.payload),
          });
          await removeMutation(item.client_mutation_id);
          syncedCount += 1;
        } catch (err) {
          if (isNetworkError(err)) {
            setIsOnline(false);
            await updateMutation({
              ...item,
              status: "pending",
              errorMessage: "Koneksi terputus saat menyinkronkan.",
            });
            break;
          }
          if (err instanceof ApiError && err.status === 409) {
            const detail = (err.data as { detail?: { message?: string; conflicts?: SyncConflictItem[] } })
              ?.detail;
            await updateMutation({
              ...item,
              status: "conflict",
              errorMessage: detail?.message || "Terjadi konflik data dengan server.",
              conflicts: detail?.conflicts ?? [],
            });
            continue;
          }
          if (err instanceof ApiError && err.status === 401) {
            await updateMutation({
              ...item,
              status: "failed",
              errorMessage: "Sesi login kedaluwarsa. Silakan login ulang untuk menyinkronkan.",
              retryCount: item.retryCount + 1,
            });
            break;
          }
          await updateMutation({
            ...item,
            status: "failed",
            errorMessage: err instanceof Error ? err.message : "Gagal menyinkronkan perubahan.",
            retryCount: item.retryCount + 1,
          });
        }
      }

      if (syncedCount > 0) {
        setLastSyncAt(Date.now());
        setLastSyncMessage(`${syncedCount} perubahan berhasil disinkronkan.`);
      }
    } finally {
      syncingRef.current = false;
      setSyncing(false);
      await refreshQueue();
    }
  }, [user, refreshQueue]);

  // Auto-sync when connection comes back
  useEffect(() => {
    if (!isOnline || !autoSync || !user) return;
    const hasPending = queue.some((q) => q.status === "pending");
    if (hasPending && !syncingRef.current) {
      syncNow();
    }
  }, [isOnline, autoSync, user, queue, syncNow]);

  const enqueueOfflineMutation = useCallback(
    async (input: EnqueueInput): Promise<SyncQueueItem> => {
      if (!user) {
        throw new Error("Sesi pengguna tidak ditemukan.");
      }
      const clientMutationId = generateClientMutationId();
      const item: SyncQueueItem = {
        client_mutation_id: clientMutationId,
        userId: user.id,
        userName: user.name,
        type: input.type,
        label: input.label,
        endpoint: input.endpoint,
        payload: {
          ...input.payload,
          client_mutation_id: clientMutationId,
          check_conflicts: true,
        },
        createdAt: Date.now(),
        status: "pending",
        retryCount: 0,
      };
      await enqueueMutation(item);
      await refreshQueue();
      return item;
    },
    [user, refreshQueue]
  );

  const resolveConflict = useCallback(
    async (clientMutationId: string, choice: "local" | "server") => {
      if (!user) return;
      if (choice === "server") {
        await removeMutation(clientMutationId);
        await refreshQueue();
        setLastSyncMessage("Perubahan lokal dibatalkan; data server dipertahankan.");
        return;
      }
      const items = await getUserQueue(user.id);
      const target = items.find((i) => i.client_mutation_id === clientMutationId);
      if (!target) return;
      await updateMutation({
        ...target,
        status: "pending",
        errorMessage: undefined,
        conflicts: undefined,
        payload: {
          ...target.payload,
          force_overwrite: true,
        },
      });
      await refreshQueue();
      if (isOnline) {
        await syncNow();
      }
    },
    [user, isOnline, refreshQueue, syncNow]
  );

  const retryMutation = useCallback(
    async (clientMutationId: string) => {
      if (!user) return;
      const items = await getUserQueue(user.id);
      const target = items.find((i) => i.client_mutation_id === clientMutationId);
      if (!target) return;
      await updateMutation({
        ...target,
        status: "pending",
        errorMessage: undefined,
      });
      await refreshQueue();
      if (isOnline) {
        await syncNow();
      }
    },
    [user, isOnline, refreshQueue, syncNow]
  );

  const discardMutation = useCallback(
    async (clientMutationId: string) => {
      await removeMutation(clientMutationId);
      await refreshQueue();
    },
    [refreshQueue]
  );

  const prefetchNow = useCallback(async () => {
    if (!user || prefetching) return;
    if (user.role === "tu") {
      setLastSyncMessage("Sinkronisasi offline tidak diperlukan untuk peran TU.");
      return;
    }
    if (!isOnline) {
      setLastSyncMessage("Tidak bisa menyiapkan data offline karena perangkat sedang offline.");
      return;
    }
    setPrefetching(true);
    let cachedClassrooms = 0;
    let cachedSubjects = 0;
    try {
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
        now.getDate()
      ).padStart(2, "0")}`;

      const attOpts = await apiRequest<{
        classrooms: Array<{ id: string; name: string }>;
      }>("/attendance/options");
      await setCachedData(user.id, "attendance:options", attOpts);
      for (const cls of attOpts.classrooms.slice(0, 15)) {
        try {
          const daily = await apiRequest<{
            classroom_id: string;
            classroom_name: string;
            students: Array<{ student_id: string; student_name: string }>;
          }>(`/attendance/daily?classroom_id=${encodeURIComponent(cls.id)}&date=${today}`);
          await setCachedData(user.id, `attendance:daily:${cls.id}:${today}`, daily);
          await setCachedData(
            user.id,
            `students:roster:${cls.id}`,
            daily.students.map((s) => ({
              student_id: s.student_id,
              student_name: s.student_name,
              classroom_id: cls.id,
              classroom_name: daily.classroom_name || cls.name,
            }))
          );
          cachedClassrooms += 1;
        } catch {
          // skip individual failure
        }
      }

      const gradeOpts = await apiRequest<{
        academic_years: string[];
        subjects: Array<{ id: string }>;
      }>("/grades/options");
      await setCachedData(user.id, "grades:options", gradeOpts);
      const activeYear = gradeOpts.academic_years[0] || "2026/2027";
      for (const subj of gradeOpts.subjects.slice(0, 10)) {
        try {
          for (const sem of [1, 2]) {
            try {
              const cfg = await apiRequest(
                `/grades/config?subject_id=${encodeURIComponent(subj.id)}&academic_year=${encodeURIComponent(activeYear)}&semester=${sem}`
              );
              await setCachedData(user.id, `grades:config:${subj.id}:${activeYear}:${sem}`, cfg);
            } catch {
              // skip
            }
            try {
              const fcfg = await apiRequest(
                `/grades/formative/config?subject_id=${encodeURIComponent(subj.id)}&academic_year=${encodeURIComponent(activeYear)}&semester=${sem}`
              );
              await setCachedData(
                user.id,
                `grades:formative:config:${subj.id}:${activeYear}:${sem}`,
                fcfg
              );
            } catch {
              // skip
            }
          }
          try {
            const uh1 = await apiRequest(
              `/grades/assessment?subject_id=${encodeURIComponent(subj.id)}&academic_year=${encodeURIComponent(activeYear)}&semester=1&assessment_type=UH&uh_number=1`
            );
            await setCachedData(
              user.id,
              `grades:assessment:${subj.id}:${activeYear}:1:UH:1:all`,
              uh1
            );
          } catch {
            // skip
          }
          cachedSubjects += 1;
        } catch {
          // skip
        }
      }

      const summary = {
        classrooms: cachedClassrooms,
        subjects: cachedSubjects,
        updatedAt: Date.now(),
      };
      setOfflineSummary(summary);
      await setOfflineMeta(`offline_summary_${user.id}`, summary);
      setLastSyncMessage(
        `Data offline siap: ${cachedClassrooms} kelas dan ${cachedSubjects} mata pelajaran tersimpan di perangkat.`
      );
    } catch (err) {
      setLastSyncMessage(
        err instanceof Error
          ? `Gagal menyiapkan data offline: ${err.message}`
          : "Gagal menyiapkan data offline."
      );
    } finally {
      setPrefetching(false);
    }
  }, [user, isOnline, prefetching]);

  useEffect(() => {
    if (!user || !isOnline || user.role === "tu") return;
    if (prefetchedUserRef.current === user.id) return;
    prefetchedUserRef.current = user.id;
    prefetchNow();
  }, [user, isOnline, prefetchNow]);

  const pendingCount = useMemo(
    () => queue.filter((q) => q.status === "pending" || q.status === "syncing").length,
    [queue]
  );
  const actionRequiredCount = useMemo(
    () => queue.filter((q) => q.status === "conflict" || q.status === "failed").length,
    [queue]
  );

  const syncStatus: SyncStatus = useMemo(() => {
    if (syncing) return "syncing";
    if (actionRequiredCount > 0) return "action_required";
    if (pendingCount > 0) return "pending";
    return "synced";
  }, [syncing, actionRequiredCount, pendingCount]);

  const value: OfflineSyncContextValue = {
    isOnline,
    syncStatus,
    autoSync,
    setAutoSync,
    queue,
    pendingCount,
    actionRequiredCount,
    otherUsersPending,
    lastSyncAt,
    lastSyncMessage,
    prefetching,
    offlineSummary,
    checkingConnection,
    checkConnection,
    syncNow,
    enqueueOfflineMutation,
    resolveConflict,
    retryMutation,
    discardMutation,
    prefetchNow,
  };

  return <OfflineSyncContext.Provider value={value}>{children}</OfflineSyncContext.Provider>;
}

export function useOfflineSync(): OfflineSyncContextValue {
  const ctx = useContext(OfflineSyncContext);
  if (!ctx) throw new Error("useOfflineSync must be used inside OfflineSyncProvider");
  return ctx;
}
