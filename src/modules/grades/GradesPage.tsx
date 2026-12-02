import { useCallback, useEffect, useMemo, useState } from "react";
import { Award, BookOpen, Save, Search } from "lucide-react";
import { apiRequest, ApiError } from "../../lib/api";

interface SubjectOption {
  id: string;
  code: string | null;
  name: string;
  academic_years: string[];
}

interface ClassroomOption {
  id: string;
  name: string;
  grade_level: number | null;
  academic_year: string;
  student_count: number;
}

interface GradeOptionsResponse {
  role: string;
  has_assignment: boolean;
  academic_years: string[];
  subjects: SubjectOption[];
  classrooms: ClassroomOption[];
  subject_classrooms: Record<string, string[]>;
}

interface UhStudentRow {
  student_id: string;
  student_name: string;
  classroom_id: string;
  classroom_name: string;
  score: number | null;
}

interface UhGradesResponse {
  subject_id: string;
  subject_name: string;
  uh_number: number;
  filled_count: number;
  unfilled_count: number;
  students: UhStudentRow[];
}

interface AccumulationRow {
  student_id: string;
  student_name: string;
  classroom_id: string;
  classroom_name: string;
  uh1: number | null;
  uh2: number | null;
  uh3: number | null;
  uh4: number | null;
  uh5: number | null;
  uh6: number | null;
  filled_count: number;
  average: number | null;
}

interface AccumulationResponse {
  subject_id: string;
  subject_name: string;
  rows: AccumulationRow[];
}

const UH_NUMBERS = [1, 2, 3, 4, 5, 6] as const;

