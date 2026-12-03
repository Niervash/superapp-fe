import { useCallback, useEffect, useMemo, useState } from "react";
import { Award, BookOpen, Save, Search, Settings2 } from "lucide-react";
import { apiRequest, ApiError } from "../../lib/api";

type AssessmentType = "UH" | "UTS" | "UAS";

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

interface SubjectAssessmentConfig {
  subject_id: string;
  subject_name: string;
  academic_year: string;
  semester: number;
  uh_count: number;
  uh_weight: number | null;
  uts_weight: number | null;
  uas_weight: number | null;
  is_configured: boolean;
  can_edit: boolean;
  updated_at: string | null;
}

interface AssessmentStudentRow {
  student_id: string;
  student_name: string;
  classroom_id: string;
  classroom_name: string;
  score: number | null;
}

interface AssessmentGradesResponse {
  subject_id: string;
  subject_name: string;
  academic_year: string;
  semester: number;
  assessment_type: AssessmentType;
  uh_number: number | null;
  uh_count: number;
  filled_count: number;
  unfilled_count: number;
  students: AssessmentStudentRow[];
}

interface AccumulationRow {
  student_id: string;
  student_name: string;
  classroom_id: string;
  classroom_name: string;
  uh_scores: Record<string, number | null>;
  uh_filled_count: number;
  uh_average: number | null;
  uts_score: number | null;
  uas_score: number | null;
  final_score: number | null;
}

interface AccumulationResponse {
  subject_id: string;
  subject_name: string;
  academic_year: string;
  semester: number;
  uh_count: number;
  uh_weight: number | null;
  uts_weight: number | null;
  uas_weight: number | null;
  rows: AccumulationRow[];
}

const DEFAULT_ACADEMIC_YEAR = "2026/2027";
const DEFAULT_UH_COUNT = 6;

