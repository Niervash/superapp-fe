import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  BookOpen,
  Check,
  Edit3,
  GraduationCap,
  Layers,
  Plus,
  Search,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { apiRequest, ApiError } from "../../lib/api";
import { AuthUser } from "../auth/AuthContext";

interface EducationLevel {
  id: string;
  code: string;
  name: string;
  min_grade: number;
  max_grade: number;
  active: boolean;
}

interface ClassroomItem {
  id: string;
  name: string;
  homeroom_teacher: string | null;
  academic_year: string;
  education_level_id: string | null;
  education_level_code: string | null;
  education_level_name: string | null;
  grade_level: number | null;
  active: boolean;
  student_count: number;
}

interface SubjectItem {
  id: string;
  code: string | null;
  name: string;
  active: boolean;
}

interface TeacherAssignment {
  id: string;
  teacher_id: string;
  teacher_name: string;
  teacher_username: string;
  teacher_active: boolean;
  education_level_id: string;
  education_level_code: string;
  education_level_name: string;
  academic_year: string;
  notes: string | null;
  active: boolean;
  classrooms: { id: string; name: string; grade_level: number | null; active: boolean }[];
  subjects: { id: string; code: string | null; name: string; active: boolean }[];
}

type TabKey = "assignments" | "subjects" | "levels";

function parseTabParam(raw: string | null): TabKey {
  if (raw === "subjects" || raw === "levels") return raw;
  return "assignments";
}

