import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ClipboardList,
  Download,
  Eye,
  Loader2,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { ApiError, apiRequest, downloadFile } from "../../lib/api";

interface EducationLevel {
  id: string;
  code: string;
  name: string;
  active?: boolean;
}

interface SubmissionRow {
  id: string;
  receipt_number: string;
  teacher_name: string;
  education_level_id: string;
  education_level_code: string;
  education_level_name: string;
  subject: string;
  classroom: string;
  submission_month: string;
  status: string;
  submitted_at: string;
  total_amount: string | number;
  item_count: number;
}

interface SubmissionItem {
  id: string;
  line_number: number;
  item_name: string;
  unit_price: string | number;
  quantity: string | number;
  line_total: string | number;
}

interface SubmissionDetail extends SubmissionRow {
  items: SubmissionItem[];
}

interface Filters {
  q: string;
  month: string;
  education_level_id: string;
  teacher_name: string;
  subject: string;
  classroom: string;
  status: string;
}

const EMPTY_FILTERS: Filters = {
  q: "",
  month: "",
  education_level_id: "",
  teacher_name: "",
  subject: "",
  classroom: "",
  status: "",
};

const STATUS_OPTIONS = ["Diajukan", "Diproses", "Disetujui", "Ditolak"];
const BULAN_INDONESIA = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const dateTimeFormatter = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "long",
  timeStyle: "short",
});

const quantityFormatter = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 2,
});

function formatRupiah(value: string | number): string {
  const amount = Number(value);
  return rupiahFormatter.format(Number.isFinite(amount) ? amount : 0);
}

function formatQuantity(value: string | number): string {
  const amount = Number(value);
  return quantityFormatter.format(Number.isFinite(amount) ? amount : 0);
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return dateTimeFormatter.format(date);
}

function formatMonthLabel(value: string): string {
  const [year, month] = value.split("-");
  const index = Number(month) - 1;
  if (BULAN_INDONESIA[index] && year) {
    return `${BULAN_INDONESIA[index]} ${year}`;
  }
  return value;
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case "Disetujui":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "Ditolak":
      return "bg-rose-50 text-rose-700 border-rose-200";
    case "Diproses":
      return "bg-amber-50 text-amber-700 border-amber-200";
    default:
      return "bg-sky-50 text-sky-700 border-sky-200";
  }
}

const inputClass =
  "w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-100 transition-colors";
const labelClass = "block text-xs font-semibold text-slate-600 mb-1.5";

