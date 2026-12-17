import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Archive,
  CalendarDays,
  Download,
  Eye,
  FileText,
  Info,
  Loader2,
  RefreshCw,
  X,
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
  documentAllowedForTeacher,
  formatDateTime,
  formatFileSize,
  formatLetterDate,
  statusBadgeClass,
  type ArsipFilters,
  type ArsipSurat,
} from "./types";

export function ArsipSuratGuruPage() {
  const [filters, setFilters] = useState<ArsipFilters>(EMPTY_ARSIP_FILTERS);
  const [rows, setRows] = useState<ArsipSurat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const [latest, setLatest] = useState<ArsipSurat | null>(null);
  const [latestLoading, setLatestLoading] = useState(true);
  const [latestError, setLatestError] = useState<string | null>(null);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ArsipSurat | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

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

  function updateFilter(field: keyof ArsipFilters, value: string) {
    setFilters((prev) => ({ ...prev, [field]: value }));
    setActionError(null);
  }

  function resetFilters() {
    setFilters(EMPTY_ARSIP_FILTERS);
    setActionError(null);
  }

  async function openDetail(id: string) {
    setDetailOpen(true);
    setDetailId(id);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    try {
      const data = await apiRequest<ArsipSurat>(`/arsip-surat/${id}`);
      setDetail(data);
    } catch (err) {
      setDetailError(err instanceof ApiError ? err.message : "Gagal memuat detail surat.");
    } finally {
      setDetailLoading(false);
    }
  }

  function closeDetail() {
    setDetailOpen(false);
    setDetailId(null);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(false);
  }

  async function handleDocument(surat: ArsipSurat, action: DocumentAction) {
    const key = `${action}-${surat.id}`;
    setBusyAction(key);
    setActionError(null);
    if (detailOpen && detail?.id === surat.id) setDetailError(null);
    try {
      await openOrDownloadArsipDocument(surat, action);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Gagal membuka dokumen surat.";
      if (detailOpen && detail?.id === surat.id) {
        setDetailError(message);
      } else {
        setActionError(message);
      }
    } finally {
      setBusyAction(null);
    }
  }

  const refreshing = loading || latestLoading;

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
            Akses Guru
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Archive className="w-6 h-6 text-teal-600 shrink-0" />
            Arsip Surat
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Lihat nomor surat terakhir yang diterbitkan dan buka dokumen surat yang boleh
            diakses untuk guru.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void loadLatest();
            void loadRows();
          }}
          disabled={refreshing}
          className="min-h-[40px] px-4 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-2 disabled:opacity-60 shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
          Muat Ulang
        </button>
      </div>

      <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs sm:text-sm text-teal-900 flex items-start gap-2">
        <Info className="w-4 h-4 mt-0.5 shrink-0" />
        <span>
          Anda hanya dapat melihat dan mengunduh surat yang sudah{" "}
          <strong>Diterbitkan</strong> dan ditandai boleh diakses oleh{" "}
          <strong>Semua Guru</strong>. Surat draf atau internal tidak ditampilkan.
        </span>
      </div>

      <LatestLetterCard
        latest={latest}
        loading={latestLoading}
        error={latestError}
        onRetry={() => void loadLatest()}
        onOpen={(surat) => void handleDocument(surat, "open")}
        busyAction={busyAction}
        hint="Nomor surat terakhir yang sudah diterbitkan dan dapat diakses guru akan tampil di sini."
      />

      <ArsipFilterPanel
        filters={filters}
        onChange={updateFilter}
        onReset={resetFilters}
        hasActiveFilters={hasActiveFilters}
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
          <h2 className="text-sm font-bold text-slate-800">Daftar Surat Diterbitkan</h2>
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
              Tidak ada surat yang sesuai
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {hasActiveFilters
                ? "Coba ubah atau reset filter untuk melihat surat lainnya."
                : "Belum ada surat diterbitkan yang dapat diakses guru."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Nomor &amp; Tanggal Surat</th>
                  <th className="px-4 py-3 font-semibold">Perihal</th>
                  <th className="px-4 py-3 font-semibold">Status &amp; Akses</th>
                  <th className="px-4 py-3 font-semibold">Dokumen</th>
                  <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((surat) => {
                  const canOpenDocument = documentAllowedForTeacher(surat);
                  return (
                    <tr key={surat.id} className="hover:bg-slate-50/70 align-top">
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-slate-900 whitespace-nowrap">
                          {surat.letter_number}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1 whitespace-nowrap">
                          <CalendarDays className="w-3.5 h-3.5" />
                          {formatLetterDate(surat.letter_date)}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-1">
                          {categoryDisplayName(surat)}
                        </p>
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
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        {canOpenDocument ? (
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
                          <span className="text-xs text-slate-500">Tidak tersedia</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => void openDetail(surat.id)}
                            className="min-h-[34px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Detail
                          </button>
                          {canOpenDocument && (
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
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {detailOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="arsip-detail-title"
          onClick={closeDetail}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 bg-white border-b border-slate-100 px-5 py-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
                  Detail Arsip Surat
                </p>
                <h2
                  id="arsip-detail-title"
                  className="text-lg font-extrabold text-slate-900 mt-0.5 break-words"
                >
                  {detail?.letter_number || "Memuat surat..."}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeDetail}
                aria-label="Tutup detail"
                className="w-9 h-9 rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800 flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {detailLoading && (
                <div className="py-12 flex flex-col items-center justify-center gap-2 text-sm text-slate-500">
                  <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
                  Memuat detail surat...
                </div>
              )}

              {!detailLoading && detailError && !detail && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                    <div className="space-y-2">
                      <p>{detailError}</p>
                      {detailId && (
                        <button
                          type="button"
                          onClick={() => void openDetail(detailId)}
                          className="text-xs font-semibold underline underline-offset-2"
                        >
                          Coba lagi
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {!detailLoading && detail && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-700">Informasi Surat</p>
                    <div className="flex flex-wrap gap-1.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(
                          detail.status
                        )}`}
                      >
                        {detail.status}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${accessBadgeClass(
                          detail.document_access
                        )}`}
                      >
                        Akses: {accessLabel(detail.document_access)}
                      </span>
                    </div>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3">
                    <div>
                      <dt className="text-xs text-slate-500">Nomor Surat</dt>
                      <dd className="text-sm font-semibold text-slate-900 mt-0.5 break-words">
                        {detail.letter_number}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Tanggal Surat</dt>
                      <dd className="text-sm font-semibold text-slate-900 mt-0.5">
                        {formatLetterDate(detail.letter_date)}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-slate-500">Perihal</dt>
                      <dd className="text-sm font-semibold text-slate-900 mt-0.5 break-words">
                        {detail.subject}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Tanggal Diterbitkan</dt>
                      <dd className="text-sm font-semibold text-slate-900 mt-0.5">
                        {formatDateTime(detail.issued_at)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Nama Dokumen</dt>
                      <dd className="text-sm font-semibold text-slate-900 mt-0.5 break-words">
                        {detail.document_original_name || "-"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Ukuran Dokumen</dt>
                      <dd className="text-sm font-semibold text-slate-900 mt-0.5">
                        {detail.has_document ? formatFileSize(detail.document_size) : "-"}
                      </dd>
                    </div>
                  </dl>

                  {detailError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 flex items-start gap-2"
                    >
                      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                      <span>{detailError}</span>
                    </div>
                  )}

                  {documentAllowedForTeacher(detail) ? (
                    <div className="flex flex-wrap justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={closeDetail}
                        className="min-h-[38px] px-4 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Tutup
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDocument(detail, "download")}
                        disabled={busyAction === `download-${detail.id}`}
                        className="min-h-[38px] px-4 rounded-xl border border-teal-200 bg-teal-50 text-teal-700 text-sm font-semibold hover:bg-teal-100 disabled:opacity-60 flex items-center gap-2"
                      >
                        {busyAction === `download-${detail.id}` ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Download className="w-4 h-4" />
                        )}
                        Unduh
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDocument(detail, "open")}
                        disabled={busyAction === `open-${detail.id}`}
                        className="min-h-[38px] px-4 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700 disabled:opacity-60 flex items-center gap-2"
                      >
                        {busyAction === `open-${detail.id}` ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <FileText className="w-4 h-4" />
                        )}
                        Buka Dokumen
                      </button>
                    </div>
                  ) : (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={closeDetail}
                        className="min-h-[38px] px-4 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Tutup
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