export function GradesPage() {
  const [tab, setTab] = useState<"input" | "accumulation">("input");
  const [assessmentType, setAssessmentType] = useState<AssessmentType>("UH");
  const [uhNumber, setUhNumber] = useState<number>(1);
  const [semester, setSemester] = useState<1 | 2>(1);
  const [academicYear, setAcademicYear] = useState<string>("");

  const [options, setOptions] = useState<GradeOptionsResponse | null>(null);
  const [optionsLoading, setOptionsLoading] = useState(true);

  const [subjectId, setSubjectId] = useState("");
  const [classroomId, setClassroomId] = useState("");
  const [search, setSearch] = useState("");

  const [config, setConfig] = useState<SubjectAssessmentConfig | null>(null);
  const [configOpen, setConfigOpen] = useState(false);
  const [cfgUhCount, setCfgUhCount] = useState("6");
  const [cfgUhWeight, setCfgUhWeight] = useState("");
  const [cfgUtsWeight, setCfgUtsWeight] = useState("");
  const [cfgUasWeight, setCfgUasWeight] = useState("");
  const [savingConfig, setSavingConfig] = useState(false);

  const [students, setStudents] = useState<AssessmentStudentRow[]>([]);
  const [draftInputs, setDraftInputs] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);

  const [accData, setAccData] = useState<AccumulationResponse | null>(null);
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

      setAcademicYear((prev) => {
        if (prev) return prev;
        return res.academic_years[0] ?? DEFAULT_ACADEMIC_YEAR;
      });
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

  const effectiveYear = academicYear || options?.academic_years[0] || DEFAULT_ACADEMIC_YEAR;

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

  const loadConfig = useCallback(async () => {
    if (!subjectId) {
      setConfig(null);
      return;
    }
    try {
      const params = new URLSearchParams({
        subject_id: subjectId,
        academic_year: effectiveYear,
        semester: String(semester),
      });
      const res = await apiRequest<SubjectAssessmentConfig>(`/grades/config?${params.toString()}`);
      setConfig(res);
      setCfgUhCount(String(res.uh_count));
      setCfgUhWeight(res.uh_weight !== null ? String(res.uh_weight) : "");
      setCfgUtsWeight(res.uts_weight !== null ? String(res.uts_weight) : "");
      setCfgUasWeight(res.uas_weight !== null ? String(res.uas_weight) : "");
      setUhNumber((prev) => (prev > res.uh_count ? res.uh_count : prev));
    } catch {
      setConfig(null);
    }
  }, [subjectId, effectiveYear, semester]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const uhCount = config?.uh_count ?? DEFAULT_UH_COUNT;
  const uhNumbers = useMemo(() => Array.from({ length: uhCount }, (_, i) => i + 1), [uhCount]);

  const loadAssessmentGrades = useCallback(async () => {
    if (!subjectId) {
      setStudents([]);
      setDraftInputs({});
      setDirty(false);
      return;
    }
    setLoading(true);
    setFeedback(null);
    try {
      const targetUh = assessmentType === "UH" ? Math.min(uhNumber, uhCount) : null;
      const params = new URLSearchParams({
        subject_id: subjectId,
        academic_year: effectiveYear,
        semester: String(semester),
        assessment_type: assessmentType,
      });
      if (targetUh !== null) params.set("uh_number", String(targetUh));
      if (classroomId) params.set("classroom_id", classroomId);
      if (search.trim()) params.set("q", search.trim());

      const res = await apiRequest<AssessmentGradesResponse>(`/grades/assessment?${params.toString()}`);
      setStudents(res.students);
      const initial: Record<string, string> = {};
      res.students.forEach((s) => {
        initial[s.student_id] = s.score !== null ? String(s.score) : "";
      });
      setDraftInputs(initial);
      setDirty(false);
    } catch (err) {
      setStudents([]);
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Gagal memuat nilai.",
      });
    } finally {
      setLoading(false);
    }
  }, [subjectId, effectiveYear, semester, assessmentType, uhNumber, uhCount, classroomId, search]);

  const loadAccumulation = useCallback(async () => {
    if (!subjectId) {
      setAccData(null);
      return;
    }
    setLoading(true);
    setFeedback(null);
    try {
      const params = new URLSearchParams({
        subject_id: subjectId,
        academic_year: effectiveYear,
        semester: String(semester),
      });
      if (classroomId) params.set("classroom_id", classroomId);
      if (search.trim()) params.set("q", search.trim());

      const res = await apiRequest<AccumulationResponse>(`/grades/accumulation?${params.toString()}`);
      setAccData(res);
    } catch (err) {
      setAccData(null);
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Gagal memuat rekap nilai.",
      });
    } finally {
      setLoading(false);
    }
  }, [subjectId, effectiveYear, semester, classroomId, search]);

  useEffect(() => {
    if (!subjectId) return;
    if (tab === "input") loadAssessmentGrades();
    else loadAccumulation();
  }, [tab, subjectId, loadAssessmentGrades, loadAccumulation]);

  const validationErrors = useMemo(() => {
    const errs: Record<string, string> = {};
    students.forEach((s) => {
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
  }, [students, draftInputs]);

  const hasValidationErrors = Object.keys(validationErrors).length > 0;

  const inputSummary = useMemo(() => {
    let filled = 0;
    students.forEach((s) => {
      if ((draftInputs[s.student_id] ?? "").trim() !== "") filled += 1;
    });
    return { filled, unfilled: students.length - filled };
  }, [students, draftInputs]);

  function handleScoreChange(studentId: string, value: string) {
    setDraftInputs((prev) => ({ ...prev, [studentId]: value }));
    setDirty(true);
    setFeedback(null);
  }

  const assessmentLabel =
    assessmentType === "UH" ? `UH ${Math.min(uhNumber, uhCount)}` : assessmentType;

  async function handleSave() {
    if (!subjectId || hasValidationErrors || students.length === 0) return;
    setSaving(true);
    setFeedback(null);
    try {
      const records = students.map((s) => {
        const raw = (draftInputs[s.student_id] ?? "").trim();
        return {
          student_id: s.student_id,
          score: raw === "" ? null : Number(raw),
        };
      });

      await apiRequest("/grades/assessment/batch", {
        method: "PUT",
        body: JSON.stringify({
          subject_id: subjectId,
          academic_year: effectiveYear,
          semester,
          assessment_type: assessmentType,
          uh_number: assessmentType === "UH" ? Math.min(uhNumber, uhCount) : null,
          records,
        }),
      });
      setDirty(false);
      const mapelLabel = activeSubject ? ` (${activeSubject.name})` : "";
      setFeedback({
        type: "ok",
        text: `Nilai ${assessmentLabel} Semester ${semester}${mapelLabel} untuk ${records.length} siswa berhasil disimpan.`,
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

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!subjectId) return;

    const parsedUh = Number(cfgUhCount);
    if (!Number.isInteger(parsedUh) || parsedUh < 1 || parsedUh > 20) {
      setFeedback({ type: "err", text: "Jumlah Ulangan Harian harus bilangan bulat antara 1 dan 20." });
      return;
    }

    const wRaw = [cfgUhWeight.trim(), cfgUtsWeight.trim(), cfgUasWeight.trim()];
    const allEmpty = wRaw.every((v) => v === "");
    const anyEmpty = wRaw.some((v) => v === "");
    if (!allEmpty && anyEmpty) {
      setFeedback({ type: "err", text: "Bobot UH, UTS, dan UAS harus diisi semua atau dikosongkan semua." });
      return;
    }

    let uhW: number | null = null;
    let utsW: number | null = null;
    let uasW: number | null = null;
    if (!allEmpty) {
      uhW = Number(wRaw[0]);
      utsW = Number(wRaw[1]);
      uasW = Number(wRaw[2]);
      if (
        !Number.isInteger(uhW) ||
        !Number.isInteger(utsW) ||
        !Number.isInteger(uasW) ||
        uhW < 0 ||
        utsW < 0 ||
        uasW < 0 ||
        uhW + utsW + uasW !== 100
      ) {
        setFeedback({ type: "err", text: "Total bobot UH + UTS + UAS harus tepat 100%." });
        return;
      }
    }

    setSavingConfig(true);
    setFeedback(null);
    try {
      const updated = await apiRequest<SubjectAssessmentConfig>("/grades/config", {
        method: "PUT",
        body: JSON.stringify({
          subject_id: subjectId,
          academic_year: effectiveYear,
          semester,
          uh_count: parsedUh,
          uh_weight: uhW,
          uts_weight: utsW,
          uas_weight: uasW,
        }),
      });
      setConfig(updated);
      setUhNumber((prev) => (prev > updated.uh_count ? updated.uh_count : prev));
      setConfigOpen(false);
      setFeedback({
        type: "ok",
        text: `Pengaturan ${updated.subject_name} (Semester ${semester}, TA ${effectiveYear}) disimpan: ${updated.uh_count} UH. Nilai lama tetap tersimpan.`,
      });
      if (tab === "accumulation") loadAccumulation();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Gagal menyimpan pengaturan penilaian.",
      });
    } finally {
      setSavingConfig(false);
    }
  }

  function renderAccCell(val: number | null | undefined) {
    if (val === null || val === undefined) {
      return <span className="text-xs text-slate-400 italic">-</span>;
    }
    return <span className="font-semibold text-slate-900">{val}</span>;
  }

  const accUhNumbers = useMemo(
    () => Array.from({ length: accData?.uh_count ?? uhCount }, (_, i) => i + 1),
    [accData?.uh_count, uhCount]
  );

  const hasWeights =
    accData?.uh_weight !== null &&
    accData?.uh_weight !== undefined &&
    accData?.uts_weight !== null &&
    accData?.uts_weight !== undefined &&
    accData?.uas_weight !== null &&
    accData?.uas_weight !== undefined;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Rekap Nilai</h1>
          <p className="text-sm text-slate-500">
            Kelola nilai Ulangan Harian, UTS, dan UAS per mata pelajaran untuk Semester 1 &amp; 2.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-200/70 p-1 self-start">
          <button
            type="button"
            onClick={() => setTab("input")}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
              tab === "input" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
            }`}
          >
            Input Nilai
          </button>
          <button
            type="button"
            onClick={() => setTab("accumulation")}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
              tab === "accumulation" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
            }`}
          >
            Rekap Nilai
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
            untuk mengatur penugasan di menu Pengajaran.
          </p>
        </div>
      ) : options && options.subjects.length === 0 ? (
        <div className="bg-white rounded-2xl border border-surface-border p-8 text-center space-y-2">
          <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="font-semibold text-slate-900">Belum Ada Mata Pelajaran Aktif</p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Tambahkan mata pelajaran aktif di menu Pengajaran sebelum mencatat nilai.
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
          <div className="bg-white rounded-2xl border border-surface-border p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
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
                value={effectiveYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {(options?.academic_years.length ? options.academic_years : [DEFAULT_ACADEMIC_YEAR]).map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="gr-semester" className="block text-xs font-medium text-slate-600 mb-1">
                Semester
              </label>
              <select
                id="gr-semester"
                value={semester}
                onChange={(e) => setSemester(Number(e.target.value) as 1 | 2)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value={1}>Semester 1</option>
                <option value={2}>Semester 2</option>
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

          {/* Subject Assessment Config Bar */}
          {config && (
            <div className="bg-white rounded-2xl border border-surface-border p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-semibold">
                    Jumlah UH: {config.uh_count}
                  </span>
                  {config.uh_weight !== null && config.uts_weight !== null && config.uas_weight !== null ? (
                    <span className="px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 font-semibold">
                      Bobot: UH {config.uh_weight}% • UTS {config.uts_weight}% • UAS {config.uas_weight}%
                    </span>
                  ) : (
                    <span className="text-slate-500">Bobot nilai akhir belum diatur (opsional)</span>
                  )}
                </div>
                {config.can_edit && (
                  <button
                    type="button"
                    onClick={() => setConfigOpen((v) => !v)}
                    className="min-h-[36px] px-3 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5"
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                    <span>{configOpen ? "Tutup Pengaturan" : "Atur Jumlah UH"}</span>
                  </button>
                )}
              </div>

              {configOpen && config.can_edit && (
                <form
                  onSubmit={handleSaveConfig}
                  className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
                >
                  <div>
                    <label htmlFor="cfg-uh-count" className="block text-xs font-medium text-slate-600 mb-1">
                      Jumlah UH (1–20)
                    </label>
                    <input
                      id="cfg-uh-count"
                      type="number"
                      min={1}
                      max={20}
                      value={cfgUhCount}
                      onChange={(e) => setCfgUhCount(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="cfg-uh-w" className="block text-xs font-medium text-slate-600 mb-1">
                      Bobot UH (%)
                    </label>
                    <input
                      id="cfg-uh-w"
                      type="number"
                      min={0}
                      max={100}
                      value={cfgUhWeight}
                      onChange={(e) => setCfgUhWeight(e.target.value)}
                      placeholder="Opsional"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="cfg-uts-w" className="block text-xs font-medium text-slate-600 mb-1">
                      Bobot UTS (%)
                    </label>
                    <input
                      id="cfg-uts-w"
                      type="number"
                      min={0}
                      max={100}
                      value={cfgUtsWeight}
                      onChange={(e) => setCfgUtsWeight(e.target.value)}
                      placeholder="Opsional"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="cfg-uas-w" className="block text-xs font-medium text-slate-600 mb-1">
                      Bobot UAS (%)
                    </label>
                    <input
                      id="cfg-uas-w"
                      type="number"
                      min={0}
                      max={100}
                      value={cfgUasWeight}
                      onChange={(e) => setCfgUasWeight(e.target.value)}
                      placeholder="Opsional"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingConfig}
                    className="min-h-[40px] px-4 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-semibold"
                  >
                    {savingConfig ? "Menyimpan..." : "Simpan Pengaturan"}
                  </button>
                  <p className="sm:col-span-5 text-[11px] text-slate-500">
                    Catatan: Mengurangi jumlah UH hanya menyesuaikan tampilan penilaian; nilai UH lama tetap
                    tersimpan aman di database.
                  </p>
                </form>
              )}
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

          {tab === "input" ? (
            <>
              {/* UH 1..N, UTS, UAS selector + Save Bar */}
              <div className="bg-white rounded-2xl border border-surface-border p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {uhNumbers.map((n) => (
                      <button
                        key={`uh-${n}`}
                        type="button"
                        onClick={() => {
                          setAssessmentType("UH");
                          setUhNumber(n);
                        }}
                        className={`min-h-[40px] px-3.5 rounded-xl text-sm font-semibold border transition-colors ${
                          assessmentType === "UH" && uhNumber === n
                            ? "bg-brand-600 text-white border-brand-600"
                            : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        UH {n}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setAssessmentType("UTS")}
                      className={`min-h-[40px] px-3.5 rounded-xl text-sm font-semibold border transition-colors ${
                        assessmentType === "UTS"
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100"
                      }`}
                    >
                      UTS
                    </button>
                    <button
                      type="button"
                      onClick={() => setAssessmentType("UAS")}
                      className={`min-h-[40px] px-3.5 rounded-xl text-sm font-semibold border transition-colors ${
                        assessmentType === "UAS"
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100"
                      }`}
                    >
                      UAS
                    </button>
                  </div>
                  {activeSubject && (
                    <span className="px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 text-xs font-semibold">
                      {activeSubject.name} • Sem {semester} ({effectiveYear})
                    </span>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-2.5 py-1 rounded-lg bg-green-100 text-green-800 font-semibold">
                      Terisi: {inputSummary.filled}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold">
                      Belum diisi: {inputSummary.unfilled}
                    </span>
                    <span className="text-slate-500">
                      {dirty ? "• Perubahan belum disimpan" : "• Tersimpan"}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={!subjectId || loading || saving || hasValidationErrors || students.length === 0}
                    onClick={handleSave}
                    className="min-h-[42px] px-4 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-1.5 self-start sm:self-auto"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? "Menyimpan..." : `Simpan ${assessmentLabel}`}</span>
                  </button>
                </div>
              </div>

              {loading ? (
                <div className="bg-white rounded-2xl border border-surface-border p-8 text-center text-sm text-slate-500">
                  Memuat daftar siswa...
                </div>
              ) : students.length === 0 ? (
                <div className="bg-white rounded-2xl border border-surface-border p-8 text-center text-sm text-slate-500">
                  Tidak ada siswa yang sesuai filter.
                </div>
              ) : (
                <div className="space-y-2">
                  {students.map((s, idx) => {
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
                              aria-label={`Nilai ${assessmentLabel} untuk ${s.student_name}`}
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
            /* Rekap Nilai Tab */
            <div className="bg-white rounded-2xl border border-surface-border overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Award className="w-4 h-4 text-brand-600" />
                  <span>
                    Rekap Nilai{activeSubject ? ` — ${activeSubject.name}` : ""} (Semester {semester}, TA{" "}
                    {effectiveYear})
                  </span>
                </h2>
                <span className="text-xs text-slate-500">{accData?.rows.length ?? 0} siswa</span>
              </div>

              {loading ? (
                <p className="p-8 text-center text-sm text-slate-500">Memuat rekap nilai...</p>
              ) : !accData || accData.rows.length === 0 ? (
                <p className="p-8 text-center text-sm text-slate-500">Tidak ada data siswa yang cocok.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-slate-600 text-xs">
                      <tr>
                        <th className="p-3">Nama Siswa</th>
                        <th className="p-3">Kelas</th>
                        {accUhNumbers.map((n) => (
                          <th key={`th-uh-${n}`} className="p-3 text-center">
                            UH {n}
                          </th>
                        ))}
                        <th className="p-3 text-center">Terisi</th>
                        <th className="p-3 text-right">Rata-rata UH</th>
                        <th className="p-3 text-center">UTS</th>
                        <th className="p-3 text-center">UAS</th>
                        {hasWeights && <th className="p-3 text-right">Nilai Akhir</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {accData.rows.map((r) => (
                        <tr key={r.student_id}>
                          <td className="p-3 font-medium text-slate-900 whitespace-nowrap">{r.student_name}</td>
                          <td className="p-3 text-slate-600 text-xs whitespace-nowrap">{r.classroom_name}</td>
                          {accUhNumbers.map((n) => (
                            <td key={`td-${r.student_id}-${n}`} className="p-3 text-center">
                              {renderAccCell(r.uh_scores[String(n)])}
                            </td>
                          ))}
                          <td className="p-3 text-center text-xs text-slate-600">
                            {r.uh_filled_count}/{accData.uh_count}
                          </td>
                          <td className="p-3 text-right">
                            {r.uh_average !== null ? (
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-brand-50 text-brand-700">
                                {r.uh_average}
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400 italic">-</span>
                            )}
                          </td>
                          <td className="p-3 text-center">{renderAccCell(r.uts_score)}</td>
                          <td className="p-3 text-center">{renderAccCell(r.uas_score)}</td>
                          {hasWeights && (
                            <td className="p-3 text-right">
                              {r.final_score !== null ? (
                                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700">
                                  {r.final_score}
                                </span>
                              ) : (
                                <span className="text-xs text-slate-400 italic">-</span>
                              )}
                            </td>
                          )}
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