export function SarprasAdminPage() {
  const [levels, setLevels] = useState<EducationLevel[]>([]);
  const [levelsError, setLevelsError] = useState<string | null>(null);

  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [exportingId, setExportingId] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detail, setDetail] = useState<SubmissionDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiRequest<EducationLevel[]>("/sarpras/levels/all")
      .then((data) => {
        if (cancelled) return;
        setLevels(data);
        setLevelsError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setLevelsError(
          err instanceof ApiError ? err.message : "Gagal memuat daftar jenjang sekolah."
        );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadSubmissions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (filters.q.trim()) params.set("q", filters.q.trim());
      if (filters.month) params.set("month", filters.month);
      if (filters.education_level_id) {
        params.set("education_level_id", filters.education_level_id);
      }
      if (filters.teacher_name.trim()) {
        params.set("teacher_name", filters.teacher_name.trim());
      }
      if (filters.subject.trim()) params.set("subject", filters.subject.trim());
      if (filters.classroom.trim()) params.set("classroom", filters.classroom.trim());
      if (filters.status) params.set("status", filters.status);
      params.set("limit", "200");

      const query = params.toString();
      const list = await apiRequest<SubmissionRow[]>(
        `/sarpras/submissions${query ? `?${query}` : ""}`
      );
      setSubmissions(list);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Gagal memuat daftar pengajuan sarana."
      );
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void loadSubmissions();
  }, [loadSubmissions]);

  const hasActiveFilters = Object.values(filters).some((value) => value.trim() !== "");

  function updateFilter(field: keyof Filters, value: string) {
    setFilters((prev) => ({ ...prev, [field]: value }));
  }

  function resetFilters() {
    setFilters(EMPTY_FILTERS);
  }

  async function openDetail(id: string) {
    setDetailId(id);
    setDetailOpen(true);
    setDetail(null);
    setDetailError(null);
    setExportError(null);
    setDetailLoading(true);
    try {
      const data = await apiRequest<SubmissionDetail>(`/sarpras/submissions/${id}`);
      setDetail(data);
    } catch (err) {
      setDetailError(
        err instanceof ApiError ? err.message : "Gagal memuat detail pengajuan."
      );
    } finally {
      setDetailLoading(false);
    }
  }

  function closeDetail() {
    setDetailOpen(false);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(false);
  }

  async function handleExport(
    submissionId: string,
    receiptNumber: string,
    fromModal = false
  ) {
    setExportingId(submissionId);
    setExportError(null);
    if (!fromModal) setError(null);
    try {
      const blob = await downloadFile(`/sarpras/submissions/${submissionId}/export`);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Pengajuan-Sarpras-${receiptNumber}.docx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Gagal mengunduh dokumen pengajuan.";
      if (fromModal) {
        setExportError(message);
      } else {
        setError(message);
      }
    } finally {
      setExportingId(null);
    }
  }

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-rose-600">
            Area Administrasi
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <ClipboardList className="w-6 h-6 text-rose-500 shrink-0" />
            Pengajuan Sarana &amp; Prasarana
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Kelola pengajuan yang dikirim melalui formulir publik: cari, filter, lihat
            detail, dan unduh dokumen.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadSubmissions()}
          disabled={loading}
          className="min-h-[40px] px-4 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-2 disabled:opacity-60 shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Muat Ulang
        </button>
      </div>

      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 className="text-sm font-bold text-slate-800">Filter &amp; Pencarian</h2>
          <button
            type="button"
            onClick={resetFilters}
            disabled={!hasActiveFilters}
            className="text-xs font-semibold text-rose-600 hover:text-rose-700 disabled:text-slate-300 disabled:cursor-not-allowed"
          >
            Reset Filter
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label htmlFor="sarpras-search" className={labelClass}>
              Pencarian
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="sarpras-search"
                type="search"
                value={filters.q}
                onChange={(e) => updateFilter("q", e.target.value)}
                placeholder="Cari guru, mapel, kelas, atau no. tanda terima"
                className={`${inputClass} pl-9`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="sarpras-month" className={labelClass}>
              Bulan Pengajuan
            </label>
            <input
              id="sarpras-month"
              type="month"
              value={filters.month}
              onChange={(e) => updateFilter("month", e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="sarpras-level" className={labelClass}>
              Jenjang
            </label>
            <select
              id="sarpras-level"
              value={filters.education_level_id}
              onChange={(e) => updateFilter("education_level_id", e.target.value)}
              className={inputClass}
            >
              <option value="">Semua Jenjang</option>
              {levels.map((level) => (
                <option key={level.id} value={level.id}>
                  {level.code} — {level.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sarpras-teacher" className={labelClass}>
              Nama Guru
            </label>
            <input
              id="sarpras-teacher"
              type="text"
              value={filters.teacher_name}
              onChange={(e) => updateFilter("teacher_name", e.target.value)}
              placeholder="Cari nama guru"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="sarpras-subject" className={labelClass}>
              Mata Pelajaran
            </label>
            <input
              id="sarpras-subject"
              type="text"
              value={filters.subject}
              onChange={(e) => updateFilter("subject", e.target.value)}
              placeholder="Cari mata pelajaran"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="sarpras-classroom" className={labelClass}>
              Kelas
            </label>
            <input
              id="sarpras-classroom"
              type="text"
              value={filters.classroom}
              onChange={(e) => updateFilter("classroom", e.target.value)}
              placeholder="Cari kelas"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="sarpras-status" className={labelClass}>
              Status
            </label>
            <select
              id="sarpras-status"
              value={filters.status}
              onChange={(e) => updateFilter("status", e.target.value)}
              className={inputClass}
            >
              <option value="">Semua Status</option>
              {STATUS_OPTIONS.map((statusValue) => (
                <option key={statusValue} value={statusValue}>
                  {statusValue}
                </option>
              ))}
            </select>
          </div>
        </div>

        {levelsError && (
          <p className="text-xs text-amber-700 mt-3">{levelsError}</p>
        )}
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-800">Daftar Pengajuan</h2>
          <span className="text-xs font-semibold text-slate-500">
            {loading ? "Memuat..." : `${submissions.length} pengajuan ditemukan`}
          </span>
        </div>

        {loading ? (
          <div className="py-14 flex flex-col items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-rose-500" />
            Memuat pengajuan...
          </div>
        ) : submissions.length === 0 ? (
          <div className="py-14 px-4 text-center">
            <ClipboardList className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">
              Tidak ada pengajuan yang sesuai
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {hasActiveFilters
                ? "Coba ubah atau reset filter untuk melihat pengajuan lainnya."
                : "Belum ada pengajuan yang masuk melalui formulir publik."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Tanda Terima</th>
                  <th className="px-4 py-3 font-semibold">Guru &amp; Jenjang</th>
                  <th className="px-4 py-3 font-semibold">Mapel &amp; Kelas</th>
                  <th className="px-4 py-3 font-semibold">Bulan</th>
                  <th className="px-4 py-3 font-semibold text-center">Barang</th>
                  <th className="px-4 py-3 font-semibold text-right">Total</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {submissions.map((submission) => (
                  <tr key={submission.id} className="hover:bg-slate-50/70 align-top">
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-slate-900 whitespace-nowrap">
                        {submission.receipt_number}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 whitespace-nowrap">
                        {formatDateTime(submission.submitted_at)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-800">
                        {submission.teacher_name}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {submission.education_level_code} —{" "}
                        {submission.education_level_name}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-800">{submission.subject}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Kelas {submission.classroom}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                      {formatMonthLabel(submission.submission_month)}
                    </td>
                    <td className="px-4 py-3.5 text-center text-slate-700">
                      {submission.item_count}
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold text-slate-900 whitespace-nowrap">
                      {formatRupiah(submission.total_amount)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${statusBadgeClass(
                          submission.status
                        )}`}
                      >
                        {submission.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => void openDetail(submission.id)}
                          className="min-h-[34px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Detail
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleExport(
                              submission.id,
                              submission.receipt_number
                            )
                          }
                          disabled={exportingId === submission.id}
                          className="min-h-[34px] px-2.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-60 flex items-center gap-1.5 whitespace-nowrap"
                        >
                          {exportingId === submission.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Download className="w-3.5 h-3.5" />
                          )}
                          {exportingId === submission.id ? "Mengunduh..." : "DOCX"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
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
          aria-labelledby="sarpras-detail-title"
          onClick={closeDetail}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 bg-white border-b border-slate-100 px-5 py-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-rose-600">
                  Detail Pengajuan
                </p>
                <h2
                  id="sarpras-detail-title"
                  className="text-lg font-extrabold text-slate-900 mt-0.5"
                >
                  {detail?.receipt_number || "Memuat tanda terima..."}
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
                  <Loader2 className="w-6 h-6 animate-spin text-rose-500" />
                  Memuat detail pengajuan...
                </div>
              )}

              {!detailLoading && detailError && (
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

              {!detailLoading && !detailError && detail && (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-slate-700">
                      Informasi Pengajuan
                    </p>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(
                        detail.status
                      )}`}
                    >
                      {detail.status}
                    </span>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3">
                    <div>
                      <dt className="text-xs text-slate-500">Nama Guru</dt>
                      <dd className="text-sm font-semibold text-slate-900 mt-0.5">
                        {detail.teacher_name}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Jenjang Sekolah</dt>
                      <dd className="text-sm font-semibold text-slate-900 mt-0.5">
                        {detail.education_level_code} — {detail.education_level_name}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Mata Pelajaran</dt>
                      <dd className="text-sm font-semibold text-slate-900 mt-0.5">
                        {detail.subject}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Kelas yang Diajar</dt>
                      <dd className="text-sm font-semibold text-slate-900 mt-0.5">
                        {detail.classroom}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Bulan Pengajuan</dt>
                      <dd className="text-sm font-semibold text-slate-900 mt-0.5">
                        {formatMonthLabel(detail.submission_month)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Tanggal Pengajuan</dt>
                      <dd className="text-sm font-semibold text-slate-900 mt-0.5">
                        {formatDateTime(detail.submitted_at)}
                      </dd>
                    </div>
                  </dl>

                  <div>
                    <p className="text-sm font-semibold text-slate-700 mb-2">
                      Rincian Kebutuhan ({detail.item_count} barang)
                    </p>
                    <div className="border border-slate-200 rounded-xl overflow-x-auto">
                      <table className="w-full min-w-[560px] text-left text-sm">
                        <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                          <tr>
                            <th className="px-3 py-2.5 font-semibold w-12">No</th>
                            <th className="px-3 py-2.5 font-semibold">Nama Barang</th>
                            <th className="px-3 py-2.5 font-semibold text-right">
                              Harga Satuan
                            </th>
                            <th className="px-3 py-2.5 font-semibold text-right">
                              Jumlah
                            </th>
                            <th className="px-3 py-2.5 font-semibold text-right">
                              Total
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {detail.items.map((item) => (
                            <tr key={item.id}>
                              <td className="px-3 py-2.5 text-slate-500">
                                {item.line_number}
                              </td>
                              <td className="px-3 py-2.5 font-medium text-slate-800">
                                {item.item_name}
                              </td>
                              <td className="px-3 py-2.5 text-right text-slate-700 whitespace-nowrap">
                                {formatRupiah(item.unit_price)}
                              </td>
                              <td className="px-3 py-2.5 text-right text-slate-700 whitespace-nowrap">
                                {formatQuantity(item.quantity)}
                              </td>
                              <td className="px-3 py-2.5 text-right font-semibold text-slate-900 whitespace-nowrap">
                                {formatRupiah(item.line_total)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="rounded-xl bg-rose-50 border border-rose-100 px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-rose-800">
                      Total Keseluruhan
                    </span>
                    <span className="text-lg font-extrabold text-rose-700">
                      {formatRupiah(detail.total_amount)}
                    </span>
                  </div>

                  {exportError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 flex items-start gap-2"
                    >
                      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                      <span>{exportError}</span>
                    </div>
                  )}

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
                      onClick={() =>
                        void handleExport(detail.id, detail.receipt_number, true)
                      }
                      disabled={exportingId === detail.id}
                      className="min-h-[38px] px-4 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 disabled:opacity-60 flex items-center gap-2"
                    >
                      {exportingId === detail.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                      {exportingId === detail.id
                        ? "Mengunduh..."
                        : "Unduh DOCX"}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
