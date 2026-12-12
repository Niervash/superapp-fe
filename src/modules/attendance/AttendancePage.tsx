import { useEffect, useMemo, useState } from "react";
import { Calendar, CheckCheck, Save, Search } from "lucide-react";
import { apiRequest, ApiError, isNetworkError } from "../../lib/api";
import { getCachedData, setCachedData } from "../../lib/offlineDb";
import { useOfflineSync } from "../../lib/offlineSync";
import { AttendanceStatus, STATUS_META } from "../../components/StatusBadge";
import { useAuth } from "../auth/AuthContext";

interface Classroom {
  id: string;
  name: string;
  grade_level: number | null;
  academic_year: string;
  education_level_code: string | null;
  student_count: number;
}

interface AttendanceOptionsResponse {
  role: string;
  has_assignment: boolean;
  classrooms: Classroom[];
}

interface DailyStudent {
  student_id: string;
  student_name: string;
  status: AttendanceStatus | null;
  note: string | null;
  updated_at?: string | null;
}

interface DailyResponse {
  classroom_id: string;
  classroom_name: string;
  attendance_date: string;
  is_saved: boolean;
  students: DailyStudent[];
}

interface MonthlyDateSummary {
  attendance_date: string;
  H: number;
  S: number;
  I: number;
  A: number;
}

interface MonthlyResponse {
  dates: MonthlyDateSummary[];
}

