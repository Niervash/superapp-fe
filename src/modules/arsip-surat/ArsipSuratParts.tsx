import {
  AlertCircle,
  Archive,
  CalendarDays,
  FileCheck2,
  Loader2,
  RefreshCw,
  Search,
} from "lucide-react";
import {
  ARSIP_STATUS_OPTIONS,
  ArsipFilters,
  ArsipSurat,
  CLASSIFICATION_OPTIONS,
  DOCUMENT_ACCESS_OPTIONS,
  JENJANG_OPTIONS,
  accessLabel,
  categoryDisplayName,
  classificationDisplayName,
  formatFileSize,
  formatLetterDate,
} from "./types";

export const arsipInputClass =
  "w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100 transition-colors";
export const arsipLabelClass = "block text-xs font-semibold text-slate-600 mb-1.5";

interface LatestLetterCardProps {
  latest: ArsipSurat | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpen?: (surat: ArsipSurat) => void;
  busyAction?: string | null;
  hint?: string;
}

export function LatestLetterCard({
  latest,
  loading,
  error,
  onRetry,
  onOpen,
  busyAction,
  hint,
}: LatestLetterCardProps) {
  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-600 text-white p-5 sm:p-6 shadow-sm">
      <div
        aria-hidden="true"
        className="absolute -right-16 -top-20 w-64 h-64 rounded-full bg-white/10"
      />
      <div
        aria-hidden="true"
        className="absolute -right-6 bottom-[-90px] w-48 h-48 rounded-full bg-white/5"
      />

      <div className="relative z-10">
        <div className="flex items-center gap-2 text-teal-100">
          <FileCheck2 className="w-4 h-4 shrink-0" />
          <p className="text-xs font-semibold uppercase tracking-wide">
            Nomor Surat Terakhir Diterbitkan
          </p>
        </div>

        {loading ? (
          <div className="py-8 flex items-center gap-2 text-sm text-teal-50">
            <Loader2 className="w-5 h-5 animate-spin" />
            Memuat nomor terakhir...
          </div>
        ) : error ? (
          <div className="mt-4 rounded-2xl bg-white/10 border border-white/20 p-4">
            <div className="flex items-start gap-2 text-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 min-h-[36px] px-3.5 rounded-full bg-white text-teal-800 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-teal-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Coba Lagi
            </button>
          </div>
        ) : !latest ? (
          <div className="mt-5 flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
              <Archive className="w-7 h-7 text-teal-100" />
            </div>
            <div>
              <p className="text-lg sm:text-xl font-extrabold">Belum ada surat diterbitkan</p>
              <p className="text-xs sm:text-sm text-teal-100 mt-1">
                {hint || "Nomor surat terakhir akan tampil setelah surat berstatus Diterbitkan."}
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
            <div className="min-w-0">
              <p className="text-2xl sm:text-3xl font-extrabold tracking-tight break-words leading-tight">
                {latest.letter_number}
              </p>
              <p className="text-sm sm:text-base text-teal-50 mt-1.5 break-words">
                {latest.subject}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/20 px-2.5 py-1 text-teal-50">
                  <CalendarDays className="w-3.5 h-3.5" />
                  {formatLetterDate(latest.letter_date)}
                </span>
                <span className="inline-flex items-center rounded-full bg-white/10 border border-white/20 px-2.5 py-1 text-teal-50">
                  {categoryDisplayName(latest)}
                </span>
                {latest.jenjang && (
                  <span className="inline-flex items-center rounded-full bg-white/10 border border-white/20 px-2.5 py-1 text-teal-50">
                    Jenjang: {latest.jenjang}
                  </span>
                )}
                {latest.classification && (
                  <span className="inline-flex items-center rounded-full bg-white/10 border border-white/20 px-2.5 py-1 text-teal-50">
                    Klasifikasi: {classificationDisplayName(latest)}
                  </span>
                )}
                <span className="inline-flex items-center rounded-full bg-emerald-950/25 border border-white/15 px-2.5 py-1 font-semibold">
                  Diterbitkan
                </span>
                <span className="inline-flex items-center rounded-full bg-white/10 border border-white/20 px-2.5 py-1 text-teal-50">
                  Akses: {accessLabel(latest.document_access)}
                </span>
                {latest.document_original_name && (
                  <span className="inline-flex items-center rounded-full bg-white/10 border border-white/20 px-2.5 py-1 text-teal-50 max-w-full">
                    <span className="truncate max-w-[220px]">
                      {latest.document_original_name}
                    </span>
                    {latest.document_size !== null && (
                      <span className="ml-1 shrink-0">
                        ({formatFileSize(latest.document_size)})
                      </span>
                    )}
                  </span>
                )}
              </div>
            </div>

            {onOpen && latest.has_document && (
              <button
                type="button"
                onClick={() => onOpen(latest)}
                disabled={busyAction === `open-${latest.id}`}
                className="min-h-[42px] px-4 rounded-full bg-white text-teal-800 hover:bg-teal-50 text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm disabled:opacity-70 shrink-0"
              >
                {busyAction === `open-${latest.id}` ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileCheck2 className="w-4 h-4" />
                )}
                {busyAction === `open-${latest.id}` ? "Membuka..." : "Buka Dokumen"}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

interface ArsipFilterPanelProps {
  filters: ArsipFilters;
  onChange: (field: keyof ArsipFilters, value: string) => void;
  onReset: () => void;
  hasActiveFilters: boolean;
  showManagementFilters?: boolean;
}

export function ArsipFilterPanel({
  filters,
  onChange,
  onReset,
  hasActiveFilters,
  showManagementFilters = false,
}: ArsipFilterPanelProps) {
  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="text-sm font-bold text-slate-800">Filter &amp; Pencarian</h2>
        <button
          type="button"
          onClick={onReset}
          disabled={!hasActiveFilters}
          className="text-xs font-semibold text-teal-700 hover:text-teal-800 disabled:text-slate-300 disabled:cursor-not-allowed"
        >
          Reset Filter
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="sm:col-span-2">
          <label htmlFor="arsip-q" className={arsipLabelClass}>
            Pencarian
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="arsip-q"
              type="search"
              value={filters.q}
              onChange={(e) => onChange("q", e.target.value)}
              placeholder="Cari nomor surat atau perihal"
              className={`${arsipInputClass} pl-9`}
            />
          </div>
        </div>

        <div>
          <label htmlFor="arsip-number" className={arsipLabelClass}>
            Nomor Surat
          </label>
          <input
            id="arsip-number"
            type="text"
            value={filters.number}
            onChange={(e) => onChange("number", e.target.value)}
            placeholder="Contoh: SK/001/SK/XII/2026"
            className={arsipInputClass}
          />
        </div>

        <div>
          <label htmlFor="arsip-subject" className={arsipLabelClass}>
            Perihal
          </label>
          <input
            id="arsip-subject"
            type="text"
            value={filters.subject}
            onChange={(e) => onChange("subject", e.target.value)}
            placeholder="Cari perihal surat"
            className={arsipInputClass}
          />
        </div>

        <div>
          <label htmlFor="arsip-year" className={arsipLabelClass}>
            Tahun Surat
          </label>
          <input
            id="arsip-year"
            type="number"
            min={1900}
            max={2100}
            inputMode="numeric"
            value={filters.year}
            onChange={(e) => onChange("year", e.target.value)}
            placeholder="Mis. 2026"
            className={arsipInputClass}
          />
        </div>

        <div>
          <label htmlFor="arsip-date-from" className={arsipLabelClass}>
            Tanggal Mulai
          </label>
          <input
            id="arsip-date-from"
            type="date"
            value={filters.date_from}
            max={filters.date_to || undefined}
            onChange={(e) => onChange("date_from", e.target.value)}
            className={arsipInputClass}
          />
        </div>

        <div>
          <label htmlFor="arsip-date-to" className={arsipLabelClass}>
            Tanggal Akhir
          </label>
          <input
            id="arsip-date-to"
            type="date"
            value={filters.date_to}
            min={filters.date_from || undefined}
            onChange={(e) => onChange("date_to", e.target.value)}
            className={arsipInputClass}
          />
        </div>

        {showManagementFilters && (
          <>
            <div>
              <label htmlFor="arsip-status" className={arsipLabelClass}>
                Status Surat
              </label>
              <select
                id="arsip-status"
                value={filters.status}
                onChange={(e) => onChange("status", e.target.value)}
                className={arsipInputClass}
              >
                <option value="">Semua Status</option>
                {ARSIP_STATUS_OPTIONS.map((statusValue) => (
                  <option key={statusValue} value={statusValue}>
                    {statusValue}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="arsip-access" className={arsipLabelClass}>
                Akses Dokumen
              </label>
              <select
                id="arsip-access"
                value={filters.document_access}
                onChange={(e) => onChange("document_access", e.target.value)}
                className={arsipInputClass}
              >
                <option value="">Semua Akses</option>
                {DOCUMENT_ACCESS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="arsip-jenjang" className={arsipLabelClass}>
                Jenjang
              </label>
              <select
                id="arsip-jenjang"
                value={filters.jenjang}
                onChange={(e) => onChange("jenjang", e.target.value)}
                className={arsipInputClass}
              >
                <option value="">Semua Jenjang</option>
                {JENJANG_OPTIONS.map((jenjang) => (
                  <option key={jenjang} value={jenjang}>
                    {jenjang}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="arsip-classification" className={arsipLabelClass}>
                Klasifikasi Tujuan
              </label>
              <select
                id="arsip-classification"
                value={filters.classification}
                onChange={(e) => onChange("classification", e.target.value)}
                className={arsipInputClass}
              >
                <option value="">Semua Klasifikasi</option>
                {CLASSIFICATION_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.value} — {option.label}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
