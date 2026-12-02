import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Upload, X } from "lucide-react";
import { apiRequest, ApiError } from "../../lib/api";

interface PreviewRow {
  row_number: number;
  name: string;
  classroom_name: string;
  status: "new" | "duplicate_in_db";
}

interface ErrorRow {
  row_number: number;
  raw_name: string | null;
  classroom_name: string | null;
  reason: string;
}

interface PreviewResponse {
  filename: string;
  template_type: "ggis_xlsx" | "tabular";
  detected_headers: string[];
  detected_classroom: string | null;
  detected_homeroom_teacher: string | null;
  total_rows: number;
  valid_count: number;
  new_count: number;
  duplicate_count: number;
  error_count: number;
  preview_rows: PreviewRow[];
  errors: ErrorRow[];
}

interface CommitResponse {
  filename: string;
  inserted_count: number;
  updated_count: number;
  skipped_count: number;
  error_count: number;
}

export function ImportWizardModal({
  onClose,
  onImported,
}: {
  onClose: () => void;
  onImported: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<"auto" | "ggis_xlsx" | "tabular">("auto");
  const [nameCol, setNameCol] = useState("");
  const [classroomCol, setClassroomCol] = useState("");
  const [defaultClassroom, setDefaultClassroom] = useState("");
  const [conflictPolicy, setConflictPolicy] = useState<"skip" | "update" | "abort">("skip");

  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [result, setResult] = useState<CommitResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePreview(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Pilih berkas .xlsx atau .csv terlebih dahulu.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("mode", mode);
      if (nameCol) fd.append("name_col", nameCol);
      if (classroomCol) fd.append("classroom_col", classroomCol);
      if (defaultClassroom) fd.append("default_classroom", defaultClassroom);

      const res = await apiRequest<PreviewResponse>("/imports/preview", {
        method: "POST",
        body: fd,
      });
      setPreview(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memproses pratinjau.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCommit() {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("conflict_policy", conflictPolicy);
      fd.append("mode", mode);
      if (nameCol) fd.append("name_col", nameCol);
      if (classroomCol) fd.append("classroom_col", classroomCol);
      if (defaultClassroom) fd.append("default_classroom", defaultClassroom);

      const res = await apiRequest<CommitResponse>("/imports/commit", {
        method: "POST",
        body: fd,
      });
      setResult(res);
      onImported();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal mengimpor data.");
    } finally {
      setLoading(false);
    }
  }

  function downloadErrorsCsv() {
    if (!preview || preview.errors.length === 0) return;
    const lines = [
      ["Baris", "Nama", "Kelas", "Alasan"].join(","),
      ...preview.errors.map((e) =>
        [
          e.row_number,
          `"${(e.raw_name || "").replace(/"/g, '""')}"`,
          `"${(e.classroom_name || "").replace(/"/g, '""')}"`,
          `"${e.reason.replace(/"/g, '""')}"`,
        ].join(",")
      ),
    ];
    const blob = new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `error_impor_${preview.filename}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white rounded-2xl max-w-2xl w-full p-5 shadow-xl space-y-4 my-auto">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-brand-600" />
            <h2 className="text-lg font-bold text-slate-900">Impor Data Siswa (XLSX / CSV)</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-9 h-9 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
            {error}
          </div>
        )}

        {result ? (
          <div className="space-y-4 py-2">
            <div className="flex items-center gap-3 text-green-700">
              <CheckCircle2 className="w-7 h-7 shrink-0" />
              <div>
                <h3 className="font-bold text-base">Impor Selesai</h3>
                <p className="text-sm text-slate-600">Berkas: {result.filename}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">
              <div className="p-3 rounded-xl bg-green-50 text-green-900">
                Masuk Baru: <strong>{result.inserted_count}</strong>
              </div>
              <div className="p-3 rounded-xl bg-blue-50 text-blue-900">
                Diperbarui: <strong>{result.updated_count}</strong>
              </div>
              <div className="p-3 rounded-xl bg-slate-100 text-slate-800">
                Dilewati: <strong>{result.skipped_count}</strong>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 text-amber-900">
                Error Baris: <strong>{result.error_count}</strong>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-5 rounded-xl bg-brand-600 text-white text-sm font-semibold"
              >
                Selesai
              </button>
            </div>
          </div>
        ) : !preview ? (
          <form onSubmit={handlePreview} className="space-y-4">
            <div>
              <label htmlFor="imp-file" className="block text-sm font-medium text-slate-700 mb-1">
                Pilih Berkas Spreadsheet (.xlsx atau .csv)
              </label>
              <input
                id="imp-file"
                type="file"
                accept=".xlsx,.xlsm,.csv"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="block w-full text-sm text-slate-700 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="imp-mode" className="block text-xs font-medium text-slate-600 mb-1">
                  Format Berkas
                </label>
                <select
                  id="imp-mode"
                  value={mode}
                  onChange={(e) => setMode(e.target.value as "auto" | "ggis_xlsx" | "tabular")}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="auto">Deteksi Otomatis (Disarankan)</option>
                  <option value="ggis_xlsx">Template Daftar Hadir Sekolah (.xlsx)</option>
                  <option value="tabular">Tabel Datar (CSV / XLSX)</option>
                </select>
              </div>
              <div>
                <label htmlFor="imp-def-cls" className="block text-xs font-medium text-slate-600 mb-1">
                  Kelas Default (opsional untuk CSV datar)
                </label>
                <input
                  id="imp-def-cls"
                  type="text"
                  value={defaultClassroom}
                  onChange={(e) => setDefaultClassroom(e.target.value)}
                  placeholder="mis. Primary 4"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            {mode === "tabular" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="imp-name-col" className="block text-xs font-medium text-slate-600 mb-1">
                    Nama Kolom Siswa (opsional)
                  </label>
                  <input
                    id="imp-name-col"
                    type="text"
                    value={nameCol}
                    onChange={(e) => setNameCol(e.target.value)}
                    placeholder="Nama Siswa"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="imp-cls-col" className="block text-xs font-medium text-slate-600 mb-1">
                    Nama Kolom Kelas (opsional)
                  </label>
                  <input
                    id="imp-cls-col"
                    type="text"
                    value={classroomCol}
                    onChange={(e) => setClassroomCol(e.target.value)}
                    placeholder="Kelas"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-sm font-medium"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={loading || !file}
                className="min-h-[42px] px-4 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-1.5"
              >
                <Upload className="w-4 h-4" />
                <span>{loading ? "Memeriksa..." : "Pratinjau Data"}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-100 text-slate-800">
                Total Baris: <strong>{preview.total_rows}</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-green-50 text-green-900">
                Siswa Baru: <strong>{preview.new_count}</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-amber-50 text-amber-900">
                Calon Duplikat: <strong>{preview.duplicate_count}</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-red-50 text-red-900">
                Bermasalah: <strong>{preview.error_count}</strong>
              </div>
            </div>

            {preview.detected_classroom && (
              <p className="text-xs text-slate-600">
                Kelas terdeteksi: <strong>{preview.detected_classroom}</strong>
                {preview.detected_homeroom_teacher ? ` · Wali Kelas: ${preview.detected_homeroom_teacher}` : ""}
              </p>
            )}

            {preview.errors.length > 0 && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-amber-900">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Ditemukan {preview.errors.length} baris bermasalah.</span>
                </div>
                <button
                  type="button"
                  onClick={downloadErrorsCsv}
                  className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-xs font-semibold text-amber-900 flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh Error CSV</span>
                </button>
              </div>
            )}

            <div className="max-h-52 overflow-y-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 sticky top-0">
                  <tr>
                    <th className="p-2.5">Baris</th>
                    <th className="p-2.5">Nama Siswa</th>
                    <th className="p-2.5">Kelas</th>
                    <th className="p-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {preview.preview_rows.slice(0, 50).map((r) => (
                    <tr key={`${r.row_number}-${r.name}`}>
                      <td className="p-2.5 text-slate-500">{r.row_number}</td>
                      <td className="p-2.5 font-medium text-slate-900">{r.name}</td>
                      <td className="p-2.5 text-slate-600">{r.classroom_name}</td>
                      <td className="p-2.5">
                        {r.status === "new" ? (
                          <span className="text-green-700 font-semibold">Baru</span>
                        ) : (
                          <span className="text-amber-700 font-semibold">Duplikat</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div>
              <label htmlFor="imp-policy" className="block text-xs font-medium text-slate-700 mb-1">
                Kebijakan Jika Ada Duplikat
              </label>
              <select
                id="imp-policy"
                value={conflictPolicy}
                onChange={(e) => setConflictPolicy(e.target.value as "skip" | "update" | "abort")}
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="skip">Lewati duplikat (pertahankan data lama)</option>
                <option value="update">Perbarui data yang sudah ada</option>
                <option value="abort">Batalkan impor jika ada duplikat atau error</option>
              </select>
            </div>

            <div className="flex justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-sm font-medium"
              >
                Kembali
              </button>
              <button
                type="button"
                disabled={loading || preview.valid_count === 0}
                onClick={handleCommit}
                className="min-h-[42px] px-5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-semibold"
              >
                {loading ? "Mengimpor..." : "Konfirmasi Impor"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