function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function AttendancePage() {
  const [tab, setTab] = useState<"daily" | "monthly">("daily");
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [userRole, setUserRole] = useState<string>("");
  const [hasAssignment, setHasAssignment] = useState<boolean>(true);
  const [classroomId, setClassroomId] = useState("");
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [search, setSearch] = useState("");

  const [students, setStudents] = useState<DailyStudent[]>([]);
  const [draftStatuses, setDraftStatuses] = useState<Record<string, AttendanceStatus | null>>({});
  const [isSavedOnServer, setIsSavedOnServer] = useState(false);
  const [dirty, setDirty] = useState(false);

  const [monthlyDates, setMonthlyDates] = useState<MonthlyDateSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const { user } = useAuth();
  const { isOnline, queue, enqueueOfflineMutation } = useOfflineSync();
  const selectedYear = Number(selectedDate.slice(0, 4));
  const selectedMonth = Number(selectedDate.slice(5, 7));

  useEffect(() => {
    if (!user) return;
    let active = true;
    async function loadOpts() {
      try {
        if (!isOnline) throw new TypeError("Offline");
        const res = await apiRequest<AttendanceOptionsResponse>("/attendance/options");
        if (!active) return;
        await setCachedData(user!.id, "attendance:options", res);
        setUserRole(res.role);
        setHasAssignment(res.has_assignment);
        setClassrooms(res.classrooms);
        if (res.classrooms.length > 0) setClassroomId((prev) => prev || res.classrooms[0].id);
        else setClassroomId("");
      } catch (err) {
        if (!active) return;
        const cached = await getCachedData<AttendanceOptionsResponse>(user!.id, "attendance:options");
        if (cached) {
          setUserRole(cached.role);
          setHasAssignment(cached.has_assignment);
          setClassrooms(cached.classrooms);
          if (cached.classrooms.length > 0) setClassroomId((prev) => prev || cached.classrooms[0].id);
          else setClassroomId("");
        } else {
          setFeedback({
            type: "err",
            text: err instanceof Error ? err.message : "Gagal memuat daftar kelas.",
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadOpts();
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!classroomId || !user) return;
    let active = true;
    setLoading(true);
    setFeedback(null);
    const cacheKey = `attendance:daily:${classroomId}:${selectedDate}`;

    function applyDaily(data: DailyResponse, fromOfflineCache: boolean) {
      if (!active) return;
      setStudents(data.students);
      const initial: Record<string, AttendanceStatus | null> = {};
      data.students.forEach((s) => {
        initial[s.student_id] = s.status;
      });
      // Overlay any pending local mutations for this classroom + date
      const matchingQueued = queue.filter(
        (q) =>
          q.type === "attendance_batch" &&
          q.payload.classroom_id === classroomId &&
          q.payload.attendance_date === selectedDate
      );
      for (const mut of matchingQueued) {
        const recs = (mut.payload.records as Array<{ student_id: string; status: AttendanceStatus }>) || [];
        for (const r of recs) {
          initial[r.student_id] = r.status;
        }
      }
      setDraftStatuses(initial);
      setIsSavedOnServer(data.is_saved);
      setDirty(false);
      if (fromOfflineCache && matchingQueued.length > 0) {
        setFeedback({
          type: "ok",
          text: "Menampilkan data offline beserta perubahan lokal yang menunggu sinkronisasi.",
        });
      }
    }

    async function loadDaily() {
      try {
        if (!isOnline) throw new TypeError("Offline");
        const data = await apiRequest<DailyResponse>(
          `/attendance/daily?classroom_id=${classroomId}&date=${selectedDate}`
        );
        await setCachedData(user!.id, cacheKey, data);
        await setCachedData(
          user!.id,
          `students:roster:${classroomId}`,
          data.students.map((s) => ({
            student_id: s.student_id,
            student_name: s.student_name,
            classroom_id: classroomId,
            classroom_name: data.classroom_name,
          }))
        );
        applyDaily(data, false);
      } catch (err) {
        const cached = await getCachedData<DailyResponse>(user!.id, cacheKey);
        if (cached) {
          applyDaily(cached, true);
        } else {
          const roster = await getCachedData<
            Array<{ student_id: string; student_name: string }>
          >(user!.id, `students:roster:${classroomId}`);
          if (roster && roster.length > 0) {
            applyDaily(
              {
                classroom_id: classroomId,
                classroom_name: classrooms.find((c) => c.id === classroomId)?.name || "",
                attendance_date: selectedDate,
                is_saved: false,
                students: roster.map((r) => ({
                  student_id: r.student_id,
                  student_name: r.student_name,
                  status: null,
                  note: null,
                  updated_at: null,
                })),
              },
              true
            );
          } else {
            if (!active) return;
            setStudents([]);
            setDraftStatuses({});
            setFeedback({
              type: "err",
              text:
                !isOnline || isNetworkError(err)
                  ? "Data siswa kelas ini belum tersedia offline. Buka kelas ini sekali saat online atau klik 'Siapkan Data Offline'."
                  : err instanceof Error
                  ? err.message
                  : "Gagal memuat data absensi.",
            });
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDaily();
    return () => {
      active = false;
    };
  }, [classroomId, selectedDate, user, isOnline]);

  useEffect(() => {
    if (!classroomId || tab !== "monthly") return;
    apiRequest<MonthlyResponse>(
      `/attendance/monthly?classroom_id=${classroomId}&year=${selectedYear}&month=${selectedMonth}`
    )
      .then((data) => setMonthlyDates(data.dates))
      .catch(() => setMonthlyDates([]));
  }, [classroomId, tab, selectedYear, selectedMonth]);

  const counts = useMemo(() => {
    const c = { H: 0, S: 0, I: 0, A: 0, unmarked: 0 };
    students.forEach((s) => {
      const st = draftStatuses[s.student_id];
      if (st) c[st] += 1;
      else c.unmarked += 1;
    });
    return c;
  }, [students, draftStatuses]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) => s.student_name.toLowerCase().includes(q));
  }, [students, search]);

  function setStatus(studentId: string, status: AttendanceStatus) {
    setDraftStatuses((prev) => ({ ...prev, [studentId]: status }));
    setDirty(true);
    setFeedback(null);
  }

  function markAllPresent() {
    const next: Record<string, AttendanceStatus> = {};
    students.forEach((s) => {
      next[s.student_id] = "H";
    });
    setDraftStatuses(next);
    setDirty(true);
    setFeedback(null);
  }

  async function handleSave() {
    setConfirmOpen(false);
    setSaving(true);
    setFeedback(null);
    const records = students
      .filter((s) => draftStatuses[s.student_id] !== null && draftStatuses[s.student_id] !== undefined)
      .map((s) => ({
        student_id: s.student_id,
        status: draftStatuses[s.student_id] as AttendanceStatus,
        base_updated_at: s.updated_at ?? null,
      }));

    const clsName = classrooms.find((c) => c.id === classroomId)?.name || "Kelas";
    const batchPayload = {
      classroom_id: classroomId,
      attendance_date: selectedDate,
      records,
    };

    const updateLocalCache = async () => {
      if (!user) return;
      const cacheKey = `attendance:daily:${classroomId}:${selectedDate}`;
      const existing = await getCachedData<DailyResponse>(user.id, cacheKey);
      if (existing) {
        const statusMap = new Map(records.map((r) => [r.student_id, r.status]));
        const nextStudents = existing.students.map((st) => ({
          ...st,
          status: statusMap.get(st.student_id) ?? st.status,
        }));
        await setCachedData(user.id, cacheKey, { ...existing, students: nextStudents });
      }
    };

    try {
      if (!isOnline) {
        await enqueueOfflineMutation({
          type: "attendance_batch",
          label: `Absensi ${clsName} (${selectedDate})`,
          endpoint: "/attendance/batch",
          payload: batchPayload,
        });
        await updateLocalCache();
        setDirty(false);
        setFeedback({
          type: "ok",
          text: `Mode Offline: Absensi ${records.length} siswa disimpan ke antrean lokal dan akan disinkronkan saat koneksi kembali.`,
        });
        return;
      }

      await apiRequest("/attendance/batch", {
        method: "PUT",
        body: JSON.stringify(batchPayload),
      });
      await updateLocalCache();
      setDirty(false);
      setIsSavedOnServer(true);
      setFeedback({ type: "ok", text: `Absensi untuk ${records.length} siswa berhasil disimpan.` });
    } catch (err) {
      if (isNetworkError(err)) {
        await enqueueOfflineMutation({
          type: "attendance_batch",
          label: `Absensi ${clsName} (${selectedDate})`,
          endpoint: "/attendance/batch",
          payload: batchPayload,
        });
        await updateLocalCache();
        setDirty(false);
        setFeedback({
          type: "ok",
          text: `Koneksi terputus: Absensi ${records.length} siswa disimpan ke antrean lokal.`,
        });
      } else {
        setFeedback({
          type: "err",
          text: err instanceof ApiError ? err.message : "Gagal menyimpan absensi.",
        });
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Pencatatan Absensi</h1>
          <p className="text-sm text-slate-500">Pilih kelas dan tanggal, lalu tandai kehadiran siswa.</p>
        </div>
        <div className="inline-flex rounded-xl bg-slate-200/70 p-1 self-start">
          <button
            type="button"
            onClick={() => setTab("daily")}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
              tab === "daily" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
            }`}
          >
            Catat Tanggal
          </button>
          <button
            type="button"
            onClick={() => setTab("monthly")}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
              tab === "monthly" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
            }`}
          >
            Bulan Ini
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-surface-border p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label htmlFor="att-class" className="block text-xs font-medium text-slate-600 mb-1">
            Kelas
          </label>
          <select
            id="att-class"
            value={classroomId}
            onChange={(e) => setClassroomId(e.target.value)}
            className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
          >
            {classrooms.length === 0 && (
              <option value="">
                {userRole === "pengguna" && !hasAssignment ? "Belum ada kelas ditugaskan" : "Belum ada kelas"}
              </option>
            )}
            {classrooms.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.student_count} siswa)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="att-date" className="block text-xs font-medium text-slate-600 mb-1">
            Tanggal
          </label>
          <input
            id="att-date"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
          />
        </div>

        <div>
          <label htmlFor="att-search" className="block text-xs font-medium text-slate-600 mb-1">
            Cari Siswa
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="att-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ketik nama siswa..."
              className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>
        </div>
      </div>

      {userRole === "pengguna" && classrooms.length === 0 && !loading && (
        <div className="p-4 rounded-2xl border border-amber-200 bg-amber-50 text-amber-900 text-sm">
          Anda belum memiliki penugasan kelas aktif untuk absensi. Hubungi Admin untuk mengatur penugasan di menu{" "}
          <strong>Pengajaran</strong>.
        </div>
      )}

      {feedback && (
        <div
          role={feedback.type === "err" ? "alert" : "status"}
          className={`p-3 rounded-xl border text-sm ${
            feedback.type === "ok"
              ? "bg-green-50 border-green-200 text-green-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {tab === "monthly" ? (
        <div className="bg-white rounded-2xl border border-surface-border p-4">
          <h2 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-brand-600" />
            Pertemuan Tercatat Bulan {String(selectedMonth).padStart(2, "0")}/{selectedYear}
          </h2>
          {monthlyDates.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              Belum ada absensi tercatat pada bulan ini.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {monthlyDates.map((d) => (
                <div key={d.attendance_date} className="py-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-medium text-sm text-slate-900">{d.attendance_date}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      H: {d.H} · S: {d.S} · I: {d.I} · A: {d.A}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDate(d.attendance_date);
                      setTab("daily");
                    }}
                    className="min-h-[38px] px-3 rounded-lg border border-slate-200 text-xs font-medium text-brand-700 hover:bg-brand-50"
                  >
                    Buka / Koreksi
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Summary + Bulk Action Bar */}
          <div className="bg-white rounded-2xl border border-surface-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="px-2.5 py-1 rounded-lg bg-green-100 text-green-800">Hadir: {counts.H}</span>
              <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800">Sakit: {counts.S}</span>
              <span className="px-2.5 py-1 rounded-lg bg-blue-100 text-blue-800">Izin: {counts.I}</span>
              <span className="px-2.5 py-1 rounded-lg bg-red-100 text-red-800">Alpa: {counts.A}</span>
              {counts.unmarked > 0 && (
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                  Belum diisi: {counts.unmarked}
                </span>
              )}
              <span className="text-slate-500 font-normal ml-1">
                {dirty ? "• Perubahan belum disimpan" : isSavedOnServer ? "• Tersimpan" : "• Belum tercatat"}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={students.length === 0}
                onClick={markAllPresent}
                className="min-h-[42px] px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-sm font-medium text-slate-800 flex items-center gap-1.5"
              >
                <CheckCheck className="w-4 h-4 text-green-700" />
                <span>Tandai Semua Hadir</span>
              </button>
              <button
                type="button"
                disabled={students.length === 0 || counts.unmarked > 0 || saving}
                onClick={() => setConfirmOpen(true)}
                className="min-h-[42px] px-4 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? "Menyimpan..." : "Simpan"}</span>
              </button>
            </div>
          </div>

          {/* Student List */}
          {loading ? (
            <div className="bg-white rounded-2xl border border-surface-border p-8 text-center text-sm text-slate-500">
              Memuat daftar siswa...
            </div>
          ) : classrooms.length === 0 ? (
            <div className="bg-white rounded-2xl border border-surface-border p-8 text-center text-sm text-slate-500">
              Belum ada kelas. Minta admin untuk mengimpor data siswa di menu Data Siswa.
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="bg-white rounded-2xl border border-surface-border p-8 text-center text-sm text-slate-500">
              Tidak ada siswa yang sesuai pencarian.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredStudents.map((s, idx) => {
                const current = draftStatuses[s.student_id];
                return (
                  <div
                    key={s.student_id}
                    className="bg-white rounded-2xl border border-surface-border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <p className="font-medium text-slate-900 text-sm truncate">{s.student_name}</p>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 sm:flex sm:items-center">
                      {(["H", "S", "I", "A"] as AttendanceStatus[]).map((code) => {
                        const m = STATUS_META[code];
                        const active = current === code;
                        return (
                          <button
                            key={code}
                            type="button"
                            onClick={() => setStatus(s.student_id, code)}
                            aria-pressed={active}
                            className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
                              active
                                ? `${m.bg} ${m.text} ${m.border} ring-2 ring-offset-1 ring-slate-400`
                                : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                            }`}
                          >
                            {m.short} · {m.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Confirmation Modal */}
      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-lg space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Konfirmasi Simpan Absensi</h2>
            <p className="text-sm text-slate-600">
              Simpan absensi tanggal <strong>{selectedDate}</strong> dengan rincian:
            </p>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="p-2.5 rounded-xl bg-green-50 text-green-900">Hadir: <strong>{counts.H}</strong></div>
              <div className="p-2.5 rounded-xl bg-amber-50 text-amber-900">Sakit: <strong>{counts.S}</strong></div>
              <div className="p-2.5 rounded-xl bg-blue-50 text-blue-900">Izin: <strong>{counts.I}</strong></div>
              <div className="p-2.5 rounded-xl bg-red-50 text-red-900">Alpa: <strong>{counts.A}</strong></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-sm font-medium text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="min-h-[42px] px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold"
              >
                Ya, Simpan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
