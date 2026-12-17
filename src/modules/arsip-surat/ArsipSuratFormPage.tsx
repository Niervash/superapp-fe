import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  FileText,
  Hash,
  Info,
  Loader2,
  RefreshCw,
  Save,
  Upload,
} from "lucide-react";
import { ApiError, apiRequest } from "../../lib/api";
import { arsipInputClass, arsipLabelClass } from "./ArsipSuratParts";
import {
  ARSIP_STATUS_OPTIONS,
  CLASSIFICATION_OPTIONS,
  DOCUMENT_ACCESS_OPTIONS,
  JENJANG_OPTIONS,
  classificationDisplayName,
  formatFileSize,
  type ArsipCategory,
  type ArsipJenjangSetting,
  type ArsipStatus,
  type ArsipSurat,
  type Classification,
  type DocumentAccess,
  type Jenjang,
  type NumberPreview,
} from "./types";

interface FormState {
  category_id: string;
  jenjang: Jenjang | "";
  classification: Classification | "";
  letter_date: string;
  subject: string;
  status: ArsipStatus;
  document_access: DocumentAccess;
  public_visible: boolean;
}

const ALLOWED_FILE_EXTENSIONS = /\.(pdf|doc|docx)$/i;
const MAX_FILE_SIZE = 10 * 1024 * 1024;

