import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Archive,
  CalendarDays,
  Download,
  FileText,
  Hash,
  Info,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
} from "lucide-react";
import { ApiError, apiRequest } from "../../lib/api";
import {
  ArsipFilterPanel,
  LatestLetterCard,
} from "./ArsipSuratParts";
import { openOrDownloadArsipDocument, type DocumentAction } from "./documents";
import {
  EMPTY_ARSIP_FILTERS,
  accessBadgeClass,
  accessLabel,
  buildArsipQuery,
  categoryDisplayName,
  classificationDisplayName,
  formatFileSize,
  formatLetterDate,
  statusBadgeClass,
  type ArsipFilters,
  type ArsipSurat,
} from "./types";

export function ArsipSuratManagePage() {
  const [filters, setFilters] = useState<ArsipFilters>(EMPTY_ARSIP_FILTERS);
  const [rows, setRows] = useState<ArsipSurat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const [latest, setLatest] = useState<ArsipSurat | null>(null);
  const [latestLoading, setLatestLoading] = useState(true);
  const [latestError, setLatestError] = useState<string | null>(null);

  const loadLatest = useCallback(async () => {
    setLatestLoading(true);
    setLatestError(null);
    try {
      const data = await apiRequest<ArsipSurat | null>("/arsip-surat/latest");
      setLatest(data);
    } catch (err) {
      setLatestError(
        err instanceof ApiError ? err.message : "Gagal memuat nomor surat terakhir."
      );
    } finally {
      setLatestLoading(false);
    }
  }, []);

  const loadRows = useCallback(async () => {
    if (filters.date_from && filters.date_to && filters.date_from > filters.date_to) {
      setRows([]);
      setError("Tanggal mulai tidak boleh melebihi tanggal akhir.");
      setLoading(false);
      return;
    }
    if (filters.year.trim()) {
      const year = Number(filters.year);
      if (!Number.isInteger(year) || year < 1900 || year > 2100) {
        setRows([]);
        setError("Tahun surat harus berupa angka antara 1900 dan 2100.");
        setLoading(false);
        return;
      }
    }
    setLoading(true);
    setError(null);
    try {
      const query = buildArsipQuery(filters);
      const data = await apiRequest<ArsipSurat[]>(`/arsip-surat?${query}`);
      setRows(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memuat arsip surat.");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void loadLatest();
  }, [loadLatest]);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  const hasActiveFilters = Object.values(filters).some((value) => value.trim() !== "");
  const refreshing = loading || latestLoading;

  function updateFilter(field: keyof ArsipFilters, value: string) {
    setFilters((prev) => ({ ...prev, [field]: value }));
    setActionError(null);
  }

  function resetFilters() {
    setFilters(EMPTY_ARSIP_FILTERS);
    setActionError(null);
  }

  async function handleDocument(surat: ArsipSurat, action: DocumentAction) {
    const key = `${action}-${surat.id}`;
    setBusyAction(key);
    setActionError(null);
    try {
      await openOrDownloadArsipDocument(surat, action);
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Gagal membuka dokumen surat."
      );
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
            Area TU
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Archive className="w-6 h-6 text-teal-600 shrink-0" />
            Arsip Surat
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Kelola arsip surat sekolah dengan nomor otomatis dari kategori dan format
            penomoran yang berlaku.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              void loadLatest();
              void loadRows();
            }}
            disabled={refreshing}
            className="min-h-[40px] px-4 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            Muat Ulang
          </button>
          <Link
            to="/tu/format-penomoran"
            className="min-h-[40px] px-4 rounded-xl border border-teal-200 bg-teal-50 text-sm font-semibold text-teal-800 hover:bg-teal-100 flex items-center justify-center gap-2"
          >
            <Hash className="w-4 h-4" />
            Format Penomoran
          </Link>
          <Link
            to="/tu/arsip-surat/baru"
            className="min-h-[40px] px-4 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700 flex items-center justify-center gap-2 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Tambah Surat
          </Link>
        </div>
      </div>

      <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs sm:text-sm text-teal-900 flex items-start gap-2">
        <Info className="w-4 h-4 mt-0.5 shrink-0 text-teal-700" />
        <span>
          Nomor surat dibuat otomatis saat surat disimpan, termasuk Draft, dan memakai
          urutan terpisah per jenjang (SD, SMP, SMA) sesuai format jenjang yang diatur
          TU. Nomor yang sudah tersimpan tidak dapat diubah atau dipakai ulang.
          Perubahan format hanya berlaku untuk nomor berikutnya.
        </span>
      </div>

      <LatestLetterCard
        latest={latest}
        loading={latestLoading}
        error={latestError}
        onRetry={() => void loadLatest()}
        onOpen={(surat) => void handleDocument(surat, "open")}
        busyAction={busyAction}
        hint="Nomor surat terakhir berstatus Diterbitkan akan tampil di sini."
      />

      <ArsipFilterPanel
        filters={filters}
        onChange={updateFilter}
        onReset={resetFilters}
        hasActiveFilters={hasActiveFilters}
        showManagementFilters
      />

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-800">Daftar Arsip Surat</h2>
          <span className="text-xs font-semibold text-slate-500">
            {loading ? "Memuat..." : `${rows.length} surat ditemukan`}
          </span>
        </div>

        {loading ? (
          <div className="py-14 flex flex-col items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
            Memuat arsip surat...
          </div>
        ) : rows.length === 0 ? (
          <div className="py-14 px-4 text-center">
            <Archive className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">
              Tidak ada arsip surat yang sesuai
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {hasActiveFilters
                ? "Coba ubah atau reset filter untuk melihat arsip lainnya."
                : "Belum ada arsip surat. Tambahkan surat pertama melalui tombol Tambah Surat."}
            </p>
            {!hasActiveFilters && (
              <Link
                to="/tu/arsip-surat/baru"
                className="mt-4 min-h-[38px] px-4 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Tambah Surat
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1120px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Nomor Surat</th>
                  <th className="px-4 py-3 font-semibold">Kategori, Jenjang &amp; Tanggal</th>
                  <th className="px-4 py-3 font-semibold">Klasifikasi Tujuan</th>
                  <th className="px-4 py-3 font-semibold">Perihal</th>
                  <th className="px-4 py-3 font-semibold">Status &amp; Akses</th>
                  <th className="px-4 py-3 font-semibold">Dokumen</th>
                  <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((surat) => (
                  <tr key={surat.id} className="hover:bg-slate-50/70 align-top">
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-slate-900 whitespace-nowrap">
                        {surat.letter_number}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          surat.category_id
                            ? "border-teal-200 bg-teal-50 text-teal-800"
                            : "border-slate-200 bg-slate-100 text-slate-600"
                        }`}
                      >
                        {categoryDisplayName(surat)}
                      </span>
                      {surat.jenjang && (
                        <span className="ml-1.5 inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-800">
                          {surat.jenjang}
                        </span>
                      )}
                      <p className="text-xs text-slate-500 mt-1.5 flex items-center gap-1 whitespace-nowrap">
                        <CalendarDays className="w-3.5 h-3.5" />
                        {formatLetterDate(surat.letter_date)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-700 whitespace-nowrap">
                        {classificationDisplayName(surat)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-800 max-w-[260px]">
                        {surat.subject}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${statusBadgeClass(
                            surat.status
                          )}`}
                        >
                          {surat.status}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${accessBadgeClass(
                            surat.document_access
                          )}`}
                        >
                          {accessLabel(surat.document_access)}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${
                            surat.public_visible
                              ? "border-violet-200 bg-violet-50 text-violet-700"
                              : "border-slate-200 bg-slate-50 text-slate-500"
                          }`}
                        >
                          {surat.public_visible ? "Publik" : "Tidak Publik"}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      {surat.has_document ? (
                        <div className="flex items-start gap-2">
                          <FileText className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-800 max-w-[180px] truncate">
                              {surat.document_original_name || "Dokumen surat"}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {formatFileSize(surat.document_size)}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">Belum ada dokumen</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/tu/arsip-surat/${surat.id}/ubah`}
                          aria-label={`Edit arsip ${surat.letter_number}`}
                          className="min-h-[34px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </Link>
                        {surat.has_document && (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleDocument(surat, "open")}
                              disabled={busyAction === `open-${surat.id}`}
                              className="min-h-[34px] px-2.5 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 disabled:opacity-60 flex items-center gap-1.5 whitespace-nowrap"
                            >
                              {busyAction === `open-${surat.id}` ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <FileText className="w-3.5 h-3.5" />
                              )}
                              Buka
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDocument(surat, "download")}
                              disabled={busyAction === `download-${surat.id}`}
                              aria-label={`Unduh dokumen ${surat.letter_number}`}
                              title="Unduh dokumen"
                              className="min-h-[34px] w-[34px] rounded-lg border border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100 disabled:opacity-60 flex items-center justify-center"
                            >
                              {busyAction === `download-${surat.id}` ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Download className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
