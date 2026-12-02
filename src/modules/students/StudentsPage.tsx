import React, { useCallback, useEffect, useState } from "react";
import { FileSpreadsheet, Plus, Search, UserCheck, UserX } from "lucide-react";
import { apiRequest, ApiError } from "../../lib/api";
import { useAuth } from "../auth/AuthContext";
import { ImportWizardModal } from "./ImportWizardModal";

interface Classroom {
  id: string;
  name: string;
  homeroom_teacher: string | null;
  student_count: number;
}

interface Student {
  id: string;
  name: string;
  classroom_id: string;
  classroom_name: string;
  active: boolean;
}

interface StudentListResponse {
  items: Student[];
  total: number;
  page: number;
  page_size: number;
}

export function StudentsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [classroomId, setClassroomId] = useState("");
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<"all" | "true" | "false">("true");
  const [page, setPage] = useState(1);

  const [students, setStudents] = useState<Student[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showImport, setShowImport] = useState(false);
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [newName, setNewName] = useState("");
  const [newClassId, setNewClassId] = useState("");
  const [newClassName, setNewClassName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const clsList = await apiRequest<Classroom[]>("/classrooms");
      setClassrooms(clsList);
      if (!newClassId && clsList.length > 0) {
        setNewClassId(clsList[0].id);
      }

      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("page_size", "40");
      if (classroomId) params.set("classroom_id", classroomId);
      if (search.trim()) params.set("q", search.trim());
      if (activeFilter !== "all") params.set("active", activeFilter);

      const res = await apiRequest<StudentListResponse>(`/students?${params.toString()}`);
      setStudents(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memuat data siswa.");
    } finally {
      setLoading(false);
    }
  }, [classroomId, search, activeFilter, page, newClassId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleToggleActive(student: Student) {
    try {
      await apiRequest(`/students/${student.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !student.active }),
      });
      loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal mengubah status siswa.");
    }
  }

  async function handleAddStudent(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      let targetClassId = newClassId;
      if (newClassName.trim()) {
        const created = await apiRequest<Classroom>("/classrooms", {
          method: "POST",
          body: JSON.stringify({ name: newClassName.trim() }),
        });
        targetClassId = created.id;
      }
      await apiRequest("/students", {
        method: "POST",
        body: JSON.stringify({ name: newName.trim(), classroom_id: targetClassId }),
      });
      setNewName("");
      setNewClassName("");
      setShowAddStudent(false);
      loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menambah siswa.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Data Siswa</h1>
          <p className="text-sm text-slate-500">Total {total} siswa sesuai filter.</p>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAddStudent(true)}
              className="min-h-[42px] px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-800 flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Siswa</span>
            </button>
            <button
              type="button"
              onClick={() => setShowImport(true)}
              className="min-h-[42px] px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Impor Spreadsheet</span>
            </button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-surface-border p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label htmlFor="st-search" className="block text-xs font-medium text-slate-600 mb-1">
            Cari Nama
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="st-search"
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Nama siswa..."
              className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>
        </div>

        <div>
          <label htmlFor="st-class" className="block text-xs font-medium text-slate-600 mb-1">
            Kelas
          </label>
          <select
            id="st-class"
            value={classroomId}
            onChange={(e) => {
              setClassroomId(e.target.value);
              setPage(1);
            }}
            className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="">Semua Kelas</option>
            {classrooms.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.student_count})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="st-active" className="block text-xs font-medium text-slate-600 mb-1">
            Status Siswa
          </label>
          <select
            id="st-active"
            value={activeFilter}
            onChange={(e) => {
              setActiveFilter(e.target.value as "all" | "true" | "false");
              setPage(1);
            }}
            className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="true">Aktif</option>
            <option value="false">Nonaktif</option>
            <option value="all">Semua</option>
          </select>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-surface-border p-8 text-center text-sm text-slate-500">
          Memuat data siswa...
        </div>
      ) : students.length === 0 ? (
        <div className="bg-white rounded-2xl border border-surface-border p-8 text-center text-sm text-slate-500">
          Belum ada data siswa yang cocok.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-surface-border divide-y divide-slate-100">
          {students.map((s) => (
            <div key={s.id} className="p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium text-sm text-slate-900 truncate">{s.name}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {s.classroom_name} ·{" "}
                  <span className={s.active ? "text-green-700 font-medium" : "text-slate-400"}>
                    {s.active ? "Aktif" : "Nonaktif"}
                  </span>
                </p>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => handleToggleActive(s)}
                  className={`min-h-[38px] px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 shrink-0 ${
                    s.active
                      ? "border-slate-200 text-slate-700 hover:bg-slate-50"
                      : "border-green-200 text-green-700 bg-green-50 hover:bg-green-100"
                  }`}
                >
                  {s.active ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                  <span>{s.active ? "Nonaktifkan" : "Aktifkan"}</span>
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {total > 40 && (
        <div className="flex items-center justify-between text-sm">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="min-h-[40px] px-4 rounded-xl border border-slate-300 bg-white disabled:opacity-50"
          >
            Sebelumnya
          </button>
          <span className="text-slate-600">Halaman {page}</span>
          <button
            type="button"
            disabled={page * 40 >= total}
            onClick={() => setPage((p) => p + 1)}
            className="min-h-[40px] px-4 rounded-xl border border-slate-300 bg-white disabled:opacity-50"
          >
            Berikutnya
          </button>
        </div>
      )}

      {showImport && (
        <ImportWizardModal onClose={() => setShowImport(false)} onImported={loadData} />
      )}

      {showAddStudent && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <form onSubmit={handleAddStudent} className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Tambah Siswa Baru</h2>
            <div>
              <label htmlFor="add-name" className="block text-xs font-medium text-slate-700 mb-1">
                Nama Siswa
              </label>
              <input
                id="add-name"
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
                placeholder="Nama lengkap siswa"
              />
            </div>
            {classrooms.length > 0 && (
              <div>
                <label htmlFor="add-cls" className="block text-xs font-medium text-slate-700 mb-1">
                  Pilih Kelas
                </label>
                <select
                  id="add-cls"
                  value={newClassId}
                  onChange={(e) => setNewClassId(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {classrooms.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label htmlFor="add-new-cls" className="block text-xs font-medium text-slate-700 mb-1">
                Atau Buat Kelas Baru (opsional)
              </label>
              <input
                id="add-new-cls"
                type="text"
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
                placeholder="mis. Primary 4"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddStudent(false)}
                className="min-h-[40px] px-4 rounded-xl border border-slate-300 text-sm"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[40px] px-4 rounded-xl bg-brand-600 text-white text-sm font-semibold"
              >
                {submitting ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
