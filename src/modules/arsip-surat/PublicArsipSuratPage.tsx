import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  CalendarDays,
  FileCheck2,
  Hash,
  Info,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { ApiError, apiRequest } from "../../lib/api";
import {
  categoryDisplayName,
  classificationDisplayName,
  formatLetterDate,
  statusBadgeClass,
  type PublicArsipSurat,
} from "./types";

export function PublicArsipSuratPage() {
  const [rows, setRows] = useState<PublicArsipSurat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRows = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<PublicArsipSurat[]>("/arsip-surat/public");
      setRows(data);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Gagal memuat informasi nomor surat."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  const latest = rows[0] ?? null;

  return (
    <div className="min-h-[100dvh] bg-surface-muted px-4 py-6 sm:py-10">
      <div className="w-full max-w-3xl mx-auto space-y-4 sm:space-y-5">
        <Link
          to="/mulai"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali ke pilihan layanan
        </Link>

        <header className="rounded-3xl border border-surface-border bg-white p-5 sm:p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="w-12 h-12 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
              <Hash className="w-6 h-6" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
                Informasi Publik
              </p>
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                Informasi Nomor Surat
              </h1>
              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                Halaman ini hanya untuk melihat informasi nomor surat yang sudah final
                dan diterbitkan. Bukan untuk mengajukan surat atau menetapkan nomor
                baru.
              </p>
            </div>
          </div>
        </header>

        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs sm:text-sm text-teal-900 flex items-start gap-2">
          <Info className="w-4 h-4 mt-0.5 shrink-0 text-teal-700" />
          <span>
            Hanya surat berstatus <strong>Diterbitkan</strong> yang ditandai boleh
            dilihat publik oleh TU yang ditampilkan di sini. Dokumen dan rincian surat
            internal atau terbatas tidak dibuka di halaman publik.
          </span>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm py-16 flex flex-col items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
            Memuat informasi nomor surat...
          </div>
        ) : error ? (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => void loadRows()}
              className="mt-3 min-h-[38px] px-4 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Coba Lagi
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm py-14 px-4 text-center">
            <Archive className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">
              Belum ada nomor surat yang ditampilkan untuk publik
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Informasi akan tampil setelah TU menerbitkan surat dan menandainya boleh
              dilihat publik.
            </p>
          </div>
        ) : (
          <>
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-600 text-white p-5 sm:p-6 shadow-sm">
              <div className="flex items-center gap-2 text-teal-100">
                <FileCheck2 className="w-4 h-4 shrink-0" />
                <p className="text-xs font-semibold uppercase tracking-wide">
                  Nomor Surat Terbaru
                </p>
              </div>
              <p className="text-2xl sm:text-3xl font-extrabold tracking-tight break-words leading-tight mt-2">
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
                <span className="inline-flex items-center rounded-full bg-emerald-950/25 border border-white/15 px-2.5 py-1 font-semibold">
                  {latest.status}
                </span>
              </div>
            </section>

            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-800">
                  Daftar Informasi Nomor Surat
                </h2>
                <button
                  type="button"
                  onClick={() => void loadRows()}
                  disabled={loading}
                  className="text-xs font-semibold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Muat Ulang
                </button>
              </div>
              <ul className="divide-y divide-slate-100">
                {rows.map((surat) => (
                  <li key={`${surat.letter_number}-${surat.letter_date}`} className="px-4 sm:px-5 py-4">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-base font-extrabold text-slate-900 break-words">
                          {surat.letter_number}
                        </p>
                        <p className="text-sm text-slate-700 mt-1 break-words">
                          {surat.subject}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center self-start rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${statusBadgeClass(
                          surat.status
                        )}`}
                      >
                        {surat.status}
                      </span>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-600">
                        <CalendarDays className="w-3.5 h-3.5" />
                        {formatLetterDate(surat.letter_date)}
                      </span>
                      <span className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-teal-800">
                        {categoryDisplayName(surat)}
                      </span>
                      {surat.jenjang && (
                        <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-sky-800">
                          Jenjang: {surat.jenjang}
                        </span>
                      )}
                      {surat.classification && (
                        <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-700">
                          Klasifikasi: {classificationDisplayName(surat)}
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
