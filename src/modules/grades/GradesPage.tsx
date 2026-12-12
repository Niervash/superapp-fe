import { useCallback, useEffect, useMemo, useState } from "react";
import { Award, BookOpen, Save, Search, Settings2 } from "lucide-react";
import { apiRequest, ApiError, isNetworkError } from "../../lib/api";
import { getCachedData, setCachedData } from "../../lib/offlineDb";
import { useOfflineSync } from "../../lib/offlineSync";
import { useAuth } from "../auth/AuthContext";

type AssessmentType = "UH" | "UTS" | "UAS" | "UAS_PRACTICE" | "PUNCTUALITY";
type GradeTab = "input" | "formative" | "accumulation";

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
  unit_count: number;
  uas_practice_enabled: boolean;
  uh_weight: number | null;
  formative_weight: number | null;
  uts_weight: number | null;
  uas_weight: number | null;
  punctuality_weight: number | null;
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
  updated_at?: string | null;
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

interface UnitConfigItem {
  unit_number: number;
  formative_count: number;
  is_configured: boolean;
  updated_at: string | null;
}

interface FormativeConfigResponse {
  subject_id: string;
  subject_name: string;
  academic_year: string;
  semester: number;
  unit_count: number;
  units: UnitConfigItem[];
  can_edit: boolean;
}

interface FormativeStudentRow {
  student_id: string;
  student_name: string;
  classroom_id: string;
  classroom_name: string;
  scores: Record<string, number | null>;
  updated_at_map?: Record<string, string | null>;
  filled_count: number;
  unit_average: number | null;
}

interface FormativeGradesResponse {
  subject_id: string;
  subject_name: string;
  academic_year: string;
  semester: number;
  unit_number: number;
  unit_count: number;
  formative_count: number;
  students: FormativeStudentRow[];
}

interface AccumulationRow {
  student_id: string;
  student_name: string;
  classroom_id: string;
  classroom_name: string;
  uh_scores: Record<string, number | null>;
  uh_filled_count: number;
  uh_average: number | null;
  unit_averages: Record<string, number | null>;
  formative_average: number | null;
  uts_score: number | null;
  uas_written_score: number | null;
  uas_practice_score: number | null;
  uas_score: number | null;
  punctuality_score: number | null;
  final_score: number | null;
}

interface AccumulationResponse {
  subject_id: string;
  subject_name: string;
  academic_year: string;
  semester: number;
  uh_count: number;
  unit_count: number;
  uas_practice_enabled: boolean;
  uh_weight: number | null;
  formative_weight: number | null;
  uts_weight: number | null;
  uas_weight: number | null;
  punctuality_weight: number | null;
  rows: AccumulationRow[];
}

const DEFAULT_ACADEMIC_YEAR = "2026/2027";
const DEFAULT_UH_COUNT = 6;
const DEFAULT_UNIT_COUNT = 4;
const DEFAULT_FORMATIVE_COUNT = 4;

