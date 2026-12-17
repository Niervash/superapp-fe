import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Hash,
  Info,
  Loader2,
  Save,
} from "lucide-react";
import { ApiError, apiRequest } from "../../lib/api";
import type { ArsipCategory } from "../arsip-surat/types";

interface CategoryFormState {
  name: string;
  code: string;
  active: boolean;
}

const EMPTY_FORM: CategoryFormState = {
  name: "",
  code: "",
  active: true,
};

const inputClass =
  "w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100 transition-colors disabled:bg-slate-50 disabled:text-slate-500";
const labelClass = "block text-xs font-semibold text-slate-600 mb-1.5";

export function FormatPenomoranFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState<CategoryFormState>(EMPTY_FORM);
  const [loadingRecord, setLoadingRecord] = useState(isEdit);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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

    setSaving(true);
    try {
      await apiRequest<ArsipCategory>(
        isEdit ? `/arsip-surat/categories/${id}` : "/arsip-surat/categories",
        {
          method: isEdit ? "PATCH" : "POST",
          body: JSON.stringify({
            name: form.name.trim(),
            code: form.code.trim(),
            active: form.active,
          }),
        }
      );
      navigate("/tu/format-penomoran");
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "Gagal menyimpan kategori surat."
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
          {isEdit ? "Edit Kategori" : "Kategori Baru"}
        </p>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
          <Hash className="w-6 h-6 text-teal-600 shrink-0" />
          {isEdit ? "Edit Kode Kategori Surat" : "Tambah Kategori Surat"}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Tentukan nama dan kode kategori. Kode ini dipakai untuk token{" "}
          <code className="font-semibold">{"{kode_kategori}"}</code>.
        </p>
      </div>

      <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs sm:text-sm text-teal-900 flex items-start gap-2">
        <Info className="w-4 h-4 mt-0.5 shrink-0 text-teal-700" />
        <span>
          Template format nomor dikelola per jenjang di halaman Format Penomoran.
          Mengubah kode kategori hanya berlaku untuk nomor surat baru berikutnya; nomor
          arsip lama tetap permanen.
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
                placeholder="Contoh: Surat Pemberitahuan"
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
                placeholder="Contoh: SPem"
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
                : "Simpan Kategori"}
          </button>
        </div>
      </form>
    </div>
  );
}
