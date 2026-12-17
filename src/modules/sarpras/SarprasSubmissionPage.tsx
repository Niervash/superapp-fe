import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Plus,
  RefreshCw,
  Send,
  Trash2,
} from "lucide-react";
import { ApiError, apiRequest } from "../../lib/api";

interface EducationLevel {
  id: string;
  code: string;
  name: string;
}

interface ItemRow {
  key: string;
  itemName: string;
  unitPrice: string;
  quantity: string;
}

interface SubmissionReceipt {
  receipt_number: string;
  status: string;
  submitted_at: string;
  total_amount: string | number;
  item_count: number;
}

const MAX_ITEMS = 50;
const PRICE_PATTERN = /^\d{1,12}(\.\d{1,2})?$/;
const QTY_PATTERN = /^\d{1,10}(\.\d{1,2})?$/;
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const dateTimeFormatter = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "long",
  timeStyle: "short",
});

function formatRupiah(value: number): string {
  return rupiahFormatter.format(Number.isFinite(value) ? value : 0);
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return dateTimeFormatter.format(date);
}

function currentMonthValue(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function parsePositiveDecimal(raw: string, pattern: RegExp): number | null {
  const value = raw.trim();
  if (!pattern.test(value)) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function SarprasSubmissionPage() {
  const rowSeqRef = useRef(2);

  const [levels, setLevels] = useState<EducationLevel[]>([]);
  const [levelsLoading, setLevelsLoading] = useState(true);
  const [levelsError, setLevelsError] = useState<string | null>(null);
  const [levelsReloadKey, setLevelsReloadKey] = useState(0);

  const [teacherName, setTeacherName] = useState("");
  const [educationLevelId, setEducationLevelId] = useState("");
  const [subject, setSubject] = useState("");
  const [classroom, setClassroom] = useState("");
  const [submissionMonth, setSubmissionMonth] = useState(currentMonthValue);
  const [rows, setRows] = useState<ItemRow[]>([
    { key: "row-1", itemName: "", unitPrice: "", quantity: "" },
  ]);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<SubmissionReceipt | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLevelsLoading(true);
    setLevelsError(null);
    apiRequest<EducationLevel[]>("/sarpras/levels")
      .then((data) => {
        if (cancelled) return;
        setLevels(data);
      })
      .catch((err) => {
        if (cancelled) return;
        setLevelsError(
          err instanceof ApiError ? err.message : "Gagal memuat data jenjang sekolah."
        );
      })
      .finally(() => {
        if (!cancelled) setLevelsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [levelsReloadKey]);

  function clearError(key: string) {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (formError) setFormError(null);
  }

  function makeRow(key: string): ItemRow {
    return { key, itemName: "", unitPrice: "", quantity: "" };
  }

  function addRow() {
    if (rows.length >= MAX_ITEMS) {
      setFormError(`Maksimal ${MAX_ITEMS} baris barang per pengajuan.`);
      return;
    }
    const key = `row-${rowSeqRef.current++}`;
    setRows((prev) => [...prev, makeRow(key)]);
    setFormError(null);
  }

  function removeRow(key: string) {
    setRows((prev) => (prev.length <= 1 ? prev : prev.filter((row) => row.key !== key)));
    setErrors((prev) => {
      const next: Record<string, string> = {};
      Object.entries(prev).forEach(([k, v]) => {
        if (!k.startsWith(`item-${key}-`)) next[k] = v;
      });
      return next;
    });
    setFormError(null);
  }

  function updateRow(key: string, field: keyof Omit<ItemRow, "key">, value: string) {
    setRows((prev) => prev.map((row) => (row.key === key ? { ...row, [field]: value } : row)));
    clearError(`item-${key}-${field}`);
  }

  function rowTotal(row: ItemRow): number {
    const price = parsePositiveDecimal(row.unitPrice, PRICE_PATTERN);
    const qty = parsePositiveDecimal(row.quantity, QTY_PATTERN);
    if (price === null || qty === null) return 0;
    return roundMoney(price * qty);
  }

  const grandTotal = roundMoney(rows.reduce((sum, row) => sum + rowTotal(row), 0));

  function validateForm(): { payload: Record<string, unknown> | null; nextErrors: Record<string, string> } {
    const nextErrors: Record<string, string> = {};
    const cleanTeacher = teacherName.trim();
    const cleanSubject = subject.trim();
    const cleanClassroom = classroom.trim();

    if (!cleanTeacher) nextErrors.teacherName = "Nama guru wajib diisi.";
    if (!educationLevelId) nextErrors.educationLevelId = "Pilih jenjang sekolah.";
    if (!cleanSubject) nextErrors.subject = "Mata pelajaran wajib diisi.";
    if (!cleanClassroom) nextErrors.classroom = "Kelas yang diajar wajib diisi.";
    if (!MONTH_PATTERN.test(submissionMonth)) {
      nextErrors.submissionMonth = "Bulan pengajuan wajib dipilih.";
    }

    const items: Array<{ item_name: string; unit_price: number; quantity: number }> = [];
    rows.forEach((row) => {
      const name = row.itemName.trim();
      if (!name) {
        nextErrors[`item-${row.key}-itemName`] = "Nama barang wajib diisi.";
      }
      const price = parsePositiveDecimal(row.unitPrice, PRICE_PATTERN);
      if (price === null) {
        nextErrors[`item-${row.key}-unitPrice`] =
          "Harga satuan harus angka lebih dari 0, maksimal 2 desimal.";
      }
      const qty = parsePositiveDecimal(row.quantity, QTY_PATTERN);
      if (qty === null) {
        nextErrors[`item-${row.key}-quantity`] =
          "Jumlah harus angka lebih dari 0, maksimal 2 desimal.";
      }
      if (name && price !== null && qty !== null) {
        const lineTotal = roundMoney(price * qty);
        if (lineTotal <= 0) {
          nextErrors[`item-${row.key}-quantity`] = "Total baris harus lebih dari Rp 0.";
        } else {
          items.push({ item_name: name, unit_price: price, quantity: qty });
        }
      }
    });

    if (Object.keys(nextErrors).length > 0) {
      return { payload: null, nextErrors };
    }

    return {
      nextErrors,
      payload: {
        teacher_name: cleanTeacher,
        education_level_id: educationLevelId,
        subject: cleanSubject,
        classroom: cleanClassroom,
        submission_month: submissionMonth,
        items,
      },
    };
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const { payload, nextErrors } = validateForm();
    if (!payload) {
      setErrors(nextErrors);
      setFormError("Periksa kembali isian yang ditandai sebelum mengirim pengajuan.");
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const result = await apiRequest<SubmissionReceipt>("/sarpras/submissions", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setReceipt(result);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
      } else {
        setFormError("Gagal mengirim pengajuan. Periksa koneksi Anda lalu coba lagi.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  function resetForm() {
    setReceipt(null);
    setTeacherName("");
    setEducationLevelId("");
    setSubject("");
    setClassroom("");
    setSubmissionMonth(currentMonthValue());
    setRows([makeRow(`row-${rowSeqRef.current++}`)]);
    setErrors({});
    setFormError(null);
    setSubmitting(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const inputClass = (hasError: boolean, extra = "") =>
    `w-full min-h-[44px] px-3 rounded-xl border text-sm bg-white focus:border-brand-600 ${
      hasError ? "border-red-400 bg-red-50" : "border-slate-300"
    } ${extra}`;

  if (receipt) {
    return (
      <div className="min-h-[100dvh] bg-surface-muted px-4 py-6 sm:py-10">
        <div className="max-w-lg mx-auto">
          <div className="bg-white rounded-2xl border border-surface-border shadow-sm p-6 text-center">
            <div className="w-16 h-16 rounded-full bg-green-50 text-green-600 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Pengajuan Berhasil Dikirim</h1>
            <p className="text-sm text-slate-500 mt-1">
              Simpan nomor tanda terima berikut untuk mengecek pengajuan Anda.
            </p>

            <div className="mt-5 rounded-2xl border border-dashed border-brand-500/40 bg-brand-50/60 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
                Nomor Tanda Terima
              </p>
              <p className="text-xl sm:text-2xl font-extrabold text-brand-900 mt-1 break-all select-all">
                {receipt.receipt_number}
              </p>
            </div>

            <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <dt className="text-xs text-slate-500">Total Pengajuan</dt>
                <dd className="text-base font-bold text-slate-900 mt-0.5">
                  {formatRupiah(Number(receipt.total_amount))}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <dt className="text-xs text-slate-500">Status</dt>
                <dd className="mt-0.5">
                  <span className="inline-flex px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 text-xs font-semibold">
                    {receipt.status}
                  </span>
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <dt className="text-xs text-slate-500">Jumlah Baris</dt>
                <dd className="text-base font-bold text-slate-900 mt-0.5">
                  {receipt.item_count} baris
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <dt className="text-xs text-slate-500">Waktu Pengiriman</dt>
                <dd className="text-sm font-semibold text-slate-900 mt-0.5">
                  {formatDateTime(receipt.submitted_at)}
                </dd>
              </div>
            </dl>

            <div className="mt-6 flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={resetForm}
                className="flex-1 min-h-[44px] rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold transition-colors"
              >
                Isi Pengajuan Baru
              </button>
              <Link
                to="/mulai"
                className="flex-1 min-h-[44px] rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-semibold flex items-center justify-center"
              >
                Kembali ke Halaman Awal
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-surface-muted px-4 py-6 sm:py-10">
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/mulai"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Halaman Awal</span>
          </Link>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
            Formulir Publik · Tanpa Login
          </span>
        </div>

        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Pengajuan Sarana dan Prasarana
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Isi identitas mengajar dan daftar barang atau kebutuhan yang diajukan. Tidak perlu
            membuat akun.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <section className="bg-white rounded-2xl border border-surface-border p-4 sm:p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Identitas &amp; Konteks Mengajar</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Lengkapi data guru dan konteks pengajaran sebelum mengisi daftar kebutuhan.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="teacherName" className="block text-sm font-medium text-slate-700 mb-1">
                  Nama Guru
                </label>
                <input
                  id="teacherName"
                  type="text"
                  autoComplete="name"
                  maxLength={150}
                  value={teacherName}
                  onChange={(e) => {
                    setTeacherName(e.target.value);
                    clearError("teacherName");
                  }}
                  placeholder="Contoh: Sari Wulandari, S.Pd."
                  className={inputClass(Boolean(errors.teacherName))}
                />
                {errors.teacherName && (
                  <p className="text-xs text-red-600 mt-1">{errors.teacherName}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="educationLevelId"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Jenjang Sekolah
                </label>
                <select
                  id="educationLevelId"
                  value={educationLevelId}
                  onChange={(e) => {
                    setEducationLevelId(e.target.value);
                    clearError("educationLevelId");
                  }}
                  disabled={levelsLoading || levels.length === 0}
                  className={inputClass(Boolean(errors.educationLevelId))}
                >
                  <option value="">
                    {levelsLoading ? "Memuat jenjang..." : "Pilih jenjang sekolah"}
                  </option>
                  {levels.map((level) => (
                    <option key={level.id} value={level.id}>
                      {level.code} — {level.name}
                    </option>
                  ))}
                </select>
                {errors.educationLevelId && (
                  <p className="text-xs text-red-600 mt-1">{errors.educationLevelId}</p>
                )}
                {levelsError && (
                  <div
                    role="alert"
                    className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
                  >
                    <span>{levelsError}</span>
                    <button
                      type="button"
                      onClick={() => setLevelsReloadKey((k) => k + 1)}
                      className="inline-flex items-center gap-1 font-semibold shrink-0 hover:underline"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Coba lagi
                    </button>
                  </div>
                )}
                {!levelsLoading && !levelsError && levels.length === 0 && (
                  <p className="text-xs text-amber-700 mt-1">
                    Belum ada jenjang sekolah aktif yang tersedia.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="submissionMonth" className="block text-sm font-medium text-slate-700 mb-1">
                  Bulan Pengajuan
                </label>
                <input
                  id="submissionMonth"
                  type="month"
                  value={submissionMonth}
                  onChange={(e) => {
                    setSubmissionMonth(e.target.value);
                    clearError("submissionMonth");
                  }}
                  className={inputClass(Boolean(errors.submissionMonth))}
                />
                {errors.submissionMonth && (
                  <p className="text-xs text-red-600 mt-1">{errors.submissionMonth}</p>
                )}
              </div>

              <div>
                <label htmlFor="subject" className="block text-sm font-medium text-slate-700 mb-1">
                  Mata Pelajaran yang Diajar
                </label>
                <input
                  id="subject"
                  type="text"
                  maxLength={120}
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    clearError("subject");
                  }}
                  placeholder="Contoh: Matematika"
                  className={inputClass(Boolean(errors.subject))}
                />
                {errors.subject && <p className="text-xs text-red-600 mt-1">{errors.subject}</p>}
              </div>

              <div>
                <label htmlFor="classroom" className="block text-sm font-medium text-slate-700 mb-1">
                  Kelas yang Diajar
                </label>
                <input
                  id="classroom"
                  type="text"
                  maxLength={120}
                  value={classroom}
                  onChange={(e) => {
                    setClassroom(e.target.value);
                    clearError("classroom");
                  }}
                  placeholder="Contoh: 4A, 4B"
                  className={inputClass(Boolean(errors.classroom))}
                />
                {errors.classroom && (
                  <p className="text-xs text-red-600 mt-1">{errors.classroom}</p>
                )}
              </div>
            </div>
          </section>

          <section className="bg-white rounded-2xl border border-surface-border p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">Daftar Sarana dan Prasarana</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Total per baris dihitung otomatis dari harga satuan × jumlah. Maksimal {MAX_ITEMS}{" "}
                  baris.
                </p>
              </div>
              <button
                type="button"
                onClick={addRow}
                disabled={rows.length >= MAX_ITEMS}
                className="min-h-[38px] px-3 rounded-xl bg-brand-50 hover:bg-brand-100 disabled:opacity-50 text-brand-700 border border-brand-200 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Tambah Baris
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-slate-50 text-slate-600 text-xs">
                  <tr>
                    <th className="p-3 w-12">No</th>
                    <th className="p-3 min-w-[220px]">Nama Barang / Kebutuhan</th>
                    <th className="p-3 w-44">Harga Satuan (Rp)</th>
                    <th className="p-3 w-32">Jumlah</th>
                    <th className="p-3 w-44 text-right">Total Harga</th>
                    <th className="p-3 w-16 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row, idx) => {
                    const lineTotal = rowTotal(row);
                    const nameError = errors[`item-${row.key}-itemName`];
                    const priceError = errors[`item-${row.key}-unitPrice`];
                    const qtyError = errors[`item-${row.key}-quantity`];
                    return (
                      <tr key={row.key} className="align-top">
                        <td className="p-3 text-slate-500 font-semibold">{idx + 1}</td>
                        <td className="p-2">
                          <input
                            type="text"
                            maxLength={150}
                            aria-label={`Nama barang baris ${idx + 1}`}
                            value={row.itemName}
                            onChange={(e) => updateRow(row.key, "itemName", e.target.value)}
                            placeholder="Contoh: Spidol whiteboard"
                            className={inputClass(Boolean(nameError))}
                          />
                          {nameError && <p className="text-xs text-red-600 mt-1">{nameError}</p>}
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step="0.01"
                            aria-label={`Harga satuan baris ${idx + 1}`}
                            value={row.unitPrice}
                            onChange={(e) => updateRow(row.key, "unitPrice", e.target.value)}
                            placeholder="0"
                            className={inputClass(Boolean(priceError), "text-right")}
                          />
                          {priceError && <p className="text-xs text-red-600 mt-1">{priceError}</p>}
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step="0.01"
                            aria-label={`Jumlah baris ${idx + 1}`}
                            value={row.quantity}
                            onChange={(e) => updateRow(row.key, "quantity", e.target.value)}
                            placeholder="0"
                            className={inputClass(Boolean(qtyError), "text-right")}
                          />
                          {qtyError && <p className="text-xs text-red-600 mt-1">{qtyError}</p>}
                        </td>
                        <td className="p-3 text-right whitespace-nowrap">
                          <span className="font-semibold text-slate-900">
                            {formatRupiah(lineTotal)}
                          </span>
                        </td>
                        <td className="p-2 text-center">
                          <button
                            type="button"
                            onClick={() => removeRow(row.key)}
                            disabled={rows.length <= 1}
                            aria-label={`Hapus baris ${idx + 1}`}
                            title={
                              rows.length <= 1
                                ? "Minimal satu baris barang"
                                : `Hapus baris ${idx + 1}`
                            }
                            className="w-9 h-9 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-500 inline-flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-brand-50/70 border border-brand-200/70 px-4 py-3">
              <div>
                <p className="text-xs font-semibold text-brand-700 uppercase tracking-wide">
                  Total Seluruh Pengajuan
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {rows.length} baris pengajuan
                </p>
              </div>
              <p className="text-xl font-extrabold text-brand-900">{formatRupiah(grandTotal)}</p>
            </div>
          </section>

          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-2">
            <Link
              to="/mulai"
              className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold inline-flex items-center justify-center"
            >
              Batal
            </Link>
            <button
              type="submit"
              disabled={submitting || levelsLoading}
              className="min-h-[44px] px-5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? "Mengirim Pengajuan..." : "Kirim Pengajuan"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
