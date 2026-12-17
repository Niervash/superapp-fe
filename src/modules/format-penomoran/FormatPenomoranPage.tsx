import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  GraduationCap,
  Hash,
  Info,
  Loader2,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  Trash2,
  XCircle,
} from "lucide-react";
import { ApiError, apiRequest } from "../../lib/api";
import {
  formatDateTime,
  type ArsipCategory,
  type ArsipJenjangSetting,
} from "../arsip-surat/types";

type ActiveFilter = "" | "active" | "inactive";

const inputClass =
  "w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100 transition-colors";

export function FormatPenomoranPage() {
  const [categories, setCategories] = useState<ArsipCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [jenjangSettings, setJenjangSettings] = useState<ArsipJenjangSetting[]>([]);
  const [jenjangLoading, setJenjangLoading] = useState(true);
  const [jenjangError, setJenjangError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>("");

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (activeFilter) params.set("active", activeFilter === "active" ? "true" : "false");
      const query = params.toString();
      const data = await apiRequest<ArsipCategory[]>(
        `/arsip-surat/categories${query ? `?${query}` : ""}`
      );
      setCategories(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Gagal memuat format penomoran."
      );
    } finally {
      setLoading(false);
    }
  }, [q, activeFilter]);

  const loadJenjangSettings = useCallback(async () => {
    setJenjangLoading(true);
    setJenjangError(null);
    try {
      const data = await apiRequest<ArsipJenjangSetting[]>("/arsip-surat/jenjang");
      setJenjangSettings(data);
    } catch (err) {
      setJenjangError(
        err instanceof ApiError ? err.message : "Gagal memuat format per jenjang."
      );
    } finally {
      setJenjangLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    void loadJenjangSettings();
  }, [loadJenjangSettings]);

  const hasActiveFilters = q.trim() !== "" || activeFilter !== "";

  async function toggleActive(category: ArsipCategory) {
    setBusyId(category.id);
    setActionError(null);
    setConfirmDeleteId(null);
    try {
      const updated = await apiRequest<ArsipCategory>(
        `/arsip-surat/categories/${category.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ active: !category.active }),
        }
      );
      setCategories((prev) =>
        prev
          .map((item) => (item.id === updated.id ? updated : item))
          .filter((item) => {
            if (activeFilter === "active") return item.active;
            if (activeFilter === "inactive") return !item.active;
            return true;
          })
      );
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Gagal mengubah status kategori."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function deleteCategory(category: ArsipCategory) {
    setBusyId(category.id);
    setActionError(null);
    try {
      await apiRequest<void>(`/arsip-surat/categories/${category.id}`, {
        method: "DELETE",
      });
      setCategories((prev) => prev.filter((item) => item.id !== category.id));
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Gagal menghapus kategori surat."
      );
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
            Area TU
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Hash className="w-6 h-6 text-teal-600 shrink-0" />
            Format Penomoran
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Kelola format nomor per jenjang dan kode kategori surat yang dipakai untuk
            surat baru.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              void loadCategories();
              void loadJenjangSettings();
            }}
            disabled={loading || jenjangLoading}
            className="min-h-[40px] px-4 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <RefreshCw
              className={`w-4 h-4 ${loading || jenjangLoading ? "animate-spin" : ""}`}
            />
            Muat Ulang
          </button>
          <Link
            to="/tu/format-penomoran/baru"
            className="min-h-[40px] px-4 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700 flex items-center justify-center gap-2 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Tambah Format
          </Link>
        </div>
      </div>

      <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs sm:text-sm text-teal-900 flex items-start gap-2">
        <Info className="w-4 h-4 mt-0.5 shrink-0 text-teal-700" />
        <span>
          Urutan nomor terpisah per jenjang (SD, SMP, SMA). Mengubah format atau kode
          kategori hanya memengaruhi nomor surat baru berikutnya; nomor arsip lama tetap
          permanen. Token yang tersedia:{" "}
          <code className="font-semibold">{"{nomor}"}</code>,{" "}
          <code className="font-semibold">{"{nomor:3}"}</code>,{" "}
          <code className="font-semibold">{"{nomor_urut}"}</code>,{" "}
          <code className="font-semibold">{"{kode_kategori}"}</code>,{" "}
          <code className="font-semibold">{"{klasifikasi}"}</code>,{" "}
          <code className="font-semibold">{"{jenjang}"}</code>,{" "}
          <code className="font-semibold">{"{kode_sekolah}"}</code>,{" "}
          <code className="font-semibold">{"{lokasi}"}</code>,{" "}
          <code className="font-semibold">{"{bulan}"}</code>,{" "}
          <code className="font-semibold">{"{bulan_romawi}"}</code>,{" "}
          <code className="font-semibold">{"{tahun}"}</code>,{" "}
          <code className="font-semibold">{"{tahun_2}"}</code>.
        </span>
      </div>

      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-teal-600" />
            Format Nomor per Jenjang
          </h2>
          <span className="text-xs font-semibold text-slate-500">
            {jenjangLoading ? "Memuat..." : "SD, SMP, SMA"}
          </span>
        </div>

        {jenjangError && (
          <div className="px-4 sm:px-5 py-3 bg-rose-50 border-b border-rose-100 text-sm text-rose-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{jenjangError}</span>
          </div>
        )}

        {jenjangLoading ? (
          <div className="py-10 flex flex-col items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
            Memuat pengaturan jenjang...
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 p-4 sm:p-5">
            {jenjangSettings.map((setting) => (
              <div
                key={setting.jenjang}
                className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-base font-extrabold text-slate-900">
                      {setting.jenjang}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Kode jenjang:{" "}
                      <span className="font-semibold text-slate-700">
                        {setting.jenjang_code || "-"}
                      </span>
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${
                      setting.configured
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-amber-200 bg-amber-50 text-amber-800"
                    }`}
                  >
                    {setting.configured ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5" />
                    )}
                    {setting.configured ? "Siap dipakai" : "Belum lengkap"}
                  </span>
                </div>
                <div className="text-xs text-slate-600 space-y-1">
                  <p>
                    Kode sekolah:{" "}
                    <span className="font-semibold text-slate-800">
                      {setting.school_code || "Belum diatur"}
                    </span>
                  </p>
                  <p>
                    Lokasi:{" "}
                    <span className="font-semibold text-slate-800">
                      {setting.location || "Belum diatur"}
                    </span>
                  </p>
                </div>
                <code className="block rounded-lg bg-white border border-slate-200 px-2.5 py-2 text-[11px] text-slate-800 break-all">
                  {setting.number_format || "Belum diatur"}
                </code>
                <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-slate-500">
                    {formatDateTime(setting.updated_at)}
                  </span>
                  <Link
                    to={`/tu/format-penomoran/jenjang/${setting.jenjang}`}
                    className="min-h-[34px] px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Atur Format
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5">
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px_auto] gap-3 items-end">
          <div>
            <label
              htmlFor="format-search"
              className="block text-xs font-semibold text-slate-600 mb-1.5"
            >
              Pencarian
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="format-search"
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari nama atau kode kategori"
                className={`${inputClass} pl-9`}
              />
            </div>
          </div>
          <div>
            <label
              htmlFor="format-status-filter"
              className="block text-xs font-semibold text-slate-600 mb-1.5"
            >
              Status
            </label>
            <select
              id="format-status-filter"
              value={activeFilter}
              onChange={(e) => setActiveFilter(e.target.value as ActiveFilter)}
              className={inputClass}
            >
              <option value="">Semua Status</option>
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => {
              setQ("");
              setActiveFilter("");
            }}
            disabled={!hasActiveFilters}
            className="min-h-[40px] px-4 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Reset Filter
          </button>
        </div>
      </section>

      {(error || actionError) && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{actionError || error}</span>
        </div>
      )}

      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-800">Daftar Kode Kategori Surat</h2>
          <span className="text-xs font-semibold text-slate-500">
            {loading ? "Memuat..." : `${categories.length} kategori ditemukan`}
          </span>
        </div>

        {loading ? (
          <div className="py-14 flex flex-col items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
            Memuat format penomoran...
          </div>
        ) : categories.length === 0 ? (
          <div className="py-14 px-4 text-center">
            <Hash className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">
              {hasActiveFilters
                ? "Tidak ada kategori yang sesuai"
                : "Belum ada kategori surat"}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {hasActiveFilters
                ? "Coba ubah atau reset filter untuk melihat kategori lainnya."
                : "Tambahkan kategori dan format nomor pertama untuk mulai membuat arsip surat."}
            </p>
            {!hasActiveFilters && (
              <Link
                to="/tu/format-penomoran/baru"
                className="mt-4 min-h-[38px] px-4 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Tambah Format
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Kategori</th>
                  <th className="px-4 py-3 font-semibold">Kode Kategori</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Diperbarui</th>
                  <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories.map((category) => {
                  const busy = busyId === category.id;
                  const confirming = confirmDeleteId === category.id;
                  return (
                    <tr key={category.id} className="hover:bg-slate-50/70 align-top">
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-slate-900">{category.name}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <code className="inline-block rounded-lg bg-slate-100 border border-slate-200 px-2 py-1 text-xs text-slate-800 break-all max-w-[320px]">
                          {category.code}
                        </code>
                        <p className="text-[11px] text-slate-500 mt-1.5">
                          Dipakai untuk token{" "}
                          <code className="font-semibold">{"{kode_kategori}"}</code>.
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${
                            category.active
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-slate-200 bg-slate-100 text-slate-600"
                          }`}
                        >
                          {category.active ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5" />
                          )}
                          {category.active ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs text-slate-600 whitespace-nowrap">
                          {formatDateTime(category.updated_at)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        {confirming ? (
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <span className="text-xs font-semibold text-rose-700">
                              Hapus kategori?
                            </span>
                            <button
                              type="button"
                              onClick={() => void deleteCategory(category)}
                              disabled={busy}
                              className="min-h-[34px] px-2.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-60 inline-flex items-center gap-1.5"
                            >
                              {busy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="w-3.5 h-3.5" />
                              )}
                              Ya, Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              disabled={busy}
                              className="min-h-[34px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              to={`/tu/format-penomoran/${category.id}/ubah`}
                              className="min-h-[34px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Edit
                            </Link>
                            <button
                              type="button"
                              onClick={() => void toggleActive(category)}
                              disabled={busy}
                              title={
                                category.active
                                  ? "Nonaktifkan kategori"
                                  : "Aktifkan kategori"
                              }
                              className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-semibold disabled:opacity-60 flex items-center gap-1.5 whitespace-nowrap ${
                                category.active
                                  ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                  : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                              }`}
                            >
                              {busy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Power className="w-3.5 h-3.5" />
                              )}
                              {category.active ? "Nonaktifkan" : "Aktifkan"}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActionError(null);
                                setConfirmDeleteId(category.id);
                              }}
                              disabled={busy}
                              aria-label={`Hapus kategori ${category.name}`}
                              title="Hapus kategori"
                              className="min-h-[34px] w-[34px] rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-60 flex items-center justify-center"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