export function GradesPage() {
  const [tab, setTab] = useState<"uh" | "accumulation">("uh");
  const [uhNumber, setUhNumber] = useState<number>(1);
  const [academicYear, setAcademicYear] = useState("");
  const [options, setOptions] = useState<GradeOptionsResponse | null>(null);
  const [optionsLoading, setOptionsLoading] = useState(true);

  const [subjectId, setSubjectId] = useState("");
  const [classroomId, setClassroomId] = useState("");
  const [search, setSearch] = useState("");

  const [uhStudents, setUhStudents] = useState<UhStudentRow[]>([]);
  const [draftInputs, setDraftInputs] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);

  const [accRows, setAccRows] = useState<AccumulationRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadOptions = useCallback(async () => {
    setOptionsLoading(true);
    try {
      const params = new URLSearchParams();
      if (academicYear) params.set("academic_year", academicYear);
      const query = params.toString();
      const res = await apiRequest<GradeOptionsResponse>(`/grades/options${query ? `?${query}` : ""}`);
      setOptions(res);

      setSubjectId((prev) => {
        if (prev && res.subjects.some((s) => s.id === prev)) return prev;
        return res.subjects[0]?.id ?? "";
      });
    } catch (err) {
      setOptions(null);
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Gagal memuat daftar mata pelajaran dan kelas.",
      });
    } finally {
      setOptionsLoading(false);
    }
  }, [academicYear]);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  const availableClassrooms = useMemo(() => {
    if (!options) return [];
    if (options.role !== "pengguna" || !subjectId) return options.classrooms;
    const allowedIds = new Set(options.subject_classrooms[subjectId] ?? []);
    return options.classrooms.filter((c) => allowedIds.has(c.id));
  }, [options, subjectId]);

  useEffect(() => {
    if (classroomId && !availableClassrooms.some((c) => c.id === classroomId)) {
      setClassroomId("");
    }
  }, [classroomId, availableClassrooms]);

  const activeSubject = useMemo(
    () => options?.subjects.find((s) => s.id === subjectId) ?? null,
    [options, subjectId]
  );

  const loadUhGrades = useCallback(async () => {
    if (!subjectId) {
      setUhStudents([]);
      setDraftInputs({});
      setDirty(false);
      return;
    }
    setLoading(true);
    setFeedback(null);
    try {
      const params = new URLSearchParams({
        subject_id: subjectId,
        uh_number: String(uhNumber),
      });
      if (classroomId) params.set("classroom_id", classroomId);
      if (academicYear) params.set("academic_year", academicYear);
      if (search.trim()) params.set("q", search.trim());

      const res = await apiRequest<UhGradesResponse>(`/grades/uh?${params.toString()}`);
      setUhStudents(res.students);
      const initial: Record<string, string> = {};
      res.students.forEach((s) => {
        initial[s.student_id] = s.score !== null ? String(s.score) : "";
      });
      setDraftInputs(initial);
      setDirty(false);
    } catch (err) {
      setUhStudents([]);
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Gagal memuat nilai Ulangan Harian.",
      });
    } finally {
      setLoading(false);
    }
  }, [subjectId, uhNumber, classroomId, academicYear, search]);

  const loadAccumulation = useCallback(async () => {
    if (!subjectId) {
      setAccRows([]);
      return;
    }
    setLoading(true);
    setFeedback(null);
    try {
      const params = new URLSearchParams({ subject_id: subjectId });
      if (classroomId) params.set("classroom_id", classroomId);
      if (academicYear) params.set("academic_year", academicYear);
      if (search.trim()) params.set("q", search.trim());

      const res = await apiRequest<AccumulationResponse>(`/grades/accumulation?${params.toString()}`);
      setAccRows(res.rows);
    } catch (err) {
      setAccRows([]);
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Gagal memuat akumulasi nilai.",
      });
    } finally {
      setLoading(false);
    }
  }, [subjectId, classroomId, academicYear, search]);

  useEffect(() => {
    if (!subjectId) return;
    if (tab === "uh") loadUhGrades();
    else loadAccumulation();
  }, [tab, subjectId, loadUhGrades, loadAccumulation]);

  const validationErrors = useMemo(() => {
    const errs: Record<string, string> = {};
    uhStudents.forEach((s) => {
      const raw = (draftInputs[s.student_id] ?? "").trim();
      if (raw === "") return;
      if (!/^\d+$/.test(raw)) {
        errs[s.student_id] = "Harus bilangan bulat 0–100";
        return;
      }
      const num = Number(raw);
      if (num < 0 || num > 100) {
        errs[s.student_id] = "Rentang nilai 0–100";
      }
    });
    return errs;
  }, [uhStudents, draftInputs]);

  const hasValidationErrors = Object.keys(validationErrors).length > 0;

  const uhSummary = useMemo(() => {
    let filled = 0;
    uhStudents.forEach((s) => {
      if ((draftInputs[s.student_id] ?? "").trim() !== "") filled += 1;
    });
    return { filled, unfilled: uhStudents.length - filled };
  }, [uhStudents, draftInputs]);

  function handleScoreChange(studentId: string, value: string) {
    setDraftInputs((prev) => ({ ...prev, [studentId]: value }));
    setDirty(true);
    setFeedback(null);
  }

  async function handleSave() {
    if (!subjectId || hasValidationErrors || uhStudents.length === 0) return;
    setSaving(true);
    setFeedback(null);
    try {
      const records = uhStudents.map((s) => {
        const raw = (draftInputs[s.student_id] ?? "").trim();
        return {
          student_id: s.student_id,
          score: raw === "" ? null : Number(raw),
        };
      });

      await apiRequest("/grades/uh/batch", {
        method: "PUT",
        body: JSON.stringify({
          subject_id: subjectId,
          uh_number: uhNumber,
          records,
        }),
      });
      setDirty(false);
      const mapelLabel = activeSubject ? ` (${activeSubject.name})` : "";
      setFeedback({
        type: "ok",
        text: `Nilai UH ${uhNumber}${mapelLabel} untuk ${records.length} siswa berhasil disimpan.`,
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Gagal menyimpan nilai.",
      });
    } finally {
      setSaving(false);
    }
  }

  function renderAccCell(val: number | null) {
    if (val === null) {
      return <span className="text-xs text-slate-400 italic">Belum</span>;
    }
    return <span className="font-semibold text-slate-900">{val}</span>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Rekap Nilai</h1>
          <p className="text-sm text-slate-500">
            Catat nilai Ulangan Harian 1–6 per mata pelajaran dan lihat rata-rata akumulasinya.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-200/70 p-1 self-start">
          <button
            type="button"
            onClick={() => setTab("uh")}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
              tab === "uh" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
            }`}
          >
            Ulangan Harian 1–6
          </button>
          <button
            type="button"
            onClick={() => setTab("accumulation")}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
              tab === "accumulation" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
            }`}
          >
            Akumulasi
          </button>
        </div>
      </div>

      {optionsLoading ? (
        <div className="bg-white rounded-2xl border border-surface-border p-8 text-center text-sm text-slate-500">
          Memuat data mata pelajaran dan kelas...
        </div>
      ) : options && !options.has_assignment ? (
        <div className="bg-white rounded-2xl border border-surface-border p-8 text-center space-y-2">
          <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="font-semibold text-slate-900">Belum Ada Penugasan Mengajar</p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Anda belum memiliki penugasan mata pelajaran dan kelas yang aktif. Silakan hubungi Admin
            untuk mengatur penugasan di menu Manajemen Akademik.
          </p>
        </div>
      ) : options && options.subjects.length === 0 ? (
        <div className="bg-white rounded-2xl border border-surface-border p-8 text-center space-y-2">
          <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="font-semibold text-slate-900">Belum Ada Mata Pelajaran Aktif</p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Tambahkan mata pelajaran aktif di menu Manajemen Akademik sebelum mencatat nilai.
          </p>
        </div>
      ) : (
        <>
          {/* Quick Subject Switcher when 2+ subjects */}
          {options && options.subjects.length >= 2 && (
            <div className="bg-white rounded-2xl border border-surface-border p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-brand-600" />
                  <span>Pilih Mata Pelajaran yang Dikelola</span>
                </span>
                <span className="text-xs text-slate-400">{options.subjects.length} mapel</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {options.subjects.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSubjectId(s.id)}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
                      subjectId === s.id
                        ? "bg-brand-600 text-white border-brand-600"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {s.code ? `${s.code} — ` : ""}
                    {s.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Filters */}
          <div className="bg-white rounded-2xl border border-surface-border p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="gr-subject" className="block text-xs font-medium text-slate-600 mb-1">
                Mata Pelajaran
              </label>
              <select
                id="gr-subject"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {options?.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code ? `[${s.code}] ` : ""}
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="gr-year" className="block text-xs font-medium text-slate-600 mb-1">
                Tahun Ajaran
              </label>
              <select
                id="gr-year"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="">Semua Tahun Ajaran</option>
                {options?.academic_years.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="gr-class" className="block text-xs font-medium text-slate-600 mb-1">
                Kelas
              </label>
              <select
                id="gr-class"
                value={classroomId}
                onChange={(e) => setClassroomId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="">Semua Kelas ({availableClassrooms.length})</option>
                {availableClassrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.student_count} siswa)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="gr-search" className="block text-xs font-medium text-slate-600 mb-1">
                Cari Siswa
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="gr-search"
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Ketik nama siswa..."
                  className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>
          </div>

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

          {tab === "uh" ? (
            <>
              {/* UH 1-6 selector + Save Bar */}
              <div className="bg-white rounded-2xl border border-surface-border p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {UH_NUMBERS.map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setUhNumber(n)}
                        className={`min-h-[40px] px-3.5 rounded-xl text-sm font-semibold border transition-colors ${
                          uhNumber === n
                            ? "bg-brand-600 text-white border-brand-600"
                            : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        UH {n}
                      </button>
                    ))}
                  </div>
                  {activeSubject && (
                    <span className="px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 text-xs font-semibold">
                      Mapel: {activeSubject.name}
                    </span>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-2.5 py-1 rounded-lg bg-green-100 text-green-800 font-semibold">
                      Terisi: {uhSummary.filled}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold">
                      Belum diisi: {uhSummary.unfilled}
                    </span>
                    <span className="text-slate-500">
                      {dirty ? "• Perubahan belum disimpan" : "• Tersimpan"}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={!subjectId || loading || saving || hasValidationErrors || uhStudents.length === 0}
                    onClick={handleSave}
                    className="min-h-[42px] px-4 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-1.5 self-start sm:self-auto"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? "Menyimpan..." : `Simpan UH ${uhNumber}`}</span>
                  </button>
                </div>
              </div>

              {loading ? (
                <div className="bg-white rounded-2xl border border-surface-border p-8 text-center text-sm text-slate-500">
                  Memuat daftar siswa...
                </div>
              ) : uhStudents.length === 0 ? (
                <div className="bg-white rounded-2xl border border-surface-border p-8 text-center text-sm text-slate-500">
                  Tidak ada siswa yang sesuai filter.
                </div>
              ) : (
                <div className="space-y-2">
                  {uhStudents.map((s, idx) => {
                    const rawVal = draftInputs[s.student_id] ?? "";
                    const errText = validationErrors[s.student_id];
                    const isUnfilled = rawVal.trim() === "";
                    return (
                      <div
                        key={s.student_id}
                        className="bg-white rounded-2xl border border-surface-border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 text-sm truncate">{s.student_name}</p>
                            <p className="text-xs text-slate-500">{s.classroom_name}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 sm:justify-end">
                          <div className="w-full sm:w-36">
                            <input
                              type="number"
                              inputMode="numeric"
                              min={0}
                              max={100}
                              step={1}
                              aria-label={`Nilai UH ${uhNumber} untuk ${s.student_name}`}
                              value={rawVal}
                              onChange={(e) => handleScoreChange(s.student_id, e.target.value)}
                              placeholder="Belum diisi"
                              className={`w-full min-h-[44px] px-3 rounded-xl border text-sm text-right font-semibold ${
                                errText
                                  ? "border-red-400 bg-red-50 text-red-900"
                                  : isUnfilled
                                  ? "border-dashed border-slate-300 bg-slate-50 text-slate-600"
                                  : "border-slate-300 bg-white text-slate-900"
                              }`}
                            />
                            {errText && <p className="text-[11px] text-red-600 mt-1">{errText}</p>}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            /* Akumulasi Tab */
            <div className="bg-white rounded-2xl border border-surface-border overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Award className="w-4 h-4 text-brand-600" />
                  <span>
                    Akumulasi Nilai UH 1–6{activeSubject ? ` — ${activeSubject.name}` : ""}
                  </span>
                </h2>
                <span className="text-xs text-slate-500">{accRows.length} siswa</span>
              </div>

              {loading ? (
                <p className="p-8 text-center text-sm text-slate-500">Memuat akumulasi nilai...</p>
              ) : accRows.length === 0 ? (
                <p className="p-8 text-center text-sm text-slate-500">Tidak ada data siswa yang cocok.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-slate-600 text-xs">
                      <tr>
                        <th className="p-3">Nama Siswa</th>
                        <th className="p-3">Kelas</th>
                        <th className="p-3 text-center">UH 1</th>
                        <th className="p-3 text-center">UH 2</th>
                        <th className="p-3 text-center">UH 3</th>
                        <th className="p-3 text-center">UH 4</th>
                        <th className="p-3 text-center">UH 5</th>
                        <th className="p-3 text-center">UH 6</th>
                        <th className="p-3 text-center">Terisi</th>
                        <th className="p-3 text-right">Rata-rata</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {accRows.map((r) => (
                        <tr key={r.student_id}>
                          <td className="p-3 font-medium text-slate-900">{r.student_name}</td>
                          <td className="p-3 text-slate-600 text-xs">{r.classroom_name}</td>
                          <td className="p-3 text-center">{renderAccCell(r.uh1)}</td>
                          <td className="p-3 text-center">{renderAccCell(r.uh2)}</td>
                          <td className="p-3 text-center">{renderAccCell(r.uh3)}</td>
                          <td className="p-3 text-center">{renderAccCell(r.uh4)}</td>
                          <td className="p-3 text-center">{renderAccCell(r.uh5)}</td>
                          <td className="p-3 text-center">{renderAccCell(r.uh6)}</td>
                          <td className="p-3 text-center text-xs text-slate-600">{r.filled_count}/6</td>
                          <td className="p-3 text-right">
                            {r.average !== null ? (
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-brand-50 text-brand-700">
                                {r.average}
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400 italic">Belum ada</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