function todayIsoDate(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function initialForm(): FormState {
  return {
    category_id: "",
    jenjang: "",
    classification: "",
    letter_date: todayIsoDate(),
    subject: "",
    status: "Draft",
    document_access: "hanya_tu",
    public_visible: false,
  };
}

export function ArsipSuratFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [categories, setCategories] = useState<ArsipCategory[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(!isEdit);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [categoryReloadKey, setCategoryReloadKey] = useState(0);

  const [jenjangSettings, setJenjangSettings] = useState<ArsipJenjangSetting[]>([]);
  const [jenjangLoading, setJenjangLoading] = useState(!isEdit);
  const [jenjangError, setJenjangError] = useState<string | null>(null);
  const [jenjangReloadKey, setJenjangReloadKey] = useState(0);

  const [editing, setEditing] = useState<ArsipSurat | null>(null);
  const [loadingRecord, setLoadingRecord] = useState(isEdit);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [form, setForm] = useState<FormState>(initialForm);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [preview, setPreview] = useState<NumberPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoadingRecord(true);
    setLoadError(null);
    apiRequest<ArsipSurat>(`/arsip-surat/${id}`)
      .then((data) => {
        if (cancelled) return;
        setEditing(data);
        setForm({
          category_id: data.category_id ?? "",
          jenjang: data.jenjang ?? "",
          classification: data.classification ?? "",
          letter_date: data.letter_date,
          subject: data.subject,
          status: data.status,
          document_access: data.document_access,
          public_visible: data.public_visible,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(
          err instanceof ApiError ? err.message : "Gagal memuat data arsip surat."
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingRecord(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (isEdit) return;
    let cancelled = false;
    setCategoriesLoading(true);
    setCategoriesError(null);
    apiRequest<ArsipCategory[]>("/arsip-surat/categories?active=true")
      .then((data) => {
        if (cancelled) return;
        setCategories(data);
        if (data.length === 1) {
          const onlyCategoryId = data[0].id;
          setForm((prev) =>
            prev.category_id ? prev : { ...prev, category_id: onlyCategoryId }
          );
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setCategoriesError(
          err instanceof ApiError ? err.message : "Gagal memuat kategori surat."
        );
      })
      .finally(() => {
        if (!cancelled) setCategoriesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isEdit, categoryReloadKey]);

  useEffect(() => {
    if (isEdit) return;
    let cancelled = false;
    setJenjangLoading(true);
    setJenjangError(null);
    apiRequest<ArsipJenjangSetting[]>("/arsip-surat/jenjang")
      .then((data) => {
        if (cancelled) return;
        setJenjangSettings(data);
        const configured = data.filter((item) => item.configured);
        if (configured.length === 1) {
          const onlyJenjang = configured[0].jenjang;
          setForm((prev) =>
            prev.jenjang ? prev : { ...prev, jenjang: onlyJenjang }
          );
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setJenjangError(
          err instanceof ApiError ? err.message : "Gagal memuat pengaturan jenjang."
        );
      })
      .finally(() => {
        if (!cancelled) setJenjangLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isEdit, jenjangReloadKey]);

  useEffect(() => {
    if (isEdit) {
      setPreview(null);
      setPreviewLoading(false);
      setPreviewError(null);
      return;
    }
    if (
      !form.category_id ||
      !form.jenjang ||
      !form.classification ||
      !form.letter_date
    ) {
      setPreview(null);
      setPreviewLoading(false);
      setPreviewError(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setPreviewLoading(true);
      setPreviewError(null);
      apiRequest<NumberPreview>("/arsip-surat/number-preview", {
        method: "POST",
        body: JSON.stringify({
          category_id: form.category_id,
          jenjang: form.jenjang,
          classification: form.classification,
          letter_date: form.letter_date,
        }),
      })
        .then((data) => {
          if (cancelled) return;
          setPreview(data);
        })
        .catch((err) => {
          if (cancelled) return;
          setPreview(null);
          setPreviewError(
            err instanceof ApiError ? err.message : "Gagal memuat pratinjau nomor surat."
          );
        })
        .finally(() => {
          if (!cancelled) setPreviewLoading(false);
        });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    form.category_id,
    form.jenjang,
    form.classification,
    form.letter_date,
    isEdit,
  ]);

  const selectedCategory =
    categories.find((category) => category.id === form.category_id) ?? null;
  const selectedJenjangSetting =
    jenjangSettings.find((setting) => setting.jenjang === form.jenjang) ?? null;

  const selectedAccessDescription =
    DOCUMENT_ACCESS_OPTIONS.find(
      (option) => option.value === form.document_access
    )?.description || "";

  const storedCategoryLabel = editing
    ? editing.category_name
      ? `${editing.category_name}${editing.category_code ? ` (${editing.category_code})` : ""}`
      : "Arsip lama (tanpa kategori)"
    : "-";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    const subject = form.subject.trim();
    if (!isEdit && !form.category_id) {
      setFormError("Kategori surat wajib dipilih.");
      return;
    }
    if (!isEdit && !form.jenjang) {
      setFormError("Jenjang pendidikan wajib dipilih.");
      return;
    }
    if (!isEdit && !form.classification) {
      setFormError("Klasifikasi tujuan surat wajib dipilih.");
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
    if (
      form.status === "Diterbitkan" &&
      !selectedFile &&
      !(isEdit && editing?.has_document)
    ) {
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
    if (!isEdit) {
      payload.append("category_id", form.category_id);
      payload.append("jenjang", form.jenjang);
      payload.append("classification", form.classification);
    }
    payload.append("letter_date", form.letter_date);
    payload.append("subject", subject);
    payload.append("status", form.status);
    payload.append("document_access", form.document_access);
    payload.append("public_visible", String(form.public_visible));
    if (selectedFile) payload.append("document", selectedFile);

    setSaving(true);
    try {
      await apiRequest<ArsipSurat>(isEdit ? `/arsip-surat/${id}` : "/arsip-surat", {
        method: isEdit ? "PATCH" : "POST",
        body: payload,
      });
      navigate("/tu/arsip-surat");
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "Gagal menyimpan arsip surat."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loadingRecord) {
    return (
      <div className="space-y-5 pb-8">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm py-20 flex flex-col items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-7 h-7 animate-spin text-teal-600" />
          Memuat arsip surat...
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="space-y-5 pb-8">
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <div>
              <p>{loadError}</p>
              <Link
                to="/tu/arsip-surat"
                className="mt-3 min-h-[36px] px-3.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Kembali ke Arsip Surat
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const noActiveCategories =
    !isEdit && !categoriesLoading && categories.length === 0;

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <Link
            to="/tu/arsip-surat"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Arsip Surat
          </Link>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
            {isEdit ? "Edit Arsip" : "Arsip Baru"}
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Archive className="w-6 h-6 text-teal-600 shrink-0" />
            {isEdit ? "Edit Surat" : "Tambah Surat"}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {isEdit
              ? "Perbarui tanggal, perihal, status, akses, visibilitas publik, atau dokumen surat tanpa mengubah nomor yang sudah tersimpan."
              : "Pilih kategori surat, isi data surat, dan periksa pratinjau nomor sebelum disimpan."}
          </p>
        </div>
      </div>

      <div
        className={`rounded-xl border px-4 py-3 text-xs sm:text-sm flex items-start gap-2 ${
          isEdit
            ? "border-slate-200 bg-slate-50 text-slate-700"
            : "border-amber-200 bg-amber-50 text-amber-900"
        }`}
      >
        <Info className="w-4 h-4 mt-0.5 shrink-0" />
        <span>
          {isEdit ? (
            <>
              Nomor surat, kategori, jenjang, dan klasifikasi tujuan tidak dapat diubah
              setelah tersimpan. Perubahan hanya berlaku pada data surat dan dokumen,
              bukan pada nomor urut.
            </>
          ) : (
            <>
              Nomor surat dibuat otomatis saat disimpan—termasuk untuk{" "}
              <strong>Draft</strong>—dan langsung memakai urutan serta format jenjang
              yang dipilih (SD, SMP, SMA). Nomor yang sudah tersimpan tidak dapat
              dipakai ulang.
            </>
          )}
        </span>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-800">Kategori &amp; Nomor Surat</h2>

          {isEdit ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div>
                <p className={arsipLabelClass}>Nomor Surat Tersimpan</p>
                <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3">
                  <p className="text-lg sm:text-xl font-extrabold tracking-tight text-teal-900 break-words">
                    {editing?.letter_number || "-"}
                  </p>
                  <p className="text-xs text-teal-800 mt-1">
                    Nomor permanen dan tidak dapat diubah.
                  </p>
                </div>
              </div>
              <div>
                <p className={arsipLabelClass}>Kategori Tersimpan</p>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="text-sm font-semibold text-slate-800 break-words">
                    {storedCategoryLabel}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Perubahan format hanya memengaruhi surat baru berikutnya.
                  </p>
                </div>
              </div>
              <div>
                <p className={arsipLabelClass}>Jenjang Tersimpan</p>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="text-sm font-semibold text-slate-800 break-words">
                    {editing?.jenjang || "-"}
                  </p>
                </div>
              </div>
              <div>
                <p className={arsipLabelClass}>Klasifikasi Tujuan Tersimpan</p>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="text-sm font-semibold text-slate-800 break-words">
                    {editing?.classification
                      ? classificationDisplayName(editing)
                      : "-"}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="arsip-form-category" className={arsipLabelClass}>
                    Kategori Surat <span className="text-rose-600">*</span>
                  </label>
                  {categoriesLoading ? (
                    <div className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-500 flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
                      Memuat kategori...
                    </div>
                  ) : categoriesError ? (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-700">
                      <p>{categoriesError}</p>
                      <button
                        type="button"
                        onClick={() => setCategoryReloadKey((key) => key + 1)}
                        className="mt-2 min-h-[32px] px-3 rounded-lg bg-rose-600 text-white text-[11px] font-semibold hover:bg-rose-700 inline-flex items-center gap-1.5"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Coba Lagi
                      </button>
                    </div>
                  ) : noActiveCategories ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-900">
                      <p className="font-semibold">
                        Belum ada kategori surat aktif.
                      </p>
                      <p className="mt-1">
                        Tambahkan atau aktifkan kategori di halaman Format Penomoran
                        sebelum membuat surat baru.
                      </p>
                      <Link
                        to="/tu/format-penomoran/baru"
                        className="mt-2 min-h-[32px] px-3 rounded-lg bg-amber-600 text-white text-[11px] font-semibold hover:bg-amber-700 inline-flex items-center gap-1.5"
                      >
                        <Hash className="w-3.5 h-3.5" />
                        Tambah Format Penomoran
                      </Link>
                    </div>
                  ) : (
                    <>
                      <select
                        id="arsip-form-category"
                        required
                        value={form.category_id}
                        onChange={(e) => {
                          setForm((prev) => ({
                            ...prev,
                            category_id: e.target.value,
                          }));
                          setFormError(null);
                        }}
                        disabled={saving}
                        className={arsipInputClass}
                      >
                        <option value="">Pilih kategori surat</option>
                        {categories.map((category) => (
                          <option key={category.id} value={category.id}>
                            {category.name} ({category.code})
                          </option>
                        ))}
                      </select>
                      {selectedCategory && (
                        <p className="text-[11px] text-slate-500 mt-1.5 break-words">
                          Kode kategori:{" "}
                          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700 break-all">
                            {selectedCategory.code}
                          </code>
                        </p>
                      )}
                    </>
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
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, letter_date: e.target.value }));
                      setFormError(null);
                    }}
                    disabled={saving}
                    className={arsipInputClass}
                  />
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    Tanggal dipakai untuk token bulan dan tahun pada format nomor.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="arsip-form-jenjang" className={arsipLabelClass}>
                    Jenjang Pendidikan <span className="text-rose-600">*</span>
                  </label>
                  {jenjangLoading ? (
                    <div className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-500 flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
                      Memuat jenjang...
                    </div>
                  ) : jenjangError ? (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-700">
                      <p>{jenjangError}</p>
                      <button
                        type="button"
                        onClick={() => setJenjangReloadKey((key) => key + 1)}
                        className="mt-2 min-h-[32px] px-3 rounded-lg bg-rose-600 text-white text-[11px] font-semibold hover:bg-rose-700 inline-flex items-center gap-1.5"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Coba Lagi
                      </button>
                    </div>
                  ) : (
                    <>
                      <select
                        id="arsip-form-jenjang"
                        required
                        value={form.jenjang}
                        onChange={(e) => {
                          setForm((prev) => ({
                            ...prev,
                            jenjang: e.target.value as Jenjang | "",
                          }));
                          setFormError(null);
                        }}
                        disabled={saving}
                        className={arsipInputClass}
                      >
                        <option value="">Pilih jenjang pendidikan</option>
                        {JENJANG_OPTIONS.map((jenjang) => {
                          const setting = jenjangSettings.find(
                            (item) => item.jenjang === jenjang
                          );
                          const enabled = Boolean(setting?.configured);
                          return (
                            <option key={jenjang} value={jenjang} disabled={!enabled}>
                              {jenjang}
                              {!enabled ? " — format belum diatur" : ""}
                            </option>
                          );
                        })}
                      </select>
                      {selectedJenjangSetting?.configured && (
                        <p className="text-[11px] text-slate-500 mt-1.5 break-words">
                          Template jenjang:{" "}
                          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700 break-all">
                            {selectedJenjangSetting.number_format}
                          </code>
                        </p>
                      )}
                      {selectedJenjangSetting && !selectedJenjangSetting.configured && (
                        <p className="text-[11px] text-amber-700 mt-1.5">
                          Lengkapi kode sekolah/lokasi dan template di Format Penomoran
                          sebelum memakai jenjang ini.{" "}
                          <Link
                            to={`/tu/format-penomoran/jenjang/${selectedJenjangSetting.jenjang}`}
                            className="font-semibold underline"
                          >
                            Atur sekarang
                          </Link>
                        </p>
                      )}
                    </>
                  )}
                </div>

                <div>
                  <label htmlFor="arsip-form-classification" className={arsipLabelClass}>
                    Klasifikasi Tujuan Surat <span className="text-rose-600">*</span>
                  </label>
                  <select
                    id="arsip-form-classification"
                    required
                    value={form.classification}
                    onChange={(e) => {
                      setForm((prev) => ({
                        ...prev,
                        classification: e.target.value as Classification | "",
                      }));
                      setFormError(null);
                    }}
                    disabled={saving}
                    className={arsipInputClass}
                  >
                    <option value="">Pilih klasifikasi tujuan</option>
                    {CLASSIFICATION_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.value} — {option.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    Kode A/B/C dipakai untuk token{" "}
                    <code className="font-semibold">{"{klasifikasi}"}</code> bila token
                    tersebut ada di template jenjang.
                  </p>
                </div>
              </div>

              <div className="relative overflow-hidden rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-600 text-white p-4 sm:p-5">
                <div className="flex items-center gap-2 text-teal-100">
                  <Hash className="w-4 h-4 shrink-0" />
                  <p className="text-[11px] font-semibold uppercase tracking-wide">
                    Pratinjau Nomor Surat Berikutnya
                  </p>
                </div>
                {!form.category_id || !form.jenjang || !form.classification ? (
                  <p className="text-sm text-teal-50 mt-3">
                    Pilih kategori, jenjang, dan klasifikasi tujuan untuk melihat
                    pratinjau nomor otomatis.
                  </p>
                ) : previewLoading ? (
                  <div className="mt-3 flex items-center gap-2 text-sm text-teal-50">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Menghitung pratinjau nomor...
                  </div>
                ) : previewError ? (
                  <div className="mt-3 rounded-xl border border-rose-200/50 bg-rose-950/25 px-3.5 py-3 text-xs sm:text-sm text-rose-50">
                    {previewError}
                  </div>
                ) : preview ? (
                  <>
                    <p className="text-2xl sm:text-3xl font-extrabold tracking-tight break-words leading-tight mt-2">
                      {preview.preview}
                    </p>
                    <p className="text-xs text-teal-50 mt-2 flex items-start gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                      <span>
                        Urutan jenjang {form.jenjang} berikutnya:{" "}
                        <strong className="tabular-nums">{preview.sequence}</strong>.
                        Pratinjau tidak mengunci nomor; nomor final dipakai saat surat
                        disimpan.
                      </span>
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-teal-50 mt-3">
                    Lengkapi kategori, jenjang, klasifikasi, dan tanggal surat untuk
                    melihat pratinjau nomor.
                  </p>
                )}
              </div>
            </>
          )}

          {isEdit && (
            <div>
              <label htmlFor="arsip-form-date-edit" className={arsipLabelClass}>
                Tanggal Surat <span className="text-rose-600">*</span>
              </label>
              <input
                id="arsip-form-date-edit"
                type="date"
                required
                value={form.letter_date}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, letter_date: e.target.value }));
                  setFormError(null);
                }}
                disabled={saving}
                className={`${arsipInputClass} sm:max-w-xs`}
              />
              <p className="text-[11px] text-slate-500 mt-1.5">
                Mengubah tanggal surat tidak mengubah nomor yang sudah tersimpan.
              </p>
            </div>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-800">Data Surat</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, subject: e.target.value }));
                  setFormError(null);
                }}
                disabled={saving}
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
                disabled={saving}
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
                disabled={saving}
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

            <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <label
                htmlFor="arsip-form-public-visible"
                className="flex items-start gap-3 cursor-pointer"
              >
                <input
                  id="arsip-form-public-visible"
                  type="checkbox"
                  checked={form.public_visible}
                  onChange={(e) => {
                    setForm((prev) => ({
                      ...prev,
                      public_visible: e.target.checked,
                    }));
                    setFormError(null);
                  }}
                  disabled={saving}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                />
                <span>
                  <span className="block text-sm font-semibold text-slate-800">
                    Tampilkan informasi di halaman publik
                  </span>
                  <span className="block text-xs text-slate-500 mt-0.5 leading-relaxed">
                    Hanya nomor, tanggal, perihal, kategori, jenjang, klasifikasi, dan
                    status yang dapat dilihat pengunjung setelah surat berstatus
                    Diterbitkan. Dokumen tidak pernah ditampilkan di halaman publik.
                  </span>
                </span>
              </label>
            </div>
          </div>

          {form.status === "Dibatalkan" || form.status === "Tidak Terpakai" ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 flex items-start gap-2">
              <CalendarDays className="w-4 h-4 mt-0.5 shrink-0 text-slate-500" />
              <span>
                Surat berstatus <strong>{form.status}</strong> tetap tersimpan sebagai
                arsip dan nomornya tidak dapat digunakan kembali.
              </span>
            </div>
          ) : null}
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-800">Dokumen Surat</h2>

          <div>
            <label htmlFor="arsip-form-document" className={arsipLabelClass}>
              Dokumen Surat (PDF, DOC, DOCX — maks. 10 MB)
              {form.status === "Diterbitkan" && !(isEdit && editing?.has_document) && (
                <span className="text-rose-600"> *</span>
              )}
            </label>
            {isEdit && editing?.has_document && (
              <div className="mb-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700 flex items-start gap-2">
                <FileText className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold text-slate-800 break-words">
                    Dokumen saat ini:{" "}
                    {editing.document_original_name || "Dokumen surat"}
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
                  : isEdit && editing?.has_document
                    ? "Tidak memilih file baru (dokumen lama tetap dipakai)"
                    : "Belum ada file dipilih"}
              </span>
              <input
                id="arsip-form-document"
                type="file"
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => {
                  setSelectedFile(e.target.files?.[0] ?? null);
                  setFormError(null);
                }}
                disabled={saving}
                className="sr-only"
              />
            </label>
            <p className="text-[11px] text-slate-500 mt-1.5">
              Dokumen wajib tersedia sebelum surat dapat berstatus Diterbitkan. Format
              yang diizinkan: PDF, DOC, atau DOCX.
            </p>
          </div>
        </section>

        {formError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={() => navigate("/tu/arsip-surat")}
            disabled={saving}
            className="min-h-[40px] px-4 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={
              saving ||
              (!isEdit &&
                (noActiveCategories || categoriesLoading || jenjangLoading))
            }
            className="min-h-[40px] px-4 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700 disabled:opacity-60 flex items-center gap-2"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {saving
              ? "Menyimpan..."
              : isEdit
                ? "Simpan Perubahan"
                : "Simpan Surat"}
          </button>
        </div>
      </form>
    </div>
  );
}
