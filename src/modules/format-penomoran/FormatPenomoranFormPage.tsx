import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Hash,
  Info,
  Loader2,
  Save,
} from "lucide-react";
import { ApiError, apiRequest } from "../../lib/api";
import type { ArsipCategory, NumberPreview } from "../arsip-surat/types";

interface CategoryFormState {
  name: string;
  code: string;
  number_format: string;
  active: boolean;
}

const EMPTY_FORM: CategoryFormState = {
  name: "",
  code: "",
  number_format: "",
  active: true,
};

const TOKENS = [
  { token: "{nomor}", hint: "urutan global" },
  { token: "{nomor:3}", hint: "urut 3 digit" },
  { token: "{kode}", hint: "kode kategori" },
  { token: "{bulan}", hint: "bulan 2 digit" },
  { token: "{bulan_romawi}", hint: "bulan Romawi" },
  { token: "{tahun}", hint: "tahun 4 digit" },
  { token: "{tahun_2}", hint: "tahun 2 digit" },
];

const inputClass =
  "w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100 transition-colors disabled:bg-slate-50 disabled:text-slate-500";
const labelClass = "block text-xs font-semibold text-slate-600 mb-1.5";

function todayIsoDate(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function FormatPenomoranFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState<CategoryFormState>(EMPTY_FORM);
  const [loadingRecord, setLoadingRecord] = useState(isEdit);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [previewDate, setPreviewDate] = useState(todayIsoDate);
  const [preview, setPreview] = useState<NumberPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const formatInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoadingRecord(true);
    setLoadError(null);
    apiRequest<ArsipCategory>(`/arsip-surat/categories/${id}`)
      .then((data) => {
        if (cancelled) return;
        setForm({
          name: data.name,
          code: data.code,
          number_format: data.number_format,
          active: data.active,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(
          err instanceof ApiError ? err.message : "Gagal memuat kategori surat."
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
    const code = form.code.trim();
    const numberFormat = form.number_format.trim();
    if (!code || !numberFormat || !previewDate) {
      setPreview(null);
      setPreviewError(null);
      setPreviewLoading(false);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setPreviewLoading(true);
      setPreviewError(null);
      apiRequest<NumberPreview>("/arsip-surat/number-preview", {
        method: "POST",
        body: JSON.stringify({
          code,
          number_format: numberFormat,
          letter_date: previewDate,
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
            err instanceof ApiError ? err.message : "Gagal memuat pratinjau nomor."
          );
        })
        .finally(() => {
          if (!cancelled) setPreviewLoading(false);
        });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [form.code, form.number_format, previewDate]);

  function insertToken(token: string) {
    const input = formatInputRef.current;
    const current = form.number_format;
    if (!input) {
      setForm((prev) => ({ ...prev, number_format: prev.number_format + token }));
      return;
    }
    const start = input.selectionStart ?? current.length;
    const end = input.selectionEnd ?? current.length;
    const next = `${current.slice(0, start)}${token}${current.slice(end)}`;
    setForm((prev) => ({ ...prev, number_format: next }));
    setFormError(null);
    requestAnimationFrame(() => {
      input.focus();
      const cursor = start + token.length;
      input.setSelectionRange(cursor, cursor);
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!form.name.trim()) {
      setFormError("Nama kategori surat wajib diisi.");
      return;
    }
    if (!form.code.trim()) {
      setFormError("Kode kategori surat wajib diisi.");
      return;
    }
    if (!form.number_format.trim()) {
      setFormError("Format nomor surat wajib diisi.");
      return;
    }

    setSaving(true);
    try {
      await apiRequest<ArsipCategory>(
        isEdit ? `/arsip-surat/categories/${id}` : "/arsip-surat/categories",
        {
          method: isEdit ? "PATCH" : "POST",
          body: JSON.stringify({
            name: form.name.trim(),
            code: form.code.trim(),
            number_format: form.number_format.trim(),
            active: form.active,
          }),
        }
      );
      navigate("/tu/format-penomoran");
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "Gagal menyimpan format penomoran."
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
          Memuat kategori surat...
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
                to="/tu/format-penomoran"
                className="mt-3 min-h-[36px] px-3.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Kembali ke Format Penomoran
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-8">
      <div>
        <Link
          to="/tu/format-penomoran"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800 mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali ke Format Penomoran
        </Link>
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
          {isEdit ? "Edit Format" : "Format Baru"}
        </p>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
          <Hash className="w-6 h-6 text-teal-600 shrink-0" />
          {isEdit ? "Edit Format Penomoran" : "Tambah Format Penomoran"}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Tentukan nama, kode, dan template nomor surat. Anda dapat menyusun format
          bebas menggunakan token yang tersedia.
        </p>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-900 flex items-start gap-2">
        <Info className="w-4 h-4 mt-0.5 shrink-0" />
        <span>
          {isEdit
            ? "Perubahan nama, kode, atau format hanya berlaku untuk nomor surat baru berikutnya. Nomor pada arsip yang sudah tersimpan tidak akan berubah."
            : "Format ini akan dipakai untuk nomor surat baru berikutnya. Urutan nomor tetap global lintas semua kategori dan tidak di-reset setiap tahun."}
        </span>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-800">Identitas Kategori</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="category-name" className={labelClass}>
                Nama Kategori <span className="text-rose-600">*</span>
              </label>
              <input
                id="category-name"
                type="text"
                required
                maxLength={100}
                value={form.name}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, name: e.target.value }));
                  setFormError(null);
                }}
                disabled={saving}
                placeholder="Contoh: Surat Keputusan"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="category-code" className={labelClass}>
                Kode Kategori <span className="text-rose-600">*</span>
              </label>
              <input
                id="category-code"
                type="text"
                required
                maxLength={30}
                value={form.code}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, code: e.target.value }));
                  setFormError(null);
                }}
                disabled={saving}
                placeholder="Contoh: SK"
                className={inputClass}
              />
              <p className="text-[11px] text-slate-500 mt-1.5">
                Gunakan huruf, angka, titik, garis bawah, atau tanda hubung. Kode tidak
                boleh sama dengan kategori lain.
              </p>
            </div>
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 cursor-pointer hover:border-teal-300 hover:bg-teal-50/30 transition-colors">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, active: e.target.checked }))
              }
              disabled={saving}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
            />
            <span>
              <span className="block text-sm font-semibold text-slate-800">
                Aktif untuk surat baru
              </span>
              <span className="block text-xs text-slate-500 mt-0.5">
                Kategori nonaktif tidak dapat dipilih saat membuat surat baru dan tidak
                dapat dipakai untuk pratinjau arsip, tetapi riwayat arsip lama tetap
                tersimpan.
              </span>
            </span>
          </label>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-slate-800">Format Nomor Surat</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Susun format bebas dengan teks pemisah dan token di bawah ini.
            </p>
          </div>

          <div>
            <label htmlFor="category-format" className={labelClass}>
              Template Format <span className="text-rose-600">*</span>
            </label>
            <input
              ref={formatInputRef}
              id="category-format"
              type="text"
              required
              maxLength={120}
              value={form.number_format}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, number_format: e.target.value }));
                setFormError(null);
              }}
              disabled={saving}
              placeholder="Contoh: {kode}/{nomor:3}/{bulan_romawi}/{tahun}"
              className={`${inputClass} font-mono`}
            />
            <p className="text-[11px] text-slate-500 mt-1.5">
              Wajib memuat token nomor, misalnya <code>{"{nomor}"}</code> atau{" "}
              <code>{"{nomor:3}"}</code>. Panjang format maksimal 120 karakter.
            </p>
          </div>

          <div>
            <p className={labelClass}>Sisipkan Token</p>
            <div className="flex flex-wrap gap-2">
              {TOKENS.map(({ token, hint }) => (
                <button
                  key={token}
                  type="button"
                  onClick={() => insertToken(token)}
                  disabled={saving}
                  title={hint}
                  className="min-h-[34px] px-2.5 rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-700 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  <code>{token}</code>
                  <span className="text-[10px] font-normal text-slate-500">
                    {hint}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-4 items-start">
            <div>
              <label htmlFor="preview-date" className={labelClass}>
                Tanggal Contoh Pratinjau
              </label>
              <input
                id="preview-date"
                type="date"
                value={previewDate}
                onChange={(e) => setPreviewDate(e.target.value)}
                disabled={saving}
                className={inputClass}
              />
              <p className="text-[11px] text-slate-500 mt-1.5">
                Tanggal ini hanya untuk melihat hasil token bulan dan tahun.
              </p>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-600 text-white p-4 sm:p-5">
              <div className="flex items-center gap-2 text-teal-100">
                <CalendarDays className="w-4 h-4 shrink-0" />
                <p className="text-[11px] font-semibold uppercase tracking-wide">
                  Pratinjau Nomor Berikutnya
                </p>
              </div>
              {!form.code.trim() || !form.number_format.trim() || !previewDate ? (
                <p className="text-sm text-teal-50 mt-3">
                  Lengkapi kode kategori, template format, dan tanggal contoh untuk
                  melihat pratinjau nomor.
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
                      Urutan global berikutnya:{" "}
                      <strong className="tabular-nums">{preview.sequence}</strong>.
                      Pratinjau tidak mengunci nomor; nomor final dipakai saat surat
                      disimpan.
                    </span>
                  </p>
                </>
              ) : (
                <p className="text-sm text-teal-50 mt-3">
                  Pratinjau nomor akan tampil di sini.
                </p>
              )}
            </div>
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
            onClick={() => navigate("/tu/format-penomoran")}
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
            {saving
              ? "Menyimpan..."
              : isEdit
                ? "Simpan Perubahan"
                : "Simpan Format"}
          </button>
        </div>
      </form>
    </div>
  );
}
