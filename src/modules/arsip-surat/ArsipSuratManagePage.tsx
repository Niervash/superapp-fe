import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertCircle,
  Archive,
  CalendarDays,
  Download,
  FileText,
  Info,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Upload,
  X,
} from "lucide-react";
import { ApiError, apiRequest } from "../../lib/api";
import {
  ArsipFilterPanel,
  LatestLetterCard,
  arsipInputClass,
  arsipLabelClass,
} from "./ArsipSuratParts";
import { openOrDownloadArsipDocument, type DocumentAction } from "./documents";
import {
  ARSIP_STATUS_OPTIONS,
  DOCUMENT_ACCESS_OPTIONS,
  EMPTY_ARSIP_FILTERS,
  accessBadgeClass,
  accessLabel,
  buildArsipQuery,
  formatFileSize,
  formatLetterDate,
  statusBadgeClass,
  type ArsipFilters,
  type ArsipStatus,
  type ArsipSurat,
  type DocumentAccess,
} from "./types";

interface FormState {
  letter_number: string;
  letter_date: string;
  subject: string;
  status: ArsipStatus;
  document_access: DocumentAccess;
}

const EMPTY_FORM: FormState = {
  letter_number: "",
  letter_date: "",
  subject: "",
  status: "Draft",
  document_access: "hanya_tu",
};

const ALLOWED_FILE_EXTENSIONS = /\.(pdf|doc|docx)$/i;
const MAX_FILE_SIZE = 10 * 1024 * 1024;

