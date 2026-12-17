import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Archive,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileCheck2,
  FileText,
  Hash,
  Loader2,
  RefreshCw,
  Send,
  XCircle,
} from "lucide-react";
import { ApiError, apiRequest } from "../../lib/api";
import { useAuth } from "../auth/AuthContext";
import {
  accessBadgeClass,
  accessLabel,
  formatLetterDate,
  type ArsipSurat,
} from "../arsip-surat/types";

interface TuDashboard {
  letters: {
    total: number;
    published: number;
    draft: number;
    cancelled: number;
    unused: number;
    latest_published: ArsipSurat | null;
  };
  sarpras: {
    total: number;
    submitted: number;
    processed: number;
    approved: number;
    rejected: number;
  };
}

interface StatTileProps {
  label: string;
  value: number;
  icon: typeof Archive;
  iconClass: string;
}

function StatTile({ label, value, icon: Icon, iconClass }: StatTileProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          {label}
        </p>
        <Icon className={`w-4 h-4 shrink-0 ${iconClass}`} />
      </div>
      <p className="text-2xl font-extrabold text-slate-900 mt-1.5 tabular-nums">{value}</p>
    </div>
  );
}

export function TuDashboardPage() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState<TuDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<TuDashboard>("/tu/dashboard");
      setDashboard(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Gagal memuat ringkasan dashboard TU."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
            Dashboard TU
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Pusat Administrasi Sekolah
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Halo, {user?.name || "TU"}. Pantau arsip surat dan pengajuan sarana &amp;
            prasarana dari satu tempat.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadDashboard()}
          disabled={loading}
          className="min-h-[40px] px-4 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-2 disabled:opacity-60 shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Muat Ulang
        </button>
      </div>

      {loading && !dashboard ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm py-20 flex flex-col items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-7 h-7 animate-spin text-teal-600" />
          Memuat ringkasan dashboard TU...
        </div>
      ) : error && !dashboard ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <div>
              <p>{error}</p>
              <button
                type="button"
                onClick={() => void loadDashboard()}
                className="mt-3 min-h-[36px] px-3.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
              >
                Coba Lagi
              </button>
            </div>
          </div>
        </div>
      ) : dashboard ? (
        <>
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 flex flex-col">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="w-11 h-11 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                    <Archive className="w-5 h-5" />
                  </span>
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">Arsip Surat</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Nomor surat, status arsip, dan dokumen sekolah.
                    </p>
                  </div>
                </div>
                <Link
                  to="/tu/arsip-surat"
                  className="min-h-[36px] px-3 rounded-full bg-teal-50 text-teal-700 hover:bg-teal-100 border border-teal-200 text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                >
                  Kelola
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mt-4">
                <StatTile
                  label="Total Surat"
                  value={dashboard.letters.total}
                  icon={Archive}
                  iconClass="text-teal-600"
                />
                <StatTile
                  label="Diterbitkan"
                  value={dashboard.letters.published}
                  icon={FileCheck2}
                  iconClass="text-emerald-600"
                />
                <StatTile
                  label="Draft"
                  value={dashboard.letters.draft}
                  icon={FileText}
                  iconClass="text-sky-600"
                />
                <StatTile
                  label="Dibatalkan"
                  value={dashboard.letters.cancelled}
                  icon={XCircle}
                  iconClass="text-rose-600"
                />
                <StatTile
                  label="Tidak Terpakai"
                  value={dashboard.letters.unused}
                  icon={Clock}
                  iconClass="text-slate-500"
                />
              </div>

              <div className="mt-4 rounded-2xl bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-600 text-white p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-100">
                  Nomor Surat Terakhir Diterbitkan
                </p>
                {dashboard.letters.latest_published ? (
                  <div className="mt-2">
                    <p className="text-xl sm:text-2xl font-extrabold tracking-tight break-words">
                      {dashboard.letters.latest_published.letter_number}
                    </p>
                    <p className="text-sm text-teal-50 mt-1 break-words">
                      {dashboard.letters.latest_published.subject}
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/20 px-2.5 py-1 text-teal-50">
                        <CalendarDays className="w-3.5 h-3.5" />
                        {formatLetterDate(dashboard.letters.latest_published.letter_date)}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-1 font-semibold ${accessBadgeClass(
                          dashboard.letters.latest_published.document_access
                        )}`}
                      >
                        Akses: {accessLabel(dashboard.letters.latest_published.document_access)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-teal-50 mt-2">
                    Belum ada surat berstatus Diterbitkan.
                  </p>
                )}
              </div>
            </section>

            <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 flex flex-col">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-700 flex items-center justify-center shrink-0">
                    <ClipboardList className="w-5 h-5" />
                  </span>
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">
                      Pengajuan Sarana &amp; Prasarana
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Pantau pengajuan dari formulir publik dan unduh detail DOCX.
                    </p>
                  </div>
                </div>
                <Link
                  to="/tu/pengajuan-sarana"
                  className="min-h-[36px] px-3 rounded-full bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                >
                  Kelola
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mt-4">
                <StatTile
                  label="Total Pengajuan"
                  value={dashboard.sarpras.total}
                  icon={ClipboardList}
                  iconClass="text-rose-600"
                />
                <StatTile
                  label="Diajukan"
                  value={dashboard.sarpras.submitted}
                  icon={Send}
                  iconClass="text-sky-600"
                />
                <StatTile
                  label="Diproses"
                  value={dashboard.sarpras.processed}
                  icon={Clock}
                  iconClass="text-amber-600"
                />
                <StatTile
                  label="Disetujui"
                  value={dashboard.sarpras.approved}
                  icon={CheckCircle2}
                  iconClass="text-emerald-600"
                />
                <StatTile
                  label="Ditolak"
                  value={dashboard.sarpras.rejected}
                  icon={XCircle}
                  iconClass="text-rose-600"
                />
              </div>

              <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 flex-1">
                <p className="text-sm font-bold text-slate-800">Akses cepat administrasi</p>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Buka menu Pengajuan untuk mencari dan memfilter pengajuan berdasarkan
                  jenjang, guru, mapel, kelas, bulan, atau status, lalu lihat detail dan
                  unduh dokumennya.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    to="/tu/arsip-surat"
                    className="min-h-[38px] px-3.5 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 inline-flex items-center gap-1.5"
                  >
                    <Archive className="w-4 h-4" />
                    Buka Arsip Surat
                  </Link>
                  <Link
                    to="/tu/pengajuan-sarana"
                    className="min-h-[38px] px-3.5 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-100 inline-flex items-center gap-1.5"
                  >
                    <ClipboardList className="w-4 h-4" />
                    Buka Pengajuan
                  </Link>
                </div>
              </div>
            </section>
          </div>

          <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                <Hash className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Format Penomoran
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  Kelola kategori surat dan template nomor otomatis. Nomor memakai
                  urutan global lintas kategori dan hanya format baru yang berlaku untuk
                  surat berikutnya.
                </p>
              </div>
            </div>
            <Link
              to="/tu/format-penomoran"
              className="min-h-[38px] px-4 rounded-full bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0"
            >
              Kelola Format
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </section>
        </>
      ) : null}
    </div>
  );
}
