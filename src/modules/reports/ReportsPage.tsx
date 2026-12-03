import { useEffect, useState } from "react";
import { Download, Search } from "lucide-react";
import { apiRequest, ApiError, downloadCsv } from "../../lib/api";

interface Classroom {
  id: string;
  name: string;
}

interface RecapRow {
  student_id: string;
  student_name: string;
  classroom_name: string;
  H: number;
  S: number;
  I: number;
  A: number;
  total_filled: number;
  attendance_pct: number | null;
  band: "high" | "medium" | "low" | "none";
}

interface RecapResponse {
  period_label: string;
  start_date: string;
  end_date: string;
  totals: { H: number; S: number; I: number; A: number; total_filled: number; attendance_pct: number | null };
  rows: RecapRow[];
}

const MONTHS = [
  { v: 1, label: "Januari" },
  { v: 2, label: "Februari" },
  { v: 3, label: "Maret" },
  { v: 4, label: "April" },
  { v: 5, label: "Mei" },
  { v: 6, label: "Juni" },
  { v: 7, label: "Juli" },
  { v: 8, label: "Agustus" },
  { v: 9, label: "September" },
  { v: 10, label: "Oktober" },
  { v: 11, label: "November" },
  { v: 12, label: "Desember" },
];

export function ReportsPage() {
  const now = new Date();
  const [period, setPeriod] = useState<"month" | "semester_1" | "semester_2" | "year">("month");
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [classroomId, setClassroomId] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");

  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [recap, setRecap] = useState<RecapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ classrooms: Classroom[] }>("/attendance/options")
      .then((res) => setClassrooms(res.classrooms))
      .catch(() => setClassrooms([]));
  }, []);

  function buildQuery() {
    const params = new URLSearchParams();
    params.set("period", period);
    params.set("year", String(year));
    params.set("month", String(month));
    if (classroomId) params.set("classroom_id", classroomId);
    if (statusFilter) params.set("status", statusFilter);
    if (search.trim()) params.set("q", search.trim());
    return params.toString();
  }

  useEffect(() => {
    setLoading(true);
    setError(null);
    apiRequest<RecapResponse>(`/reports/recap?${buildQuery()}`)
      .then(setRecap)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Gagal memuat rekap."))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period, year, month, classroomId, statusFilter, search]);

  async function handleExport() {
    try {
      await downloadCsv(`/reports/export.csv?${buildQuery()}`, `rekap_absensi_${period}_${year}.csv`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal mengunduh CSV.");
    }
  }

  function pctBadgeClass(band: RecapRow["band"]) {
    if (band === "high") return "bg-green-100 text-green-800";
    if (band === "medium") return "bg-amber-100 text-amber-800";
    if (band === "low") return "bg-red-100 text-red-800";
    return "bg-slate-100 text-slate-600";
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Rekap Kehadiran</h1>
          <p className="text-sm text-slate-500">
            {recap ? `${recap.period_label} (${recap.start_date} s.d. ${recap.end_date})` : "Memuat periode..."}
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          disabled={!recap || recap.rows.length === 0}
          className="min-h-[42px] px-4 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-1.5 self-start"
        >
          <Download className="w-4 h-4" />
          <span>Ekspor CSV</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-surface-border p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
        <div>
          <label htmlFor="rep-period" className="block text-xs font-medium text-slate-600 mb-1">
            Periode
          </label>
          <select
            id="rep-period"
            value={period}
            onChange={(e) => setPeriod(e.target.value as "month" | "semester_1" | "semester_2" | "year")}
            className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="month">Per Bulan</option>
            <option value="semester_1">Semester 1 (Jul–Des)</option>
            <option value="semester_2">Semester 2 (Jan–Jun)</option>
            <option value="year">Keseluruhan (1 TA)</option>
          </select>
        </div>

        <div>
          <label htmlFor="rep-year" className="block text-xs font-medium text-slate-600 mb-1">
            {period === "month" ? "Tahun" : "Tahun Mulai TA"}
          </label>
          <input
            id="rep-year"
            type="number"
            min={2020}
            max={2100}
            value={year}
            onChange={(e) => setYear(Number(e.target.value) || 2026)}
            className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm"
          />
        </div>

        {period === "month" && (
          <div>
            <label htmlFor="rep-month" className="block text-xs font-medium text-slate-600 mb-1">
              Bulan
            </label>
            <select
              id="rep-month"
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
            >
              {MONTHS.map((m) => (
                <option key={m.v} value={m.v}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label htmlFor="rep-class" className="block text-xs font-medium text-slate-600 mb-1">
            Kelas
          </label>
          <select
            id="rep-class"
            value={classroomId}
            onChange={(e) => setClassroomId(e.target.value)}
            className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="">Semua Kelas</option>
            {classrooms.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="rep-status" className="block text-xs font-medium text-slate-600 mb-1">
            Filter Status
          </label>
          <select
            id="rep-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="">Semua Status</option>
            <option value="H">Pernah Hadir (H)</option>
            <option value="S">Pernah Sakit (S)</option>
            <option value="I">Pernah Izin (I)</option>
            <option value="A">Pernah Alpa (A)</option>
          </select>
        </div>

        <div className="sm:col-span-2 md:col-span-5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama siswa..."
              aria-label="Cari nama siswa"
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
          {error}
        </div>
      )}

      {/* Totals */}
      {recap && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <div className="bg-white rounded-2xl border border-surface-border p-3.5">
            <p className="text-xs text-slate-500">Hadir (H)</p>
            <p className="text-xl font-bold text-green-700 mt-0.5">{recap.totals.H}</p>
          </div>
          <div className="bg-white rounded-2xl border border-surface-border p-3.5">
            <p className="text-xs text-slate-500">Sakit (S)</p>
            <p className="text-xl font-bold text-amber-700 mt-0.5">{recap.totals.S}</p>
          </div>
          <div className="bg-white rounded-2xl border border-surface-border p-3.5">
            <p className="text-xs text-slate-500">Izin (I)</p>
            <p className="text-xl font-bold text-blue-700 mt-0.5">{recap.totals.I}</p>
          </div>
          <div className="bg-white rounded-2xl border border-surface-border p-3.5">
            <p className="text-xs text-slate-500">Alpa (A)</p>
            <p className="text-xl font-bold text-red-700 mt-0.5">{recap.totals.A}</p>
          </div>
          <div className="col-span-2 sm:col-span-1 bg-white rounded-2xl border border-surface-border p-3.5">
            <p className="text-xs text-slate-500">% Hadir</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">
              {recap.totals.attendance_pct !== null ? `${recap.totals.attendance_pct}%` : "-"}
            </p>
          </div>
        </div>
      )}

      {/* Table / Mobile List */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-surface-border p-8 text-center text-sm text-slate-500">
          Memuat rekap...
        </div>
      ) : !recap || recap.rows.length === 0 ? (
        <div className="bg-white rounded-2xl border border-surface-border p-8 text-center text-sm text-slate-500">
          Tidak ada data rekap untuk filter yang dipilih.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-surface-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs">
                <tr>
                  <th className="p-3">Nama Siswa</th>
                  <th className="p-3">Kelas</th>
                  <th className="p-3 text-center">H</th>
                  <th className="p-3 text-center">S</th>
                  <th className="p-3 text-center">I</th>
                  <th className="p-3 text-center">A</th>
                  <th className="p-3 text-right">% Hadir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recap.rows.map((r) => (
                  <tr key={r.student_id}>
                    <td className="p-3 font-medium text-slate-900">{r.student_name}</td>
                    <td className="p-3 text-slate-600 text-xs">{r.classroom_name}</td>
                    <td className="p-3 text-center font-semibold text-green-700">{r.H}</td>
                    <td className="p-3 text-center font-semibold text-amber-700">{r.S}</td>
                    <td className="p-3 text-center font-semibold text-blue-700">{r.I}</td>
                    <td className="p-3 text-center font-semibold text-red-700">{r.A}</td>
                    <td className="p-3 text-right">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${pctBadgeClass(r.band)}`}>
                        {r.attendance_pct !== null ? `${r.attendance_pct}%` : "-"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
