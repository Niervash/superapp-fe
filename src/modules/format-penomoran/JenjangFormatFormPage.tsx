import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  GraduationCap,
  Info,
  Loader2,
  Save,
} from "lucide-react";
import { ApiError, apiRequest } from "../../lib/api";
import {
  JENJANG_OPTIONS,
  CLASSIFICATION_OPTIONS,
  type ArsipCategory,
  type ArsipJenjangSetting,
  type Classification,
  type Jenjang,
  type NumberPreview,
} from "../arsip-surat/types";

interface JenjangFormState {
  jenjang_code: string;
  school_code: string;
  location: string;
  number_format: string;
}

const EMPTY_FORM: JenjangFormState = {
  jenjang_code: "",
  school_code: "",
  location: "",
  number_format: "",
};

const TOKENS = [
  { token: "{nomor}", hint: "urutan jenjang" },
  { token: "{nomor:3}", hint: "urut 3 digit" },
  { token: "{nomor_urut:3}", hint: "urutan jenjang 3 digit" },
  { token: "{kode_kategori}", hint: "kode kategori" },
  { token: "{klasifikasi}", hint: "A/B/C" },
  { token: "{jenjang}", hint: "kode jenjang" },
  { token: "{kode_sekolah}", hint: "kode sekolah" },
  { token: "{lokasi}", hint: "lokasi" },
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

function isJenjang(value: string | undefined): value is Jenjang {
  return Boolean(value && (JENJANG_OPTIONS as string[]).includes(value));
}

export function JenjangFormatFormPage() {
  const { jenjang: jenjangParam } = useParams<{ jenjang: string }>();
  const jenjang = isJenjang(jenjangParam) ? jenjangParam : null;
  const navigate = useNavigate();

  const [form, setForm] = useState<JenjangFormState>(EMPTY_FORM);
  const [loadingRecord, setLoadingRecord] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [categories, setCategories] = useState<ArsipCategory[]>([]);
  const [previewDate, setPreviewDate] = useState(todayIsoDate);
  const [previewCode, setPreviewCode] = useState("");
  const [previewClassification, setPreviewClassification] = useState<Classification>("A");
  const [preview, setPreview] = useState<NumberPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const formatInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!jenjang) {
      setLoadError("Jenjang pendidikan tidak dikenal.");
      setLoadingRecord(false);
      return;
    }
    let cancelled = false;
    setLoadingRecord(true);
    setLoadError(null);
    Promise.all([
      apiRequest<ArsipJenjangSetting[]>("/arsip-surat/jenjang"),
      apiRequest<ArsipCategory[]>("/arsip-surat/categories?active=true").catch(
        () => [] as ArsipCategory[]
      ),
    ])
      .then(([settings, categoryRows]) => {
        if (cancelled) return;
        const found = settings.find((item) => item.jenjang === jenjang);
        if (!found) {
          setLoadError("Pengaturan jenjang tidak ditemukan.");
          return;
        }
        setForm({
          jenjang_code: found.jenjang_code,
          school_code: found.school_code,
          location: found.location,
          number_format: found.number_format,
        });
        setCategories(categoryRows);
        if (categoryRows.length > 0) {
          setPreviewCode((prev) => prev || categoryRows[0].code);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(
          err instanceof ApiError ? err.message : "Gagal memuat pengaturan jenjang."
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingRecord(false);
      });
    return () => {
      cancelled = true;
    };
  }, [jenjang]);

  useEffect(() => {
    if (!jenjang) return;
    const numberFormat = form.number_format.trim();
    const code = previewCode.trim();
    if (!numberFormat || !code || !previewDate) {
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
          jenjang,
          classification: previewClassification,
          jenjang_code: form.jenjang_code.trim(),
          school_code: form.school_code.trim(),
          location: form.location.trim(),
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
  }, [
    jenjang,
    form.number_format,
    form.jenjang_code,
    form.school_code,
    form.location,
    previewCode,
    previewClassification,
    previewDate,
  ]);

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
    if (!jenjang) return;
    setFormError(null);
    if (form.number_format.trim() && !form.number_format.includes("{nomor")) {
      setFormError("Format nomor wajib memuat token nomor, misalnya {nomor:3}.");
      return;
    }
    setSaving(true);
    try {
      await apiRequest<ArsipJenjangSetting>(`/arsip-surat/jenjang/${jenjang}`, {
        method: "PATCH",
        body: JSON.stringify({
          jenjang_code: form.jenjang_code.trim(),
          school_code: form.school_code.trim(),
          location: form.location.trim(),
          number_format: form.number_format.trim(),
        }),
      });
      navigate("/tu/format-penomoran");
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "Gagal menyimpan format jenjang."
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
          Memuat pengaturan jenjang...
        </div>
      </div>
    );
  }

  if (loadError || !jenjang) {
    return (
      <div className="space-y-5 pb-8">
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <div>
              <p>{loadError || "Jenjang pendidikan tidak dikenal."}</p>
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
          Format Jenjang
        </p>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
          <GraduationCap className="w-6 h-6 text-teal-600 shrink-0" />
          Format Nomor Jenjang {jenjang}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Atur kode jenjang, kode sekolah, lokasi, dan template nomor untuk jenjang{" "}
          {jenjang}. Urutan nomor jenjang ini terpisah dari jenjang lain.
        </p>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-900 flex items-start gap-2">
        <Info className="w-4 h-4 mt-0.5 shrink-0" />
        <span>
          Perubahan hanya berlaku untuk nomor surat baru berikutnya. Nomor arsip lama
          tetap permanen. Token{" "}
          <code className="font-semibold">{"{klasifikasi}"}</code> dapat diletakkan di
          posisi mana pun sesuai kebutuhan template.
        </span>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-800">Komponen Format {jenjang}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor={`jenjang-code-${jenjang}`} className={labelClass}>
                Kode Jenjang
              </label>
              <input
                id={`jenjang-code-${jenjang}`}
                type="text"
                maxLength={30}
                value={form.jenjang_code}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, jenjang_code: e.target.value }));
                  setFormError(null);
                }}
                disabled={saving}
                placeholder={`Contoh: ${jenjang}`}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor={`school-code-${jenjang}`} className={labelClass}>
                Kode Sekolah
              </label>
              <input
                id={`school-code-${jenjang}`}
                type="text"
                maxLength={50}
                value={form.school_code}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, school_code: e.target.value }));
                  setFormError(null);
                }}
                disabled={saving}
                placeholder="Contoh: GGS"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor={`location-${jenjang}`} className={labelClass}>
                Lokasi
              </label>
              <input
                id={`location-${jenjang}`}
                type="text"
                maxLength={100}
                value={form.location}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, location: e.target.value }));
                  setFormError(null);
                }}
                disabled={saving}
                placeholder="Contoh: Palu"
                className={inputClass}
              />
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            Kosongkan atau isi sesuai data sekolah Anda. Surat baru untuk jenjang ini
            memerlukan kode sekolah dan lokasi bila tokennya dipakai di template.
          </p>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-slate-800">Template Format Nomor</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Susun format bebas dengan teks pemisah dan token di bawah ini. Pola contoh:{" "}
              <code className="font-semibold">
                {"{nomor:3}/{kode_sekolah}-{jenjang}.{lokasi}/{kode_kategori}/{bulan_romawi}/{tahun}"}
              </code>
            </p>
          </div>

          <div>
            <label htmlFor={`number-format-${jenjang}`} className={labelClass}>
              Template Format <span className="text-rose-600">*</span>
            </label>
            <input
              ref={formatInputRef}
              id={`number-format-${jenjang}`}
              type="text"
              maxLength={120}
              value={form.number_format}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, number_format: e.target.value }));
                setFormError(null);
              }}
              disabled={saving}
              placeholder="{nomor:3}/{kode_sekolah}-{jenjang}.{lokasi}/{kode_kategori}/{bulan_romawi}/{tahun}"
              className={`${inputClass} font-mono`}
            />
            <p className="text-[11px] text-slate-500 mt-1.5">
              Wajib memuat token nomor, misalnya <code>{"{nomor:3}"}</code> atau{" "}
              <code>{"{nomor_urut:3}"}</code>. Panjang format maksimal 120 karakter.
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
                  <span className="text-[10px] font-normal text-slate-500">{hint}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-4 items-start">
            <div className="space-y-3">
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
              </div>
              <div>
                <label htmlFor="preview-category-code" className={labelClass}>
                  Kode Kategori Contoh
                </label>
                {categories.length > 0 ? (
                  <select
                    id="preview-category-code"
                    value={previewCode}
                    onChange={(e) => setPreviewCode(e.target.value)}
                    disabled={saving}
                    className={inputClass}
                  >
                    <option value="">Pilih kategori</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.code}>
                        {category.code} — {category.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="preview-category-code"
                    type="text"
                    maxLength={30}
                    value={previewCode}
                    onChange={(e) => setPreviewCode(e.target.value)}
                    disabled={saving}
                    placeholder="Contoh: SPem"
                    className={inputClass}
                  />
                )}
              </div>
              <div>
                <label htmlFor="preview-classification" className={labelClass}>
                  Klasifikasi Contoh
                </label>
                <select
                  id="preview-classification"
                  value={previewClassification}
                  onChange={(e) =>
                    setPreviewClassification(e.target.value as Classification)
                  }
                  disabled={saving}
                  className={inputClass}
                >
                  {CLASSIFICATION_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.value} — {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-600 text-white p-4 sm:p-5">
              <div className="flex items-center gap-2 text-teal-100">
                <CalendarDays className="w-4 h-4 shrink-0" />
                <p className="text-[11px] font-semibold uppercase tracking-wide">
                  Pratinjau Nomor Berikutnya — Jenjang {jenjang}
                </p>
              </div>
              {!form.number_format.trim() || !previewCode.trim() || !previewDate ? (
                <p className="text-sm text-teal-50 mt-3">
                  Lengkapi template, kode kategori contoh, dan tanggal untuk melihat
                  pratinjau nomor.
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
                      Urutan jenjang {jenjang} berikutnya:{" "}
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
            {saving ? "Menyimpan..." : "Simpan Format Jenjang"}
          </button>
        </div>
      </form>
    </div>
  );
}