export function ArsipSuratManagePage() {
  const [filters, setFilters] = useState<ArsipFilters>(EMPTY_ARSIP_FILTERS);
  const [rows, setRows] = useState<ArsipSurat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const [latest, setLatest] = useState<ArsipSurat | null>(null);
  const [latestLoading, setLatestLoading] = useState(true);
  const [latestError, setLatestError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ArsipSurat | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadLatest = useCallback(async () => {
    setLatestLoading(true);
    setLatestError(null);
    try {
      const data = await apiRequest<ArsipSurat | null>("/arsip-surat/latest");
      setLatest(data);
    } catch (err) {
      setLatestError(
        err instanceof ApiError ? err.message : "Gagal memuat nomor surat terakhir."
      );
    } finally {
      setLatestLoading(false);
    }
  }, []);

  const loadRows = useCallback(async () => {
    if (filters.date_from && filters.date_to && filters.date_from > filters.date_to) {
      setRows([]);
      setError("Tanggal mulai tidak boleh melebihi tanggal akhir.");
      setLoading(false);
      return;
    }
    if (filters.year.trim()) {
      const year = Number(filters.year);
      if (!Number.isInteger(year) || year < 1900 || year > 2100) {
        setRows([]);
        setError("Tahun surat harus berupa angka antara 1900 dan 2100.");
        setLoading(false);
        return;
      }
    }
    setLoading(true);
    setError(null);
    try {
      const query = buildArsipQuery(filters);
      const data = await apiRequest<ArsipSurat[]>(`/arsip-surat?${query}`);
      setRows(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memuat arsip surat.");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void loadLatest();
  }, [loadLatest]);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  const hasActiveFilters = Object.values(filters).some((value) => value.trim() !== "");
  const refreshing = loading || latestLoading;

  function updateFilter(field: keyof ArsipFilters, value: string) {
    setFilters((prev) => ({ ...prev, [field]: value }));
    setActionError(null);
  }

  function resetFilters() {
    setFilters(EMPTY_ARSIP_FILTERS);
    setActionError(null);
  }

  function resetFileInput() {
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function openCreateForm() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setSelectedFile(null);
    resetFileInput();
    setFormError(null);
    setFormOpen(true);
  }

  function openEditForm(surat: ArsipSurat) {
    setEditing(surat);
    setForm({
      letter_number: surat.letter_number,
      letter_date: surat.letter_date,
      subject: surat.subject,
      status: surat.status,
      document_access: surat.document_access,
    });
    setSelectedFile(null);
    resetFileInput();
    setFormError(null);
    setFormOpen(true);
  }

  function closeForm() {
    if (saving) return;
    setFormOpen(false);
    setEditing(null);
    setSelectedFile(null);
    resetFileInput();
    setFormError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    const letterNumber = form.letter_number.trim();
    const subject = form.subject.trim();
    if (!letterNumber) {
      setFormError("Nomor surat wajib diisi.");
      return;
    }
    if (!form.letter_date) {
      setFormError("Tanggal surat wajib diisi.");
      return;
    }
    if (!subject) {
      setFormError("Perihal surat wajib diisi.");
      return;
    }
    if (form.status === "Diterbitkan" && !selectedFile && !editing?.has_document) {
      setFormError("Dokumen wajib diunggah untuk surat berstatus Diterbitkan.");
      return;
    }
    if (selectedFile) {
      if (!ALLOWED_FILE_EXTENSIONS.test(selectedFile.name)) {
        setFormError("Format dokumen harus PDF, DOC, atau DOCX.");
        return;
      }
      if (selectedFile.size > MAX_FILE_SIZE) {
        setFormError("Ukuran dokumen maksimal 10 MB.");
        return;
      }
    }

    const payload = new FormData();
    payload.append("letter_number", letterNumber);
    payload.append("letter_date", form.letter_date);
    payload.append("subject", subject);
    payload.append("status", form.status);
    payload.append("document_access", form.document_access);
    if (selectedFile) payload.append("document", selectedFile);

    setSaving(true);
    try {
      await apiRequest<ArsipSurat>(
        editing ? `/arsip-surat/${editing.id}` : "/arsip-surat",
        {
          method: editing ? "PATCH" : "POST",
          body: payload,
        }
      );
      setFormOpen(false);
      setEditing(null);
      setSelectedFile(null);
      resetFileInput();
      setFormError(null);
      setActionError(null);
      await Promise.all([loadRows(), loadLatest()]);
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "Gagal menyimpan arsip surat."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDocument(surat: ArsipSurat, action: DocumentAction) {
    const key = `${action}-${surat.id}`;
    setBusyAction(key);
    setActionError(null);
    try {
      await openOrDownloadArsipDocument(surat, action);
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Gagal membuka dokumen surat."
      );
    } finally {
      setBusyAction(null);
    }
  }

  const selectedAccessDescription =
    DOCUMENT_ACCESS_OPTIONS.find((option) => option.value === form.document_access)
      ?.description || "";

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
            Area TU
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Archive className="w-6 h-6 text-teal-600 shrink-0" />
            Arsip Surat
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Catat nomor surat secara manual, kelola status, akses, dan dokumen surat
            sekolah.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              void loadLatest();
              void loadRows();
            }}
            disabled={refreshing}
            className="min-h-[40px] px-4 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            Muat Ulang
          </button>
          <button
            type="button"
            onClick={openCreateForm}
            className="min-h-[40px] px-4 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700 flex items-center justify-center gap-2 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Tambah Surat
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs sm:text-sm text-slate-700 flex items-start gap-2">
        <Info className="w-4 h-4 mt-0.5 shrink-0 text-teal-600" />
        <span>
          Nomor surat diinput manual dan bersifat unik. Nomor yang sudah tercatat—termasuk
          pada surat <strong>Dibatalkan</strong> atau <strong>Tidak Terpakai</strong>—tidak
          dapat digunakan ulang, dan arsip tidak dapat dihapus.
        </span>
      </div>

      <LatestLetterCard
        latest={latest}
        loading={latestLoading}
        error={latestError}
        onRetry={() => void loadLatest()}
        onOpen={(surat) => void handleDocument(surat, "open")}
        busyAction={busyAction}
        hint="Nomor surat terakhir berstatus Diterbitkan akan tampil di sini."
      />

      <ArsipFilterPanel
        filters={filters}
        onChange={updateFilter}
        onReset={resetFilters}
        hasActiveFilters={hasActiveFilters}
        showManagementFilters
      />

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-800">Daftar Arsip Surat</h2>
          <span className="text-xs font-semibold text-slate-500">
            {loading ? "Memuat..." : `${rows.length} surat ditemukan`}
          </span>
        </div>

        {loading ? (
          <div className="py-14 flex flex-col items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
            Memuat arsip surat...
          </div>
        ) : rows.length === 0 ? (
          <div className="py-14 px-4 text-center">
            <Archive className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">
              Tidak ada arsip surat yang sesuai
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {hasActiveFilters
                ? "Coba ubah atau reset filter untuk melihat arsip lainnya."
                : "Belum ada arsip surat. Tambahkan surat pertama melalui tombol Tambah Surat."}
            </p>
            {!hasActiveFilters && (
              <button
                type="button"
                onClick={openCreateForm}
                className="mt-4 min-h-[38px] px-4 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Tambah Surat
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1060px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Nomor &amp; Tanggal Surat</th>
                  <th className="px-4 py-3 font-semibold">Perihal</th>
                  <th className="px-4 py-3 font-semibold">Status &amp; Akses</th>
                  <th className="px-4 py-3 font-semibold">Dokumen</th>
                  <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((surat) => (
                  <tr key={surat.id} className="hover:bg-slate-50/70 align-top">
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-slate-900 whitespace-nowrap">
                        {surat.letter_number}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1 whitespace-nowrap">
                        <CalendarDays className="w-3.5 h-3.5" />
                        {formatLetterDate(surat.letter_date)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-800 max-w-[260px]">
                        {surat.subject}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${statusBadgeClass(
                            surat.status
                          )}`}
                        >
                          {surat.status}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${accessBadgeClass(
                            surat.document_access
                          )}`}
                        >
                          {accessLabel(surat.document_access)}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      {surat.has_document ? (
                        <div className="flex items-start gap-2">
                          <FileText className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-800 max-w-[180px] truncate">
                              {surat.document_original_name || "Dokumen surat"}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {formatFileSize(surat.document_size)}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">Belum ada dokumen</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEditForm(surat)}
                          aria-label={`Edit arsip ${surat.letter_number}`}
                          className="min-h-[34px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        {surat.has_document && (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleDocument(surat, "open")}
                              disabled={busyAction === `open-${surat.id}`}
                              className="min-h-[34px] px-2.5 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 disabled:opacity-60 flex items-center gap-1.5 whitespace-nowrap"
                            >
                              {busyAction === `open-${surat.id}` ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <FileText className="w-3.5 h-3.5" />
                              )}
                              Buka
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDocument(surat, "download")}
                              disabled={busyAction === `download-${surat.id}`}
                              aria-label={`Unduh dokumen ${surat.letter_number}`}
                              title="Unduh dokumen"
                              className="min-h-[34px] w-[34px] rounded-lg border border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100 disabled:opacity-60 flex items-center justify-center"
                            >
                              {busyAction === `download-${surat.id}` ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Download className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="arsip-form-title"
          onClick={closeForm}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 bg-white border-b border-slate-100 px-5 py-4 flex items-start justify-between gap-3 z-10">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
                  {editing ? "Edit Arsip" : "Arsip Baru"}
                </p>
                <h2
                  id="arsip-form-title"
                  className="text-lg font-extrabold text-slate-900 mt-0.5"
                >
                  {editing ? "Edit Surat" : "Tambah Surat"}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                aria-label="Tutup formulir"
                className="w-9 h-9 rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800 flex items-center justify-center shrink-0 disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-900 leading-relaxed">
                Nomor surat diisi manual dan tidak dapat digunakan ulang setelah tersimpan,
                termasuk jika surat dibatalkan atau nomor tidak terpakai. Tidak ada tindakan
                hapus arsip.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="arsip-form-number" className={arsipLabelClass}>
                    Nomor Surat <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="arsip-form-number"
                    type="text"
                    required
                    maxLength={120}
                    disabled={editing !== null}
                    value={form.letter_number}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, letter_number: e.target.value }))
                    }
                    placeholder="Contoh: 001/TU/2026"
                    className={`${arsipInputClass} disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed`}
                  />
                  {editing && (
                    <p className="text-[11px] text-slate-500 mt-1.5">
                      Nomor surat tidak dapat diubah setelah tersimpan agar tidak ada nomor
                      yang dapat digunakan ulang.
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="arsip-form-date" className={arsipLabelClass}>
                    Tanggal Surat <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="arsip-form-date"
                    type="date"
                    required
                    value={form.letter_date}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, letter_date: e.target.value }))
                    }
                    className={arsipInputClass}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="arsip-form-subject" className={arsipLabelClass}>
                    Perihal <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="arsip-form-subject"
                    type="text"
                    required
                    maxLength={500}
                    value={form.subject}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, subject: e.target.value }))
                    }
                    placeholder="Contoh: Undangan Rapat Guru"
                    className={arsipInputClass}
                  />
                </div>

                <div>
                  <label htmlFor="arsip-form-status" className={arsipLabelClass}>
                    Status Surat
                  </label>
                  <select
                    id="arsip-form-status"
                    value={form.status}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        status: e.target.value as ArsipStatus,
                      }))
                    }
                    className={arsipInputClass}
                  >
                    {ARSIP_STATUS_OPTIONS.map((statusValue) => (
                      <option key={statusValue} value={statusValue}>
                        {statusValue}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="arsip-form-access" className={arsipLabelClass}>
                    Akses Dokumen
                  </label>
                  <select
                    id="arsip-form-access"
                    value={form.document_access}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        document_access: e.target.value as DocumentAccess,
                      }))
                    }
                    className={arsipInputClass}
                  >
                    {DOCUMENT_ACCESS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                    {selectedAccessDescription}
                  </p>
                </div>
              </div>

              <div>
                <label htmlFor="arsip-form-document" className={arsipLabelClass}>
                  Dokumen Surat (PDF, DOC, DOCX — maks. 10 MB)
                  {form.status === "Diterbitkan" && !editing?.has_document && (
                    <span className="text-rose-600"> *</span>
                  )}
                </label>
                {editing?.has_document && (
                  <div className="mb-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700 flex items-start gap-2">
                    <FileText className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" />
                    <div>
                      <p className="font-semibold text-slate-800 break-words">
                        Dokumen saat ini: {editing.document_original_name || "Dokumen surat"}
                      </p>
                      <p className="text-slate-500 mt-0.5">
                        {formatFileSize(editing.document_size)} — pilih file baru hanya jika
                        ingin mengganti dokumen.
                      </p>
                    </div>
                  </div>
                )}
                <label
                  htmlFor="arsip-form-document"
                  className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3.5 py-3 cursor-pointer hover:border-teal-400 hover:bg-teal-50/40 transition-colors"
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 shrink-0">
                    <Upload className="w-4 h-4" />
                    Pilih Dokumen
                  </span>
                  <span className="text-xs text-slate-600 break-all">
                    {selectedFile
                      ? `${selectedFile.name} (${formatFileSize(selectedFile.size)})`
                      : editing?.has_document
                        ? "Tidak memilih file baru (dokumen lama tetap dipakai)"
                        : "Belum ada file dipilih"}
                  </span>
                  <input
                    ref={fileInputRef}
                    id="arsip-form-document"
                    type="file"
                    accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={(e) => {
                      setSelectedFile(e.target.files?.[0] ?? null);
                      setFormError(null);
                    }}
                    className="sr-only"
                  />
                </label>
                <p className="text-[11px] text-slate-500 mt-1.5">
                  Dokumen wajib tersedia sebelum surat dapat berstatus Diterbitkan. Format
                  yang diizinkan: PDF, DOC, atau DOCX.
                </p>
              </div>

              {form.status === "Dibatalkan" || form.status === "Tidak Terpakai" ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                  Surat berstatus <strong>{form.status}</strong> tetap tersimpan sebagai
                  arsip dan nomornya tidak dapat digunakan kembali.
                </div>
              ) : null}

              {formError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="min-h-[40px] px-4 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[40px] px-4 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700 disabled:opacity-60 flex items-center gap-2"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  {saving ? "Menyimpan..." : editing ? "Simpan Perubahan" : "Simpan Surat"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