export function TeachingManagementPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = parseTabParam(searchParams.get("tab"));
  const setTab = (next: TabKey) => {
    setSearchParams({ tab: next }, { replace: true });
  };
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [users, setUsers] = useState<AuthUser[]>([]);
  const [levels, setLevels] = useState<EducationLevel[]>([]);
  const [classrooms, setClassrooms] = useState<ClassroomItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [assignments, setAssignments] = useState<TeacherAssignment[]>([]);

  // Filters for Penugasan Guru
  const [searchGuru, setSearchGuru] = useState("");
  const [filterLevelId, setFilterLevelId] = useState("");
  const [filterClassroomId, setFilterClassroomId] = useState("");
  const [filterSubjectId, setFilterSubjectId] = useState("");
  const [filterYear, setFilterYear] = useState("");

  // Assignment form modal state
  const [showAssignForm, setShowAssignForm] = useState(false);
  const [editingAssignmentId, setEditingAssignmentId] = useState<string | null>(null);
  const [formTeacherId, setFormTeacherId] = useState("");
  const [formLevelId, setFormLevelId] = useState("");
  const [formYear, setFormYear] = useState("2026/2027");
  const [formClassroomIds, setFormClassroomIds] = useState<string[]>([]);
  const [formSubjectIds, setFormSubjectIds] = useState<string[]>([]);
  const [formNotes, setFormNotes] = useState("");
  const [savingAssign, setSavingAssign] = useState(false);

  // Subject form state
  const [subjCode, setSubjCode] = useState("");
  const [subjName, setSubjName] = useState("");
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [savingSubject, setSavingSubject] = useState(false);

  // Education Level form state
  const [levelCode, setLevelCode] = useState("");
  const [levelName, setLevelName] = useState("");
  const [levelMinGrade, setLevelMinGrade] = useState(1);
  const [levelMaxGrade, setLevelMaxGrade] = useState(6);
  const [savingLevel, setSavingLevel] = useState(false);

  // Classroom create / edit form state
  const [clsName, setClsName] = useState("");
  const [clsLevelId, setClsLevelId] = useState("");
  const [clsGradeLevel, setClsGradeLevel] = useState("");
  const [clsYear, setClsYear] = useState("2026/2027");
  const [editingClassroomId, setEditingClassroomId] = useState<string | null>(null);
  const [savingClass, setSavingClass] = useState(false);

  const loadMasterData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [userList, levelList, classList, subjectList] = await Promise.all([
        apiRequest<AuthUser[]>("/auth/users"),
        apiRequest<EducationLevel[]>("/teaching/levels"),
        apiRequest<ClassroomItem[]>("/classrooms"),
        apiRequest<SubjectItem[]>("/teaching/subjects"),
      ]);
      setUsers(userList);
      setLevels(levelList);
      setClassrooms(classList);
      setSubjects(subjectList);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memuat data pengajaran.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAssignments = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (searchGuru.trim()) params.set("q", searchGuru.trim());
      if (filterLevelId) params.set("education_level_id", filterLevelId);
      if (filterClassroomId) params.set("classroom_id", filterClassroomId);
      if (filterSubjectId) params.set("subject_id", filterSubjectId);
      if (filterYear.trim()) params.set("academic_year", filterYear.trim());
      const query = params.toString();
      const list = await apiRequest<TeacherAssignment[]>(
        `/teaching/assignments${query ? `?${query}` : ""}`
      );
      setAssignments(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memuat penugasan guru.");
    }
  }, [searchGuru, filterLevelId, filterClassroomId, filterSubjectId, filterYear]);

  useEffect(() => {
    loadMasterData();
  }, [loadMasterData]);

  useEffect(() => {
    loadAssignments();
  }, [loadAssignments]);

  const teacherUsers = useMemo(
    () => users.filter((u) => u.role === "pengguna" && u.active),
    [users]
  );

  const activeLevels = useMemo(() => levels.filter((l) => l.active), [levels]);
  const activeSubjects = useMemo(() => subjects.filter((s) => s.active), [subjects]);

  const availableClassroomsForForm = useMemo(() => {
    return classrooms.filter(
      (c) => c.active && (!formLevelId || !c.education_level_id || c.education_level_id === formLevelId)
    );
  }, [classrooms, formLevelId]);

  const selectedClsLevel = useMemo(
    () => levels.find((l) => l.id === clsLevelId) || null,
    [levels, clsLevelId]
  );

  function notifySuccess(msg: string) {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg((prev) => (prev === msg ? null : prev)), 4000);
  }

  function openCreateAssignment() {
    setError(null);
    setEditingAssignmentId(null);
    setFormTeacherId(teacherUsers[0]?.id || "");
    setFormLevelId(activeLevels[0]?.id || "");
    setFormYear("2026/2027");
    setFormClassroomIds([]);
    setFormSubjectIds([]);
    setFormNotes("");
    setShowAssignForm(true);
  }

  function openEditAssignment(asg: TeacherAssignment) {
    setError(null);
    setEditingAssignmentId(asg.id);
    setFormTeacherId(asg.teacher_id);
    setFormLevelId(asg.education_level_id);
    setFormYear(asg.academic_year);
    setFormClassroomIds(asg.classrooms.map((c) => c.id));
    setFormSubjectIds(asg.subjects.map((s) => s.id));
    setFormNotes(asg.notes || "");
    setShowAssignForm(true);
  }

  function toggleSelection(list: string[], id: string): string[] {
    return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
  }

  async function handleSaveAssignment(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!formTeacherId) {
      setError("Pilih guru (akun pengguna) terlebih dahulu.");
      return;
    }
    if (!formLevelId) {
      setError("Pilih jenjang pendidikan terlebih dahulu.");
      return;
    }
    if (formClassroomIds.length === 0) {
      setError("Pilih minimal satu kelas yang diajarkan.");
      return;
    }
    if (formSubjectIds.length === 0) {
      setError("Pilih minimal satu mata pelajaran yang diajarkan.");
      return;
    }

    setSavingAssign(true);
    try {
      if (editingAssignmentId) {
        await apiRequest(`/teaching/assignments/${editingAssignmentId}`, {
          method: "PATCH",
          body: JSON.stringify({
            education_level_id: formLevelId,
            academic_year: formYear.trim(),
            classroom_ids: formClassroomIds,
            subject_ids: formSubjectIds,
            notes: formNotes.trim() || null,
          }),
        });
        notifySuccess("Penugasan guru berhasil diperbarui.");
      } else {
        await apiRequest("/teaching/assignments", {
          method: "POST",
          body: JSON.stringify({
            teacher_id: formTeacherId,
            education_level_id: formLevelId,
            academic_year: formYear.trim(),
            classroom_ids: formClassroomIds,
            subject_ids: formSubjectIds,
            notes: formNotes.trim() || null,
          }),
        });
        notifySuccess("Penugasan guru berhasil ditambahkan.");
      }
      setShowAssignForm(false);
      await loadAssignments();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menyimpan penugasan guru.");
    } finally {
      setSavingAssign(false);
    }
  }

  async function handleToggleAssignmentActive(asg: TeacherAssignment) {
    setError(null);
    try {
      await apiRequest(`/teaching/assignments/${asg.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !asg.active }),
      });
      notifySuccess(asg.active ? "Penugasan dinonaktifkan." : "Penugasan diaktifkan.");
      await loadAssignments();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal mengubah status penugasan.");
    }
  }

  // --- Subject Handlers ---
  async function handleSaveSubject(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!subjName.trim()) {
      setError("Nama mata pelajaran wajib diisi.");
      return;
    }
    setSavingSubject(true);
    try {
      if (editingSubjectId) {
        await apiRequest(`/teaching/subjects/${editingSubjectId}`, {
          method: "PATCH",
          body: JSON.stringify({
            code: subjCode.trim() || null,
            name: subjName.trim(),
          }),
        });
        notifySuccess("Mata pelajaran berhasil diperbarui.");
      } else {
        await apiRequest("/teaching/subjects", {
          method: "POST",
          body: JSON.stringify({
            code: subjCode.trim() || null,
            name: subjName.trim(),
          }),
        });
        notifySuccess("Mata pelajaran berhasil ditambahkan.");
      }
      setSubjCode("");
      setSubjName("");
      setEditingSubjectId(null);
      await loadMasterData();
      await loadAssignments();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menyimpan mata pelajaran.");
    } finally {
      setSavingSubject(false);
    }
  }

  async function handleToggleSubjectActive(subj: SubjectItem) {
    setError(null);
    try {
      await apiRequest(`/teaching/subjects/${subj.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !subj.active }),
      });
      await loadMasterData();
      await loadAssignments();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memperbarui mata pelajaran.");
    }
  }

  // --- Level Handlers ---
  async function handleCreateLevel(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (levelMaxGrade < levelMinGrade) {
      setError("Tingkat akhir harus >= tingkat awal.");
      return;
    }
    setSavingLevel(true);
    try {
      await apiRequest("/teaching/levels", {
        method: "POST",
        body: JSON.stringify({
          code: levelCode.trim(),
          name: levelName.trim(),
          min_grade: Number(levelMinGrade),
          max_grade: Number(levelMaxGrade),
        }),
      });
      setLevelCode("");
      setLevelName("");
      notifySuccess("Jenjang pendidikan berhasil ditambahkan.");
      await loadMasterData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menambahkan jenjang.");
    } finally {
      setSavingLevel(false);
    }
  }

  async function handleToggleLevelActive(lvl: EducationLevel) {
    setError(null);
    try {
      await apiRequest(`/teaching/levels/${lvl.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !lvl.active }),
      });
      await loadMasterData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal mengubah status jenjang.");
    }
  }

  // --- Classroom Handlers (reuses /classrooms) ---
  function startEditClassroom(c: ClassroomItem) {
    setEditingClassroomId(c.id);
    setClsName(c.name);
    setClsLevelId(c.education_level_id || "");
    setClsGradeLevel(c.grade_level ? String(c.grade_level) : "");
    setClsYear(c.academic_year || "2026/2027");
  }

  function resetClassroomForm() {
    setEditingClassroomId(null);
    setClsName("");
    setClsLevelId("");
    setClsGradeLevel("");
    setClsYear("2026/2027");
  }

  async function handleSaveClassroom(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!clsName.trim()) {
      setError("Nama kelas wajib diisi.");
      return;
    }
    setSavingClass(true);
    try {
      const payload = {
        name: clsName.trim(),
        education_level_id: clsLevelId || null,
        grade_level: clsGradeLevel ? Number(clsGradeLevel) : null,
        academic_year: clsYear.trim() || "2026/2027",
      };
      if (editingClassroomId) {
        await apiRequest(`/classrooms/${editingClassroomId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        notifySuccess("Data kelas berhasil diperbarui.");
      } else {
        await apiRequest("/classrooms", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        notifySuccess("Kelas baru berhasil ditambahkan.");
      }
      resetClassroomForm();
      await loadMasterData();
      await loadAssignments();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menyimpan kelas.");
    } finally {
      setSavingClass(false);
    }
  }

  async function handleToggleClassroomActive(c: ClassroomItem) {
    setError(null);
    try {
      await apiRequest(`/classrooms/${c.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !c.active }),
      });
      await loadMasterData();
      await loadAssignments();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memperbarui status kelas.");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Manajemen Akademik &amp; Guru</h1>
          <p className="text-sm text-slate-500">
            Kelola jenjang, kelas, mata pelajaran, dan penugasan guru per tahun ajaran.
          </p>
        </div>

        {tab === "assignments" && (
          <button
            type="button"
            onClick={openCreateAssignment}
            className="min-h-[42px] px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold flex items-center justify-center gap-1.5 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Penugasan</span>
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => setTab("assignments")}
          className={`px-4 py-2 rounded-full text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
            tab === "assignments"
              ? "bg-brand-600 text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <UserCheck className="w-4 h-4" />
          <span>Penugasan Guru</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("subjects")}
          className={`px-4 py-2 rounded-full text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
            tab === "subjects"
              ? "bg-brand-600 text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Mata Pelajaran</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("levels")}
          className={`px-4 py-2 rounded-full text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
            tab === "levels"
              ? "bg-brand-600 text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Jenjang &amp; Kelas</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
          {error}
        </div>
      )}

      {successMsg && (
        <div role="status" className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          {successMsg}
        </div>
      )}

      {/* TAB 1: PENUGASAN GURU */}
      {tab === "assignments" && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-surface-border p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
            <div className="relative md:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchGuru}
                onChange={(e) => setSearchGuru(e.target.value)}
                placeholder="Cari nama atau username guru..."
                className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <select
              value={filterLevelId}
              onChange={(e) => setFilterLevelId(e.target.value)}
              className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="">Semua Jenjang</option>
              {levels.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.code} — {l.name}
                </option>
              ))}
            </select>

            <select
              value={filterClassroomId}
              onChange={(e) => setFilterClassroomId(e.target.value)}
              className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="">Semua Kelas</option>
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={filterSubjectId}
              onChange={(e) => setFilterSubjectId(e.target.value)}
              className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="">Semua Mapel</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={filterYear}
              onChange={(e) => setFilterYear(e.target.value)}
              placeholder="Tahun ajaran (mis. 2026/2027)"
              className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm md:col-span-2"
            />
          </div>

          {teacherUsers.length === 0 && !loading && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
              Belum ada akun guru aktif (peran <strong>Pengguna / Guru</strong>). Buat akun terlebih dahulu di menu{" "}
              <strong>Pengaturan</strong>.
            </div>
          )}

          <div className="space-y-3">
            {loading ? (
              <div className="bg-white rounded-2xl border border-surface-border p-8 text-center text-sm text-slate-500">
                Memuat data penugasan...
              </div>
            ) : assignments.length === 0 ? (
              <div className="bg-white rounded-2xl border border-surface-border p-8 text-center text-sm text-slate-500">
                Belum ada penugasan guru yang sesuai filter.
              </div>
            ) : (
              assignments.map((asg) => (
                <div
                  key={asg.id}
                  className="bg-white rounded-2xl border border-surface-border p-4 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-slate-900 text-base">{asg.teacher_name}</h3>
                        <span className="text-xs text-slate-500">@{asg.teacher_username}</span>
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold">
                          {asg.education_level_code}
                        </span>
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">
                          TA {asg.academic_year}
                        </span>
                        {!asg.active && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-red-50 text-red-700 font-medium">
                            Nonaktif
                          </span>
                        )}
                      </div>
                      {asg.notes && <p className="text-xs text-slate-500 mt-1">{asg.notes}</p>}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditAssignment(asg)}
                        className="min-h-[36px] px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Ubah</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleAssignmentActive(asg)}
                        className="min-h-[36px] px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      >
                        {asg.active ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                        Kelas Diajar
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {asg.classrooms.map((c) => (
                          <span
                            key={c.id}
                            className={`text-xs px-2.5 py-1 rounded-lg border ${
                              c.active
                                ? "bg-slate-50 border-slate-200 text-slate-800"
                                : "bg-amber-50 border-amber-200 text-amber-800"
                            }`}
                          >
                            {c.name}
                            {!c.active ? " (Nonaktif)" : ""}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                        Mata Pelajaran
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {asg.subjects.map((s) => (
                          <span
                            key={s.id}
                            className={`text-xs px-2.5 py-1 rounded-lg border ${
                              s.active
                                ? "bg-rose-50 border-rose-200/80 text-rose-800"
                                : "bg-amber-50 border-amber-200 text-amber-800"
                            }`}
                          >
                            {s.code ? `[${s.code}] ` : ""}
                            {s.name}
                            {!s.active ? " (Nonaktif)" : ""}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: MATA PELAJARAN */}
      {tab === "subjects" && (
        <div className="space-y-4">
          <form
            onSubmit={handleSaveSubject}
            className="bg-white rounded-2xl border border-surface-border p-4 space-y-3"
          >
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-brand-600" />
              <span>{editingSubjectId ? "Ubah Mata Pelajaran" : "Tambah Mata Pelajaran"}</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={subjCode}
                onChange={(e) => setSubjCode(e.target.value)}
                placeholder="Kode (opsional, mis. MTK)"
                maxLength={30}
                className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
              />
              <input
                type="text"
                required
                value={subjName}
                onChange={(e) => setSubjName(e.target.value)}
                placeholder="Nama mata pelajaran"
                maxLength={120}
                className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm sm:col-span-2"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={savingSubject}
                className="min-h-[40px] px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold"
              >
                {savingSubject ? "Menyimpan..." : editingSubjectId ? "Simpan Perubahan" : "Tambah Mapel"}
              </button>
              {editingSubjectId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingSubjectId(null);
                    setSubjCode("");
                    setSubjName("");
                  }}
                  className="min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm text-slate-700"
                >
                  Batal
                </button>
              )}
            </div>
          </form>

          <div className="bg-white rounded-2xl border border-surface-border divide-y divide-slate-100">
            {subjects.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">Belum ada mata pelajaran.</p>
            ) : (
              subjects.map((s) => (
                <div key={s.id} className="p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-slate-900 truncate">
                      {s.code ? <span className="text-brand-600 font-semibold mr-1.5">[{s.code}]</span> : null}
                      {s.name}
                    </p>
                    <p className="text-xs text-slate-500">{s.active ? "Aktif" : "Nonaktif"}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSubjectId(s.id);
                        setSubjCode(s.code || "");
                        setSubjName(s.name);
                      }}
                      className="min-h-[36px] px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Ubah
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleSubjectActive(s)}
                      className="min-h-[36px] px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {s.active ? "Nonaktifkan" : "Aktifkan"}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: JENJANG & KELAS */}
      {tab === "levels" && (
        <div className="space-y-5">
          {/* Jenjang Section */}
          <div className="space-y-3">
            <form
              onSubmit={handleCreateLevel}
              className="bg-white rounded-2xl border border-surface-border p-4 space-y-3"
            >
              <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-brand-600" />
                <span>Tambah Jenjang Pendidikan</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={levelCode}
                  onChange={(e) => setLevelCode(e.target.value)}
                  placeholder="Kode (mis. SMA)"
                  maxLength={20}
                  className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
                />
                <input
                  type="text"
                  required
                  value={levelName}
                  onChange={(e) => setLevelName(e.target.value)}
                  placeholder="Nama jenjang"
                  maxLength={80}
                  className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
                />
                <input
                  type="number"
                  min={1}
                  max={12}
                  required
                  value={levelMinGrade}
                  onChange={(e) => setLevelMinGrade(Number(e.target.value))}
                  placeholder="Tingkat awal"
                  className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
                />
                <input
                  type="number"
                  min={1}
                  max={12}
                  required
                  value={levelMaxGrade}
                  onChange={(e) => setLevelMaxGrade(Number(e.target.value))}
                  placeholder="Tingkat akhir"
                  className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={savingLevel}
                className="min-h-[40px] px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold"
              >
                {savingLevel ? "Menyimpan..." : "Tambah Jenjang"}
              </button>
            </form>

            <div className="bg-white rounded-2xl border border-surface-border divide-y divide-slate-100">
              {levels.map((l) => (
                <div key={l.id} className="p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-sm text-slate-900">
                      <span className="font-bold text-indigo-700 mr-1.5">{l.code}</span> — {l.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      Tingkat kelas {l.min_grade}–{l.max_grade} · {l.active ? "Aktif" : "Nonaktif"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleLevelActive(l)}
                    className="min-h-[36px] px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {l.active ? "Nonaktifkan" : "Aktifkan"}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Classrooms Section (reuses existing classrooms table) */}
          <div className="space-y-3">
            <form
              onSubmit={handleSaveClassroom}
              className="bg-white rounded-2xl border border-surface-border p-4 space-y-3"
            >
              <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-brand-600" />
                <span>{editingClassroomId ? "Ubah Kelas & Jenjang" : "Tambah Kelas Baru"}</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={clsName}
                  onChange={(e) => setClsName(e.target.value)}
                  placeholder="Nama kelas (mis. 7A Finland)"
                  className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
                />
                <select
                  value={clsLevelId}
                  onChange={(e) => {
                    setClsLevelId(e.target.value);
                    setClsGradeLevel("");
                  }}
                  className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="">-- Pilih Jenjang --</option>
                  {activeLevels.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.code} ({l.min_grade}–{l.max_grade})
                    </option>
                  ))}
                </select>
                <select
                  value={clsGradeLevel}
                  onChange={(e) => setClsGradeLevel(e.target.value)}
                  className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="">-- Tingkat --</option>
                  {selectedClsLevel
                    ? Array.from(
                        { length: selectedClsLevel.max_grade - selectedClsLevel.min_grade + 1 },
                        (_, idx) => selectedClsLevel.min_grade + idx
                      ).map((g) => (
                        <option key={g} value={g}>
                          Kelas {g}
                        </option>
                      ))
                    : Array.from({ length: 12 }, (_, idx) => idx + 1).map((g) => (
                        <option key={g} value={g}>
                          Kelas {g}
                        </option>
                      ))}
                </select>
                <input
                  type="text"
                  value={clsYear}
                  onChange={(e) => setClsYear(e.target.value)}
                  placeholder="Tahun ajaran"
                  className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={savingClass}
                  className="min-h-[40px] px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold"
                >
                  {savingClass ? "Menyimpan..." : editingClassroomId ? "Simpan Kelas" : "Tambah Kelas"}
                </button>
                {editingClassroomId && (
                  <button
                    type="button"
                    onClick={resetClassroomForm}
                    className="min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm text-slate-700"
                  >
                    Batal
                  </button>
                )}
              </div>
            </form>

            <div className="bg-white rounded-2xl border border-surface-border divide-y divide-slate-100">
              {classrooms.length === 0 ? (
                <p className="p-6 text-center text-sm text-slate-500">Belum ada kelas.</p>
              ) : (
                classrooms.map((c) => (
                  <div key={c.id} className="p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-sm text-slate-900 truncate">
                        {c.name}{" "}
                        {c.education_level_code && (
                          <span className="ml-1 text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                            {c.education_level_code}
                            {c.grade_level ? ` · Kelas ${c.grade_level}` : ""}
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500">
                        TA {c.academic_year} · {c.student_count} siswa · {c.active ? "Aktif" : "Nonaktif"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditClassroom(c)}
                        className="min-h-[36px] px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Ubah
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleClassroomActive(c)}
                        className="min-h-[36px] px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        {c.active ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL FORM PENUGASAN GURU */}
      {showAssignForm && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl max-h-[90dvh] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                {editingAssignmentId ? "Ubah Penugasan Guru" : "Tambah Penugasan Guru"}
              </h2>
              <button
                type="button"
                onClick={() => setShowAssignForm(false)}
                className="w-8 h-8 rounded-full text-slate-500 hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAssignment} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Guru (Akun Pengguna) *
                  </label>
                  <select
                    required
                    disabled={Boolean(editingAssignmentId)}
                    value={formTeacherId}
                    onChange={(e) => setFormTeacherId(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white disabled:bg-slate-100"
                  >
                    <option value="">-- Pilih Guru --</option>
                    {teacherUsers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} (@{t.username})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jenjang Pendidikan *
                  </label>
                  <select
                    required
                    value={formLevelId}
                    onChange={(e) => {
                      setFormLevelId(e.target.value);
                      setFormClassroomIds([]);
                    }}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="">-- Pilih Jenjang --</option>
                    {activeLevels.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.code} — {l.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tahun Ajaran *
                </label>
                <input
                  type="text"
                  required
                  value={formYear}
                  onChange={(e) => setFormYear(e.target.value)}
                  placeholder="2026/2027"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Pilih Kelas (bisa lebih dari satu) *
                </label>
                {availableClassroomsForForm.length === 0 ? (
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                    Belum ada kelas aktif untuk jenjang ini. Atur jenjang kelas di tab Jenjang &amp; Kelas.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {availableClassroomsForForm.map((c) => {
                      const selected = formClassroomIds.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setFormClassroomIds((prev) => toggleSelection(prev, c.id))}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-colors ${
                            selected
                              ? "bg-indigo-600 border-indigo-600 text-white"
                              : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {selected && <Check className="w-3.5 h-3.5" />}
                          <span>{c.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Pilih Mata Pelajaran (bisa lebih dari satu) *
                </label>
                {activeSubjects.length === 0 ? (
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                    Belum ada mata pelajaran aktif. Tambahkan di tab Mata Pelajaran.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {activeSubjects.map((s) => {
                      const selected = formSubjectIds.includes(s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setFormSubjectIds((prev) => toggleSelection(prev, s.id))}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-colors ${
                            selected
                              ? "bg-rose-500 border-rose-500 text-white"
                              : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {selected && <Check className="w-3.5 h-3.5" />}
                          <span>{s.code ? `[${s.code}] ${s.name}` : s.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Catatan (opsional)
                </label>
                <input
                  type="text"
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Contoh: Guru pengampu kelas pagi"
                  maxLength={255}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAssignForm(false)}
                  className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-sm font-medium text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingAssign}
                  className="min-h-[42px] px-5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-semibold"
                >
                  {savingAssign ? "Menyimpan..." : "Simpan Penugasan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
