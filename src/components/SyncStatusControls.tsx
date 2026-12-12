import { AlertTriangle, CheckCircle2, CloudOff, RefreshCw, Wifi, WifiOff, X } from "lucide-react";
import { useOfflineSync } from "../lib/offlineSync";

interface SyncStatusButtonProps {
  onClick: () => void;
  compact?: boolean;
}

export function SyncStatusButton({ onClick, compact = false }: SyncStatusButtonProps) {
  const {
    isOnline,
    syncStatus,
    pendingCount,
    actionRequiredCount,
    checkingConnection,
    checkConnection,
  } = useOfflineSync();

  const totalBadge = pendingCount + actionRequiredCount;

  const syncLabel =
    syncStatus === "syncing"
      ? "Sedang menyinkronkan"
      : syncStatus === "action_required"
      ? `Perlu tindakan (${actionRequiredCount})`
      : syncStatus === "pending"
      ? `Menunggu sinkronisasi (${pendingCount})`
      : "Tersinkron";

  const pillColor =
    syncStatus === "action_required"
      ? "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
      : syncStatus === "pending" || syncStatus === "syncing"
      ? "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
      : isOnline
      ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
      : "bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200";

  return (
    <div className="flex items-center gap-1 shrink-0">
      <button
        type="button"
        onClick={onClick}
        className={`min-h-[36px] px-2.5 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0 ${pillColor}`}
        title={`Koneksi: ${isOnline ? "Online" : "Offline"} | Status: ${syncLabel}`}
      >
        {isOnline ? (
          <Wifi className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        ) : (
          <WifiOff className="w-3.5 h-3.5 text-amber-600 shrink-0" />
        )}
        {!compact && <span className="hidden xl:inline">{isOnline ? "Online" : "Offline"} •</span>}
        {syncStatus === "syncing" ? (
          <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
        ) : syncStatus === "action_required" ? (
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        ) : syncStatus === "pending" ? (
          <CloudOff className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        )}
        <span className={compact ? "hidden sm:inline" : ""}>{syncLabel}</span>
        {compact && totalBadge > 0 && (
          <span className="px-1.5 py-0.5 rounded-full bg-white/80 text-[10px] font-bold">
            {totalBadge}
          </span>
        )}
      </button>
      <button
        type="button"
        onClick={() => checkConnection()}
        disabled={checkingConnection}
        aria-label="Refresh cek koneksi"
        title="Refresh cek apakah sudah Online atau masih Offline"
        className="w-9 h-9 rounded-full border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 flex items-center justify-center transition-colors disabled:opacity-50 shrink-0"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${checkingConnection ? "animate-spin text-brand-600" : ""}`} />
      </button>
    </div>
  );
}

interface SyncManagerModalProps {
  open: boolean;
  onClose: () => void;
}

export function SyncManagerModal({ open, onClose }: SyncManagerModalProps) {
  const {
    isOnline,
    syncStatus,
    autoSync,
    setAutoSync,
    queue,
    otherUsersPending,
    lastSyncMessage,
    prefetching,
    offlineSummary,
    checkingConnection,
    checkConnection,
    syncNow,
    resolveConflict,
    retryMutation,
    discardMutation,
    prefetchNow,
  } = useOfflineSync();

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Status Koneksi & Sinkronisasi"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-xl max-h-[85dvh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Status Koneksi &amp; Sinkronisasi</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Koneksi:{" "}
              <strong className={isOnline ? "text-emerald-700" : "text-amber-700"}>
                {isOnline ? "Online" : "Offline"}
              </strong>{" "}
              • Sinkronisasi:{" "}
              <strong>
                {syncStatus === "syncing"
                  ? "Sedang menyinkronkan"
                  : syncStatus === "action_required"
                  ? "Perlu tindakan"
                  : syncStatus === "pending"
                  ? "Menunggu sinkronisasi"
                  : "Tersinkron"}
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {otherUsersPending.count > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <strong>Perhatian perangkat bersama:</strong> Ada {otherUsersPending.count} perubahan offline
              yang belum disinkronkan dari akun lain ({otherUsersPending.userNames.join(", ")}). Antrean
              akun tersebut tetap disimpan aman di perangkat ini sampai akun terkait login &amp;
              menyinkronkan.
            </div>
          )}

          {lastSyncMessage && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              {lastSyncMessage}
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
            <span>
              Cache offline lokal:{" "}
              <strong className="text-slate-900">
                {offlineSummary.classrooms} kelas, {offlineSummary.subjects} mapel
              </strong>
            </span>
            {offlineSummary.updatedAt && (
              <span className="text-[11px] text-slate-500">
                Disiapkan: {new Date(offlineSummary.updatedAt).toLocaleTimeString("id-ID")}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5">
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoSync}
                onChange={(e) => setAutoSync(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <span className="text-xs text-slate-700">
                <span className="font-semibold text-slate-900 block">Sinkronisasi otomatis</span>
                <span className="text-slate-500">
                  Kirim antrean otomatis saat koneksi internet kembali
                </span>
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => checkConnection()}
                disabled={checkingConnection}
                className="min-h-[36px] px-3 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checkingConnection ? "animate-spin" : ""}`} />
                <span>{checkingConnection ? "Mengecek..." : "Cek Koneksi"}</span>
              </button>
              <button
                type="button"
                onClick={() => prefetchNow()}
                disabled={!isOnline || prefetching}
                className="min-h-[36px] px-3 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {prefetching ? "Menyiapkan..." : "Siapkan Data Offline"}
              </button>
              <button
                type="button"
                onClick={() => syncNow()}
                disabled={!isOnline || syncStatus === "syncing" || queue.length === 0}
                className="min-h-[36px] px-3.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === "syncing" ? "animate-spin" : ""}`} />
                <span>Sinkronkan sekarang</span>
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Antrean Perubahan Lokal ({queue.length})
            </h3>

            {queue.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center border border-dashed border-slate-200 rounded-xl">
                Semua perubahan sudah tersinkron ke server.
              </p>
            ) : (
              <div className="space-y-2.5">
                {queue.map((item) => (
                  <div
                    key={item.client_mutation_id}
                    className={`rounded-xl border p-3.5 space-y-2 ${
                      item.status === "conflict"
                        ? "border-rose-200 bg-rose-50/50"
                        : item.status === "failed"
                        ? "border-amber-200 bg-amber-50/50"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{item.label}</p>
                        <p className="text-[11px] text-slate-500">
                          {new Date(item.createdAt).toLocaleString("id-ID")} • Status:{" "}
                          <strong className="uppercase">{item.status}</strong>
                        </p>
                      </div>
                      {item.status === "failed" && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => retryMutation(item.client_mutation_id)}
                            disabled={!isOnline}
                            className="px-2.5 py-1 rounded-lg bg-brand-600 text-white text-xs font-semibold disabled:opacity-50"
                          >
                            Coba lagi
                          </button>
                          <button
                            type="button"
                            onClick={() => discardMutation(item.client_mutation_id)}
                            className="px-2.5 py-1 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold"
                          >
                            Hapus
                          </button>
                        </div>
                      )}
                    </div>

                    {item.errorMessage && (
                      <p className="text-xs text-rose-700 font-medium">{item.errorMessage}</p>
                    )}

                    {item.status === "conflict" && item.conflicts && item.conflicts.length > 0 && (
                      <div className="space-y-2 pt-1">
                        <div className="bg-white rounded-lg border border-rose-200 overflow-hidden">
                          <table className="w-full text-xs">
                            <thead className="bg-rose-50 text-rose-900">
                              <tr>
                                <th className="p-2 text-left">Siswa</th>
                                <th className="p-2 text-left">Komponen</th>
                                <th className="p-2 text-center">Versi Lokal</th>
                                <th className="p-2 text-center">Versi Server</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-rose-100">
                              {item.conflicts.map((c, idx) => (
                                <tr key={`${c.student_id}-${idx}`}>
                                  <td className="p-2 font-medium text-slate-800">{c.student_name}</td>
                                  <td className="p-2 text-slate-600">{c.field}</td>
                                  <td className="p-2 text-center font-bold text-indigo-700">
                                    {c.local_value ?? "-"}
                                  </td>
                                  <td className="p-2 text-center font-bold text-emerald-700">
                                    {c.server_value ?? "-"}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => resolveConflict(item.client_mutation_id, "local")}
                            disabled={!isOnline}
                            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
                          >
                            Gunakan versi lokal (timpa server)
                          </button>
                          <button
                            type="button"
                            onClick={() => resolveConflict(item.client_mutation_id, "server")}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                          >
                            Gunakan versi server (batalkan lokal)
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