export function GradesPage() {
  const { user } = useAuth();
  const { isOnline, queue, enqueueOfflineMutation } = useOfflineSync();
  const [tab, setTab] = useState<GradeTab>("input");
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
  const [cfgUnitCount, setCfgUnitCount] = useState("4");
  const [cfgUasPracticeEnabled, setCfgUasPracticeEnabled] = useState(false);
  const [cfgUhWeight, setCfgUhWeight] = useState("");
  const [cfgFormativeWeight, setCfgFormativeWeight] = useState("");
  const [cfgUtsWeight, setCfgUtsWeight] = useState("");
  const [cfgUasWeight, setCfgUasWeight] = useState("");
  const [cfgPunctualityWeight, setCfgPunctualityWeight] = useState("");
  const [savingConfig, setSavingConfig] = useState(false);

  const [students, setStudents] = useState<AssessmentStudentRow[]>([]);
  const [draftInputs, setDraftInputs] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);

  // Formative state
  const [unitNumber, setUnitNumber] = useState<number>(1);
  const [formativeConfig, setFormativeConfig] = useState<FormativeConfigResponse | null>(null);
  const [formativeConfigOpen, setFormativeConfigOpen] = useState(false);
  const [cfgFmtUnitCount, setCfgFmtUnitCount] = useState("4");
  const [cfgFmtCount, setCfgFmtCount] = useState("4");
  const [savingFmtConfig, setSavingFmtConfig] = useState(false);
  const [formativeData, setFormativeData] = useState<FormativeGradesResponse | null>(null);
  const [formativeDrafts, setFormativeDrafts] = useState<Record<string, Record<string, string>>>({});
  const [formativeDirty, setFormativeDirty] = useState(false);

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
      if (!isOnline) throw new TypeError("Offline");
      const res = await apiRequest<GradeOptionsResponse>(`/grades/options${query ? `?${query}` : ""}`);
      if (user) await setCachedData(user.id, "grades:options", res);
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
      const cached = user ? await getCachedData<GradeOptionsResponse>(user.id, "grades:options") : null;
      if (cached) {
        setOptions(cached);
        setAcademicYear((prev) => prev || cached.academic_years[0] || DEFAULT_ACADEMIC_YEAR);
        setSubjectId((prev) =>
          prev && cached.subjects.some((s) => s.id === prev) ? prev : cached.subjects[0]?.id ?? ""
        );
      } else {
        setOptions(null);
        setFeedback({
          type: "err",
          text: err instanceof ApiError ? err.message : "Gagal memuat daftar mata pelajaran dan kelas.",
        });
      }
    } finally {
      setOptionsLoading(false);
    }
  }, [academicYear, isOnline, user]);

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
    const cacheKey = `grades:config:${subjectId}:${effectiveYear}:${semester}`;
    const applyCfg = (res: SubjectAssessmentConfig) => {
      setConfig(res);
      const safeUnitCount = res.unit_count ?? DEFAULT_UNIT_COUNT;
      setCfgUhCount(String(res.uh_count ?? DEFAULT_UH_COUNT));
      setCfgUnitCount(String(safeUnitCount));
      setCfgUasPracticeEnabled(Boolean(res.uas_practice_enabled));
      if (!res.uas_practice_enabled) {
        setAssessmentType((prev) => (prev === "UAS_PRACTICE" ? "UAS" : prev));
      }
      setCfgUhWeight(res.uh_weight != null ? String(res.uh_weight) : "");
      setCfgFormativeWeight(res.formative_weight != null ? String(res.formative_weight) : "");
      setCfgUtsWeight(res.uts_weight != null ? String(res.uts_weight) : "");
      setCfgUasWeight(res.uas_weight != null ? String(res.uas_weight) : "");
      setCfgPunctualityWeight(res.punctuality_weight != null ? String(res.punctuality_weight) : "");
      setUhNumber((prev) => (prev > res.uh_count ? res.uh_count : prev));
      setUnitNumber((prev) => (prev > safeUnitCount ? safeUnitCount : prev));
    };

    try {
      if (!isOnline) throw new TypeError("Offline");
      const params = new URLSearchParams({
        subject_id: subjectId,
        academic_year: effectiveYear,
        semester: String(semester),
      });
      const res = await apiRequest<SubjectAssessmentConfig>(`/grades/config?${params.toString()}`);
      if (user) await setCachedData(user.id, cacheKey, res);
      applyCfg(res);
    } catch {
      const cached = user ? await getCachedData<SubjectAssessmentConfig>(user.id, cacheKey) : null;
      if (cached) applyCfg(cached);
      else setConfig(null);
    }
  }, [subjectId, effectiveYear, semester, isOnline, user]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const loadFormativeConfig = useCallback(async () => {
    if (!subjectId) {
      setFormativeConfig(null);
      return;
    }
    const cacheKey = `grades:formative:config:${subjectId}:${effectiveYear}:${semester}`;
    const applyFmtCfg = (res: FormativeConfigResponse) => {
      setFormativeConfig(res);
      setCfgFmtUnitCount(String(res.unit_count));
      const activeUnit = res.units.find((u) => u.unit_number === Math.min(unitNumber, res.unit_count));
      setCfgFmtCount(String(activeUnit?.formative_count ?? DEFAULT_FORMATIVE_COUNT));
      setUnitNumber((prev) => (prev > res.unit_count ? res.unit_count : prev));
    };
    try {
      if (!isOnline) throw new TypeError("Offline");
      const params = new URLSearchParams({
        subject_id: subjectId,
        academic_year: effectiveYear,
        semester: String(semester),
      });
      const res = await apiRequest<FormativeConfigResponse>(`/grades/formative/config?${params.toString()}`);
      if (user) await setCachedData(user.id, cacheKey, res);
      applyFmtCfg(res);
    } catch {
      const cached = user ? await getCachedData<FormativeConfigResponse>(user.id, cacheKey) : null;
      if (cached) applyFmtCfg(cached);
      else setFormativeConfig(null);
    }
  }, [subjectId, effectiveYear, semester, unitNumber, isOnline, user]);

  useEffect(() => {
    if (tab === "formative") {
      loadFormativeConfig();
    }
  }, [tab, loadFormativeConfig]);

  const uhCount = config?.uh_count ?? DEFAULT_UH_COUNT;
  const uhNumbers = useMemo(() => Array.from({ length: uhCount }, (_, i) => i + 1), [uhCount]);
  const unitCount = formativeConfig?.unit_count ?? config?.unit_count ?? DEFAULT_UNIT_COUNT;
  const unitNumbers = useMemo(() => Array.from({ length: unitCount }, (_, i) => i + 1), [unitCount]);

  const loadAssessmentGrades = useCallback(async () => {
    if (!subjectId) {
      setStudents([]);
      setDraftInputs({});
      setDirty(false);
      return;
    }
    setLoading(true);
    setFeedback(null);
    const targetUh = assessmentType === "UH" ? Math.min(uhNumber, uhCount) : null;
    const cacheKey = `grades:assessment:${subjectId}:${effectiveYear}:${semester}:${assessmentType}:${targetUh ?? "none"}:${classroomId || "all"}`;

    const applyRes = (res: AssessmentGradesResponse, fromCache: boolean) => {
      const qLower = search.trim().toLowerCase();
      const filtered = qLower
        ? res.students.filter((s) => s.student_name.toLowerCase().includes(qLower))
        : res.students;
      setStudents(filtered);
      const initial: Record<string, string> = {};
      filtered.forEach((s) => {
        initial[s.student_id] = s.score !== null ? String(s.score) : "";
      });
      const matchingQueued = queue.filter(
        (qItem) =>
          qItem.type === "grade_assessment_batch" &&
          qItem.payload.subject_id === subjectId &&
          qItem.payload.academic_year === effectiveYear &&
          qItem.payload.semester === semester &&
          qItem.payload.assessment_type === assessmentType &&
          (targetUh === null || qItem.payload.uh_number === targetUh)
      );
      for (const mut of matchingQueued) {
        const recs = (mut.payload.records as Array<{ student_id: string; score: number | null }>) || [];
        for (const r of recs) {
          if (r.student_id in initial) {
            initial[r.student_id] = r.score !== null ? String(r.score) : "";
          }
        }
      }
      setDraftInputs(initial);
      setDirty(false);
      if (fromCache && matchingQueued.length > 0) {
        setFeedback({
          type: "ok",
          text: "Menampilkan nilai offline beserta perubahan lokal yang menunggu sinkronisasi.",
        });
      }
    };

    try {
      if (!isOnline) throw new TypeError("Offline");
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
      if (user && !search.trim()) {
        await setCachedData(user.id, cacheKey, res);
        // Also cache student roster per classroom for offline fallback across UH/UTS/UAS
        const byClass = new Map<string, Array<{ student_id: string; student_name: string; classroom_id: string; classroom_name: string }>>();
        for (const s of res.students) {
          const list = byClass.get(s.classroom_id) ?? [];
          list.push({
            student_id: s.student_id,
            student_name: s.student_name,
            classroom_id: s.classroom_id,
            classroom_name: s.classroom_name,
          });
          byClass.set(s.classroom_id, list);
        }
        for (const [cid, list] of byClass.entries()) {
          await setCachedData(user.id, `students:roster:${cid}`, list);
        }
      }
      applyRes(res, false);
    } catch (err) {
      let cached = user ? await getCachedData<AssessmentGradesResponse>(user.id, cacheKey) : null;
      if (!cached && user && classroomId) {
        const allKey = `grades:assessment:${subjectId}:${effectiveYear}:${semester}:${assessmentType}:${targetUh ?? "none"}:all`;
        const allCached = await getCachedData<AssessmentGradesResponse>(user.id, allKey);
        if (allCached) {
          cached = {
            ...allCached,
            students: allCached.students.filter((s) => s.classroom_id === classroomId),
          };
        }
      }
      if (!cached && user) {
        const targetClassroomIds = classroomId
          ? [classroomId]
          : availableClassrooms.map((c) => c.id);
        const rosterRows: AssessmentStudentRow[] = [];
        for (const cid of targetClassroomIds) {
          const roster = await getCachedData<
            Array<{ student_id: string; student_name: string; classroom_id: string; classroom_name: string }>
          >(user.id, `students:roster:${cid}`);
          if (roster) {
            for (const r of roster) {
              rosterRows.push({ ...r, score: null, updated_at: null });
            }
          }
        }
        if (rosterRows.length > 0) {
          cached = {
            subject_id: subjectId,
            subject_name: activeSubject?.name ?? "",
            academic_year: effectiveYear,
            semester,
            assessment_type: assessmentType,
            uh_number: targetUh,
            uh_count: uhCount,
            filled_count: 0,
            unfilled_count: rosterRows.length,
            students: rosterRows,
          };
        }
      }
      if (cached) {
        applyRes(cached, true);
      } else {
        setStudents([]);
        setFeedback({
          type: "err",
          text:
            !isOnline || isNetworkError(err)
              ? "Data siswa/nilai ini belum tersedia offline. Buka saat online atau klik 'Siapkan Data Offline'."
              : err instanceof ApiError
              ? err.message
              : "Gagal memuat nilai.",
        });
      }
    } finally {
      setLoading(false);
    }
  }, [subjectId, effectiveYear, semester, assessmentType, uhNumber, uhCount, classroomId, search, isOnline, user, queue, availableClassrooms, activeSubject]);

  const loadAccumulation = useCallback(async () => {
    if (!subjectId) {
      setAccData(null);
      return;
    }
    setLoading(true);
    setFeedback(null);
    const cacheKey = `grades:accumulation:${subjectId}:${effectiveYear}:${semester}:${classroomId || "all"}`;
    try {
      if (!isOnline) throw new TypeError("Offline");
      const params = new URLSearchParams({
        subject_id: subjectId,
        academic_year: effectiveYear,
        semester: String(semester),
      });
      if (classroomId) params.set("classroom_id", classroomId);
      if (search.trim()) params.set("q", search.trim());

      const res = await apiRequest<AccumulationResponse>(`/grades/accumulation?${params.toString()}`);
      if (user && !search.trim()) await setCachedData(user.id, cacheKey, res);
      setAccData(res);
    } catch (err) {
      const cached = user ? await getCachedData<AccumulationResponse>(user.id, cacheKey) : null;
      if (cached) {
        const qLower = search.trim().toLowerCase();
        setAccData(
          qLower
            ? { ...cached, rows: cached.rows.filter((r) => r.student_name.toLowerCase().includes(qLower)) }
            : cached
        );
      } else {
        setAccData(null);
        setFeedback({
          type: "err",
          text:
            !isOnline || isNetworkError(err)
              ? "Rekap Nilai Akhir belum tersedia offline. Buka saat online untuk menyimpannya."
              : err instanceof ApiError
              ? err.message
              : "Gagal memuat rekap nilai.",
        });
      }
    } finally {
      setLoading(false);
    }
  }, [subjectId, effectiveYear, semester, classroomId, search, isOnline, user]);

  const loadFormativeGrades = useCallback(async () => {
    if (!subjectId) {
      setFormativeData(null);
      setFormativeDrafts({});
      setFormativeDirty(false);
      return;
    }
    setLoading(true);
    setFeedback(null);
    const targetUnit = Math.min(unitNumber, unitCount);
    const cacheKey = `grades:formative:scores:${subjectId}:${effectiveYear}:${semester}:${targetUnit}:${classroomId || "all"}`;

    const applyFmtRes = (res: FormativeGradesResponse, fromCache: boolean) => {
      const qLower = search.trim().toLowerCase();
      const filteredStudents = qLower
        ? res.students.filter((s) => s.student_name.toLowerCase().includes(qLower))
        : res.students;
      setFormativeData({ ...res, students: filteredStudents });
      const initial: Record<string, Record<string, string>> = {};
      filteredStudents.forEach((s) => {
        const rowMap: Record<string, string> = {};
        for (let i = 1; i <= res.formative_count; i += 1) {
          const val = s.scores[String(i)];
          rowMap[String(i)] = val !== null && val !== undefined ? String(val) : "";
        }
        initial[s.student_id] = rowMap;
      });
      const matchingQueued = queue.filter(
        (qItem) =>
          qItem.type === "grade_formative_batch" &&
          qItem.payload.subject_id === subjectId &&
          qItem.payload.academic_year === effectiveYear &&
          qItem.payload.semester === semester &&
          qItem.payload.unit_number === targetUnit
      );
      for (const mut of matchingQueued) {
        const recs =
          (mut.payload.records as Array<{
            student_id: string;
            formative_number: number;
            score: number | null;
          }>) || [];
        for (const r of recs) {
          if (initial[r.student_id]) {
            initial[r.student_id][String(r.formative_number)] = r.score !== null ? String(r.score) : "";
          }
        }
      }
      setFormativeDrafts(initial);
      setFormativeDirty(false);
      if (fromCache && matchingQueued.length > 0) {
        setFeedback({
          type: "ok",
          text: "Menampilkan nilai formatif offline beserta perubahan lokal yang menunggu sinkronisasi.",
        });
      }
    };

    try {
      if (!isOnline) throw new TypeError("Offline");
      const params = new URLSearchParams({
        subject_id: subjectId,
        unit_number: String(targetUnit),
        academic_year: effectiveYear,
        semester: String(semester),
      });
      if (classroomId) params.set("classroom_id", classroomId);
      if (search.trim()) params.set("q", search.trim());

      const res = await apiRequest<FormativeGradesResponse>(`/grades/formative?${params.toString()}`);
      if (user && !search.trim()) await setCachedData(user.id, cacheKey, res);
      applyFmtRes(res, false);
    } catch (err) {
      let cached = user ? await getCachedData<FormativeGradesResponse>(user.id, cacheKey) : null;
      if (!cached && user && classroomId) {
        const allKey = `grades:formative:scores:${subjectId}:${effectiveYear}:${semester}:${targetUnit}:all`;
        const allCached = await getCachedData<FormativeGradesResponse>(user.id, allKey);
        if (allCached) {
          cached = {
            ...allCached,
            students: allCached.students.filter((s) => s.classroom_id === classroomId),
          };
        }
      }
      if (!cached && user) {
        const targetClassroomIds = classroomId
          ? [classroomId]
          : availableClassrooms.map((c) => c.id);
        const fCount =
          formativeConfig?.units.find((u) => u.unit_number === targetUnit)?.formative_count ??
          DEFAULT_FORMATIVE_COUNT;
        const rosterRows: FormativeStudentRow[] = [];
        for (const cid of targetClassroomIds) {
          const roster = await getCachedData<
            Array<{ student_id: string; student_name: string; classroom_id: string; classroom_name: string }>
          >(user.id, `students:roster:${cid}`);
          if (roster) {
            for (const r of roster) {
              rosterRows.push({
                ...r,
                scores: {},
                updated_at_map: {},
                filled_count: 0,
                unit_average: null,
              });
            }
          }
        }
        if (rosterRows.length > 0) {
          cached = {
            subject_id: subjectId,
            subject_name: activeSubject?.name ?? "",
            academic_year: effectiveYear,
            semester,
            unit_number: targetUnit,
            unit_count: unitCount,
            formative_count: fCount,
            students: rosterRows,
          };
        }
      }
      if (cached) {
        applyFmtRes(cached, true);
      } else {
        setFormativeData(null);
        const isMissingEndpoint = err instanceof ApiError && err.status === 404;
        setFeedback({
          type: "err",
          text: isMissingEndpoint
            ? "Endpoint Nilai Formatif belum tersedia di server backend yang aktif. Pastikan backend terbaru sudah dijalankan atau di-deploy."
            : !isOnline || isNetworkError(err)
            ? "Data nilai formatif ini belum tersedia offline. Buka saat online atau klik 'Siapkan Data Offline'."
            : err instanceof ApiError
            ? err.message
            : "Gagal memuat nilai formatif.",
        });
      }
    } finally {
      setLoading(false);
    }
  }, [subjectId, unitNumber, unitCount, effectiveYear, semester, classroomId, search, isOnline, user, queue, availableClassrooms, activeSubject, formativeConfig]);

  useEffect(() => {
    if (!subjectId) return;
    if (tab === "input") loadAssessmentGrades();
    else if (tab === "formative") loadFormativeGrades();
    else loadAccumulation();
  }, [tab, subjectId, loadAssessmentGrades, loadFormativeGrades, loadAccumulation]);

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
    assessmentType === "UH"
      ? `UH ${Math.min(uhNumber, uhCount)}`
      : assessmentType === "PUNCTUALITY"
        ? "Punctuality"
        : assessmentType;

  async function handleSave() {
    if (!subjectId || hasValidationErrors || students.length === 0) return;
    setSaving(true);
    setFeedback(null);
    const targetUh = assessmentType === "UH" ? Math.min(uhNumber, uhCount) : null;
    const records = students.map((s) => {
      const raw = (draftInputs[s.student_id] ?? "").trim();
      return {
        student_id: s.student_id,
        score: raw === "" ? null : Number(raw),
        base_updated_at: s.updated_at ?? null,
      };
    });
    const mapelLabel = activeSubject ? activeSubject.name : "Mapel";
    const payload = {
      subject_id: subjectId,
      academic_year: effectiveYear,
      semester,
      assessment_type: assessmentType,
      uh_number: targetUh,
      records,
    };

    try {
      if (!isOnline) {
        await enqueueOfflineMutation({
          type: "grade_assessment_batch",
          label: `Nilai ${assessmentLabel} ${mapelLabel} (Sem ${semester})`,
          endpoint: "/grades/assessment/batch",
          payload,
        });
        setDirty(false);
        setFeedback({
          type: "ok",
          text: `Mode Offline: Nilai ${assessmentLabel} (${mapelLabel}) disimpan ke antrean lokal.`,
        });
        return;
      }

      await apiRequest("/grades/assessment/batch", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      setDirty(false);
      setFeedback({
        type: "ok",
        text: `Nilai ${assessmentLabel} Semester ${semester} (${mapelLabel}) untuk ${records.length} siswa berhasil disimpan.`,
      });
    } catch (err) {
      if (isNetworkError(err)) {
        await enqueueOfflineMutation({
          type: "grade_assessment_batch",
          label: `Nilai ${assessmentLabel} ${mapelLabel} (Sem ${semester})`,
          endpoint: "/grades/assessment/batch",
          payload,
        });
        setDirty(false);
        setFeedback({
          type: "ok",
          text: `Koneksi terputus: Nilai ${assessmentLabel} (${mapelLabel}) disimpan ke antrean lokal.`,
        });
      } else {
        setFeedback({
          type: "err",
          text: err instanceof ApiError ? err.message : "Gagal menyimpan nilai.",
        });
      }
    } finally {
      setSaving(false);
    }
  }

  const formativeValidationErrors = useMemo(() => {
    const errs: Record<string, string> = {};
    if (!formativeData) return errs;
    formativeData.students.forEach((s) => {
      const row = formativeDrafts[s.student_id] ?? {};
      for (let i = 1; i <= formativeData.formative_count; i += 1) {
        const raw = (row[String(i)] ?? "").trim();
        if (raw === "") continue;
        if (!/^\d+$/.test(raw)) {
          errs[`${s.student_id}:${i}`] = "0–100";
          continue;
        }
        const num = Number(raw);
        if (num < 0 || num > 100) {
          errs[`${s.student_id}:${i}`] = "0–100";
        }
      }
    });
    return errs;
  }, [formativeData, formativeDrafts]);

  const hasFormativeValidationErrors = Object.keys(formativeValidationErrors).length > 0;

  function handleFormativeScoreChange(studentId: string, fNum: number, value: string) {
    setFormativeDrafts((prev) => ({
      ...prev,
      [studentId]: {
        ...(prev[studentId] ?? {}),
        [String(fNum)]: value,
      },
    }));
    setFormativeDirty(true);
    setFeedback(null);
  }

  async function handleSaveFormative() {
    if (!subjectId || !formativeData || hasFormativeValidationErrors || formativeData.students.length === 0) return;
    setSaving(true);
    setFeedback(null);
    const records: {
      student_id: string;
      formative_number: number;
      score: number | null;
      base_updated_at: string | null;
    }[] = [];
    formativeData.students.forEach((s) => {
      const row = formativeDrafts[s.student_id] ?? {};
      for (let i = 1; i <= formativeData.formative_count; i += 1) {
        const raw = (row[String(i)] ?? "").trim();
        records.push({
          student_id: s.student_id,
          formative_number: i,
          score: raw === "" ? null : Number(raw),
          base_updated_at: s.updated_at_map?.[String(i)] ?? null,
        });
      }
    });
    const mapelLabel = activeSubject ? activeSubject.name : "Mapel";
    const payload = {
      subject_id: subjectId,
      academic_year: effectiveYear,
      semester,
      unit_number: formativeData.unit_number,
      records,
    };

    try {
      if (!isOnline) {
        await enqueueOfflineMutation({
          type: "grade_formative_batch",
          label: `Formatif Unit ${formativeData.unit_number} ${mapelLabel} (Sem ${semester})`,
          endpoint: "/grades/formative/batch",
          payload,
        });
        setFormativeDirty(false);
        setFeedback({
          type: "ok",
          text: `Mode Offline: Nilai Formatif Unit ${formativeData.unit_number} (${mapelLabel}) disimpan ke antrean lokal.`,
        });
        return;
      }

      await apiRequest("/grades/formative/batch", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      setFormativeDirty(false);
      await loadFormativeGrades();
      setFeedback({
        type: "ok",
        text: `Nilai Formatif Unit ${formativeData.unit_number} Semester ${semester} (${mapelLabel}) berhasil disimpan.`,
      });
    } catch (err) {
      if (isNetworkError(err)) {
        await enqueueOfflineMutation({
          type: "grade_formative_batch",
          label: `Formatif Unit ${formativeData.unit_number} ${mapelLabel} (Sem ${semester})`,
          endpoint: "/grades/formative/batch",
          payload,
        });
        setFormativeDirty(false);
        setFeedback({
          type: "ok",
          text: `Koneksi terputus: Nilai Formatif Unit ${formativeData.unit_number} (${mapelLabel}) disimpan ke antrean lokal.`,
        });
      } else {
        setFeedback({
          type: "err",
          text: err instanceof ApiError ? err.message : "Gagal menyimpan nilai formatif.",
        });
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveFormativeConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!subjectId) return;
    const parsedUnits = Number(cfgFmtUnitCount);
    const parsedFmtCount = Number(cfgFmtCount);
    if (!Number.isInteger(parsedUnits) || parsedUnits < 1 || parsedUnits > 20) {
      setFeedback({ type: "err", text: "Jumlah Unit harus bilangan bulat antara 1 dan 20." });
      return;
    }
    if (!Number.isInteger(parsedFmtCount) || parsedFmtCount < 1 || parsedFmtCount > 20) {
      setFeedback({ type: "err", text: "Jumlah penilaian formatif per Unit harus bilangan bulat 1–20." });
      return;
    }
    const targetUnit = Math.min(unitNumber, parsedUnits);
    setSavingFmtConfig(true);
    setFeedback(null);
    try {
      const updated = await apiRequest<FormativeConfigResponse>("/grades/formative/config", {
        method: "PUT",
        body: JSON.stringify({
          subject_id: subjectId,
          academic_year: effectiveYear,
          semester,
          unit_count: parsedUnits,
          unit_number: targetUnit,
          formative_count: parsedFmtCount,
        }),
      });
      setFormativeConfig(updated);
      setUnitNumber(targetUnit);
      setFormativeConfigOpen(false);
      await loadConfig();
      await loadFormativeGrades();
      setFeedback({
        type: "ok",
        text: `Pengaturan Unit ${targetUnit}: ${parsedFmtCount} penilaian formatif (total ${updated.unit_count} Unit) disimpan.`,
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Gagal menyimpan pengaturan formatif.",
      });
    } finally {
      setSavingFmtConfig(false);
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

    const parsedUnit = Number(cfgUnitCount);
    if (!Number.isInteger(parsedUnit) || parsedUnit < 1 || parsedUnit > 20) {
      setFeedback({ type: "err", text: "Jumlah Unit harus bilangan bulat antara 1 dan 20." });
      return;
    }

    const wRaw = [
      cfgUhWeight.trim(),
      cfgFormativeWeight.trim(),
      cfgUtsWeight.trim(),
      cfgUasWeight.trim(),
      cfgPunctualityWeight.trim(),
    ];
    const allEmpty = wRaw.every((v) => v === "");
    const anyEmpty = wRaw.some((v) => v === "");
    if (!allEmpty && anyEmpty) {
      setFeedback({
        type: "err",
        text: "Bobot UH, Formatif, UTS, UAS, dan Punctuality harus diisi semua atau dikosongkan semua.",
      });
      return;
    }

    let uhW: number | null = null;
    let fmtW: number | null = null;
    let utsW: number | null = null;
    let uasW: number | null = null;
    let puncW: number | null = null;
    if (!allEmpty) {
      uhW = Number(wRaw[0]);
      fmtW = Number(wRaw[1]);
      utsW = Number(wRaw[2]);
      uasW = Number(wRaw[3]);
      puncW = Number(wRaw[4]);
      if (
        !Number.isInteger(uhW) ||
        !Number.isInteger(fmtW) ||
        !Number.isInteger(utsW) ||
        !Number.isInteger(uasW) ||
        !Number.isInteger(puncW) ||
        uhW < 0 ||
        fmtW < 0 ||
        utsW < 0 ||
        uasW < 0 ||
        puncW < 0 ||
        uhW + fmtW + utsW + uasW + puncW !== 100
      ) {
        setFeedback({
          type: "err",
          text: "Total bobot UH + Formatif + UTS + UAS + Punctuality harus tepat 100%.",
        });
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
          unit_count: parsedUnit,
          uas_practice_enabled: cfgUasPracticeEnabled,
          uh_weight: uhW,
          formative_weight: fmtW,
          uts_weight: utsW,
          uas_weight: uasW,
          punctuality_weight: puncW,
        }),
      });
      setConfig(updated);
      setCfgUasPracticeEnabled(Boolean(updated.uas_practice_enabled));
      if (!updated.uas_practice_enabled) {
        setAssessmentType((prev) => (prev === "UAS_PRACTICE" ? "UAS" : prev));
      }
      setUhNumber((prev) => (prev > updated.uh_count ? updated.uh_count : prev));
      setUnitNumber((prev) => (prev > updated.unit_count ? updated.unit_count : prev));
      setConfigOpen(false);
      setFeedback({
        type: "ok",
        text: `Pengaturan ${updated.subject_name} (Semester ${semester}, TA ${effectiveYear}) disimpan: ${updated.uh_count} UH, ${updated.unit_count} Unit. Nilai lama tetap tersimpan.`,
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
    accData?.uh_weight != null &&
    accData?.formative_weight != null &&
    accData?.uts_weight != null &&
    accData?.uas_weight != null &&
    accData?.punctuality_weight != null;

  const weightInputs = [
    cfgUhWeight.trim(),
    cfgFormativeWeight.trim(),
    cfgUtsWeight.trim(),
    cfgUasWeight.trim(),
    cfgPunctualityWeight.trim(),
  ];
  const anyWeightFilled = weightInputs.some((v) => v !== "");
  const liveWeightSum = weightInputs.reduce((acc, v) => acc + (v === "" ? 0 : Number(v) || 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Rekap Nilai</h1>
          <p className="text-sm text-slate-500">
            Kelola nilai Ulangan Harian, Formatif per Unit, UTS, UAS, Punctuality, dan Nilai Akhir.
          </p>
        </div>

        <div className="inline-flex flex-wrap rounded-xl bg-slate-200/70 p-1 self-start gap-0.5">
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
            onClick={() => setTab("formative")}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
              tab === "formative" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
            }`}
          >
            Nilai Formatif
          </button>
          <button
            type="button"
            onClick={() => setTab("accumulation")}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
              tab === "accumulation" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
            }`}
          >
            Nilai Akhir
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
          {config && tab !== "formative" && (
            <div className="bg-white rounded-2xl border border-surface-border p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-semibold">
                    Jumlah UH: {config.uh_count}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-semibold">
                    Jumlah Unit: {config.unit_count ?? DEFAULT_UNIT_COUNT}
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-lg font-semibold ${
                      config.uas_practice_enabled
                        ? "bg-indigo-50 text-indigo-700"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {config.uas_practice_enabled ? "UAS: Tulis + Praktik" : "UAS: Tulis saja"}
                  </span>
                  {config.uh_weight != null &&
                  config.formative_weight != null &&
                  config.uts_weight != null &&
                  config.uas_weight != null &&
                  config.punctuality_weight != null ? (
                    <span className="px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 font-semibold">
                      Bobot: UH {config.uh_weight}% • Formatif {config.formative_weight}% • UTS {config.uts_weight}% • UAS {config.uas_weight}% • Punctuality {config.punctuality_weight}%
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
                    <span>{configOpen ? "Tutup Pengaturan" : "Atur Jumlah UH & Bobot"}</span>
                  </button>
                )}
              </div>

              {configOpen && config.can_edit && (
                <form
                  onSubmit={handleSaveConfig}
                  className="pt-3 border-t border-slate-100 space-y-3"
                >
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 items-end">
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
                      <label htmlFor="cfg-unit-count" className="block text-xs font-medium text-slate-600 mb-1">
                        Jumlah Unit (1–20)
                      </label>
                      <input
                        id="cfg-unit-count"
                        type="number"
                        min={1}
                        max={20}
                        value={cfgUnitCount}
                        onChange={(e) => setCfgUnitCount(e.target.value)}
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
                        placeholder="Mis. 35"
                        className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="cfg-fmt-w" className="block text-xs font-medium text-slate-600 mb-1">
                        Bobot Formatif (%)
                      </label>
                      <input
                        id="cfg-fmt-w"
                        type="number"
                        min={0}
                        max={100}
                        value={cfgFormativeWeight}
                        onChange={(e) => setCfgFormativeWeight(e.target.value)}
                        placeholder="Mis. 5"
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
                        placeholder="Mis. 25"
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
                        placeholder="Mis. 30"
                        className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="cfg-punc-w" className="block text-xs font-medium text-slate-600 mb-1">
                        Punctuality (%)
                      </label>
                      <input
                        id="cfg-punc-w"
                        type="number"
                        min={0}
                        max={100}
                        value={cfgPunctualityWeight}
                        onChange={(e) => setCfgPunctualityWeight(e.target.value)}
                        placeholder="Mis. 5"
                        className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingConfig}
                      className="min-h-[40px] px-4 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-semibold"
                    >
                      {savingConfig ? "Menyimpan..." : "Simpan"}
                    </button>
                  </div>
                  <div className="pt-1">
                    <label className="inline-flex items-start gap-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={cfgUasPracticeEnabled}
                        onChange={(e) => setCfgUasPracticeEnabled(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                      />
                      <span className="text-xs text-slate-700">
                        <span className="font-semibold text-slate-900">Aktifkan UAS Praktik</span>{" "}
                        <span className="text-slate-500">
                          — Jika diaktifkan, UAS Akhir = (UAS Tulis + UAS Praktik) ÷ 2 (keduanya wajib diisi). Jika
                          nonaktif, UAS Akhir menggunakan UAS Tulis saja.
                        </span>
                      </span>
                    </label>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-500">
                      Catatan: Mengurangi jumlah UH/Unit hanya menyesuaikan tampilan; nilai lama tetap tersimpan aman di database.
                    </span>
                    {anyWeightFilled && (
                      <span
                        className={`font-semibold px-2 py-0.5 rounded-md ${
                          liveWeightSum === 100
                            ? "bg-green-100 text-green-800"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        Total Bobot: {liveWeightSum}% {liveWeightSum === 100 ? "(Valid)" : "(Harus tepat 100%)"}
                      </span>
                    )}
                  </div>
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
                      UAS Tulis
                    </button>
                    {config?.uas_practice_enabled && (
                      <button
                        type="button"
                        onClick={() => setAssessmentType("UAS_PRACTICE")}
                        className={`min-h-[40px] px-3.5 rounded-xl text-sm font-semibold border transition-colors ${
                          assessmentType === "UAS_PRACTICE"
                            ? "bg-indigo-600 text-white border-indigo-600"
                            : "bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100"
                        }`}
                      >
                        UAS Praktik
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setAssessmentType("PUNCTUALITY")}
                      className={`min-h-[40px] px-3.5 rounded-xl text-sm font-semibold border transition-colors ${
                        assessmentType === "PUNCTUALITY"
                          ? "bg-amber-600 text-white border-amber-600"
                          : "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
                      }`}
                    >
                      Punctuality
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
          ) : tab === "formative" ? (
            /* Nilai Formatif Tab */
            <div className="space-y-4">
              {formativeConfig && (
                <div className="bg-white rounded-2xl border border-surface-border p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-semibold">
                        Jumlah Unit: {formativeConfig.unit_count}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 font-semibold">
                        Unit {Math.min(unitNumber, formativeConfig.unit_count)}:{" "}
                        {formativeConfig.units.find(
                          (u) => u.unit_number === Math.min(unitNumber, formativeConfig.unit_count)
                        )?.formative_count ?? DEFAULT_FORMATIVE_COUNT}{" "}
                        Penilaian Formatif
                      </span>
                    </div>
                    {formativeConfig.can_edit && (
                      <button
                        type="button"
                        onClick={() => setFormativeConfigOpen((v) => !v)}
                        className="min-h-[36px] px-3 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5"
                      >
                        <Settings2 className="w-3.5 h-3.5" />
                        <span>{formativeConfigOpen ? "Tutup Pengaturan" : "Atur Unit & Formatif"}</span>
                      </button>
                    )}
                  </div>

                  {formativeConfigOpen && formativeConfig.can_edit && (
                    <form
                      onSubmit={handleSaveFormativeConfig}
                      className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
                    >
                      <div>
                        <label htmlFor="cfg-fmt-units" className="block text-xs font-medium text-slate-600 mb-1">
                          Jumlah Unit (1–20)
                        </label>
                        <input
                          id="cfg-fmt-units"
                          type="number"
                          min={1}
                          max={20}
                          value={cfgFmtUnitCount}
                          onChange={(e) => setCfgFmtUnitCount(e.target.value)}
                          className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm"
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="cfg-fmt-count" className="block text-xs font-medium text-slate-600 mb-1">
                          Jumlah Formatif Unit {Math.min(unitNumber, Number(cfgFmtUnitCount) || unitCount)} (1–20)
                        </label>
                        <input
                          id="cfg-fmt-count"
                          type="number"
                          min={1}
                          max={20}
                          value={cfgFmtCount}
                          onChange={(e) => setCfgFmtCount(e.target.value)}
                          className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm"
                          required
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={savingFmtConfig}
                        className="min-h-[40px] px-4 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-semibold"
                      >
                        {savingFmtConfig ? "Menyimpan..." : "Simpan Pengaturan"}
                      </button>
                      <p className="sm:col-span-4 text-[11px] text-slate-500">
                        Catatan: Mengurangi jumlah Unit atau jumlah penilaian formatif hanya menyesuaikan tampilan;
                        nilai formatif lama tetap tersimpan aman di database.
                      </p>
                    </form>
                  )}
                </div>
              )}

              <div className="bg-white rounded-2xl border border-surface-border p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {unitNumbers.map((u) => (
                      <button
                        key={`unit-${u}`}
                        type="button"
                        onClick={() => setUnitNumber(u)}
                        className={`min-h-[40px] px-3.5 rounded-xl text-sm font-semibold border transition-colors ${
                          unitNumber === u
                            ? "bg-brand-600 text-white border-brand-600"
                            : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        Unit {u}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={
                      !subjectId ||
                      loading ||
                      saving ||
                      hasFormativeValidationErrors ||
                      !formativeData ||
                      formativeData.students.length === 0
                    }
                    onClick={handleSaveFormative}
                    className="min-h-[42px] px-4 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-1.5"
                  >
                    <Save className="w-4 h-4" />
                    <span>
                      {saving
                        ? "Menyimpan..."
                        : `Simpan Formatif Unit ${formativeData?.unit_number ?? unitNumber}`}
                    </span>
                  </button>
                </div>
                <p className="text-xs text-slate-500">
                  {formativeDirty ? "• Perubahan belum disimpan" : "• Tersimpan"} • Rata-rata per Unit otomatis
                  dihitung dan disinkronkan ke halaman Nilai Akhir.
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-surface-border overflow-hidden">
                {loading ? (
                  <p className="p-8 text-center text-sm text-slate-500">Memuat nilai formatif...</p>
                ) : !formativeData || formativeData.students.length === 0 ? (
                  <p className="p-8 text-center text-sm text-slate-500">Tidak ada data siswa yang cocok.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 text-slate-600 text-xs">
                        <tr>
                          <th className="p-3">Nama Siswa</th>
                          <th className="p-3">Kelas</th>
                          {Array.from({ length: formativeData.formative_count }, (_, i) => i + 1).map((fNum) => (
                            <th key={`th-fmt-${fNum}`} className="p-3 text-center min-w-[84px]">
                              F{fNum}
                            </th>
                          ))}
                          <th className="p-3 text-center">Terisi</th>
                          <th className="p-3 text-right">Rata-rata Unit {formativeData.unit_number}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {formativeData.students.map((s) => {
                          const rowDraft = formativeDrafts[s.student_id] ?? {};
                          const filledVals: number[] = [];
                          for (let i = 1; i <= formativeData.formative_count; i += 1) {
                            const raw = (rowDraft[String(i)] ?? "").trim();
                            if (/^\d+$/.test(raw)) {
                              const n = Number(raw);
                              if (n >= 0 && n <= 100) filledVals.push(n);
                            }
                          }
                          const liveAvg =
                            filledVals.length > 0
                              ? (filledVals.reduce((a, b) => a + b, 0) / filledVals.length).toFixed(1)
                              : null;
                          return (
                            <tr key={s.student_id}>
                              <td className="p-3 font-medium text-slate-900 whitespace-nowrap">{s.student_name}</td>
                              <td className="p-3 text-slate-600 text-xs whitespace-nowrap">{s.classroom_name}</td>
                              {Array.from({ length: formativeData.formative_count }, (_, i) => i + 1).map((fNum) => {
                                const err = formativeValidationErrors[`${s.student_id}:${fNum}`];
                                return (
                                  <td key={`td-fmt-${s.student_id}-${fNum}`} className="p-2 text-center">
                                    <input
                                      type="number"
                                      inputMode="numeric"
                                      min={0}
                                      max={100}
                                      step={1}
                                      aria-label={`Formatif ${fNum} Unit ${formativeData.unit_number} untuk ${s.student_name}`}
                                      value={rowDraft[String(fNum)] ?? ""}
                                      onChange={(e) => handleFormativeScoreChange(s.student_id, fNum, e.target.value)}
                                      placeholder="-"
                                      className={`w-20 min-h-[38px] px-2 rounded-lg border text-sm text-center font-semibold ${
                                        err
                                          ? "border-red-400 bg-red-50 text-red-900"
                                          : "border-slate-300 bg-white text-slate-900"
                                      }`}
                                    />
                                  </td>
                                );
                              })}
                              <td className="p-3 text-center text-xs text-slate-600">
                                {filledVals.length}/{formativeData.formative_count}
                              </td>
                              <td className="p-3 text-right">
                                {liveAvg !== null ? (
                                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-brand-50 text-brand-700">
                                    {liveAvg}
                                  </span>
                                ) : (
                                  <span className="text-xs text-slate-400 italic">-</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Nilai Akhir Tab */
            <div className="space-y-4">
              <div className="bg-brand-50/70 border border-brand-200 rounded-2xl p-4 space-y-1.5 text-xs text-slate-700">
                <p className="font-semibold text-brand-900">Rumus &amp; Bobot Nilai Akhir</p>
                <p>
                  Nilai Akhir = (Rata-rata UH × Bobot UH% + Rata-rata Formatif × Bobot Formatif% + UTS × Bobot UTS% +
                  UAS Akhir × Bobot UAS% + Punctuality × Bobot Punctuality%) ÷ 100
                </p>
                <p className="text-slate-600">
                  {accData?.uas_practice_enabled
                    ? "Komponen UAS mapel ini menggunakan UAS Tulis + UAS Praktik: UAS Akhir = (UAS Tulis + UAS Praktik) ÷ 2 (keduanya wajib terisi). "
                    : "Komponen UAS mapel ini menggunakan UAS Tulis saja sebagai UAS Akhir. "}
                  Nilai Formatif diambil otomatis dari rata-rata per Unit pada halaman <strong>Nilai Formatif</strong>.
                  {hasWeights && accData
                    ? ` Bobot aktif: UH ${accData.uh_weight}% • Formatif ${accData.formative_weight}% • UTS ${accData.uts_weight}% • UAS ${accData.uas_weight}% • Punctuality ${accData.punctuality_weight}% (Total 100%).`
                    : " Atur bobot komponen (total tepat 100%) di panel pengaturan di atas untuk menampilkan Nilai Akhir."}
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-surface-border overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <Award className="w-4 h-4 text-brand-600" />
                    <span>
                      Nilai Akhir{activeSubject ? ` — ${activeSubject.name}` : ""} (Semester {semester}, TA{" "}
                      {effectiveYear})
                    </span>
                  </h2>
                  <span className="text-xs text-slate-500">{accData?.rows.length ?? 0} siswa</span>
                </div>

                {loading ? (
                  <p className="p-8 text-center text-sm text-slate-500">Memuat nilai akhir...</p>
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
                          <th className="p-3 text-right">Formatif</th>
                          <th className="p-3 text-center">UTS</th>
                          <th className="p-3 text-center">UAS Tulis</th>
                          {accData.uas_practice_enabled && <th className="p-3 text-center">UAS Praktik</th>}
                          <th className="p-3 text-center">UAS Akhir</th>
                          <th className="p-3 text-center">Punctuality</th>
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
                            <td className="p-3 text-right">
                              {r.formative_average != null ? (
                                <span
                                  title={Object.entries(r.unit_averages ?? {})
                                    .map(([u, v]) => `Unit ${u}: ${v ?? "-"}`)
                                    .join(" | ")}
                                  className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700"
                                >
                                  {r.formative_average}
                                </span>
                              ) : (
                                <span className="text-xs text-slate-400 italic">-</span>
                              )}
                            </td>
                            <td className="p-3 text-center">{renderAccCell(r.uts_score)}</td>
                            <td className="p-3 text-center">{renderAccCell(r.uas_written_score)}</td>
                            {accData.uas_practice_enabled && (
                              <td className="p-3 text-center">{renderAccCell(r.uas_practice_score)}</td>
                            )}
                            <td className="p-3 text-center">
                              {r.uas_score !== null ? (
                                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700">
                                  {r.uas_score}
                                </span>
                              ) : accData.uas_practice_enabled &&
                                (r.uas_written_score !== null || r.uas_practice_score !== null) ? (
                                <span
                                  className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700 whitespace-nowrap"
                                  title="UAS Tulis dan UAS Praktik harus sama-sama diisi"
                                >
                                  Belum lengkap
                                </span>
                              ) : (
                                <span className="text-xs text-slate-400 italic">-</span>
                              )}
                            </td>
                            <td className="p-3 text-center">{renderAccCell(r.punctuality_score)}</td>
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
            </div>
          )}
        </>
      )}
    </div>
  );
}
