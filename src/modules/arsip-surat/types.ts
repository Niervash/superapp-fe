export type ArsipStatus = "Draft" | "Diterbitkan" | "Dibatalkan" | "Tidak Terpakai";
export type DocumentAccess = "semua_guru" | "hanya_tu";
export type Jenjang = "SD" | "SMP" | "SMA";
export type Classification = "A" | "B" | "C";

export interface ArsipCategory {
  id: string;
  name: string;
  code: string;
  number_format: string;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ArsipJenjangSetting {
  jenjang: Jenjang;
  jenjang_code: string;
  school_code: string;
  location: string;
  number_format: string;
  configured: boolean;
  updated_at: string;
}

export interface NumberPreview {
  preview: string;
  sequence: number;
}

export interface ArsipSurat {
  id: string;
  letter_number: string;
  category_id: string | null;
  category_name: string | null;
  category_code: string | null;
  jenjang: Jenjang | null;
  classification: Classification | null;
  classification_label: string | null;
  letter_date: string;
  subject: string;
  status: ArsipStatus;
  document_access: DocumentAccess;
  public_visible: boolean;
  has_document: boolean;
  document_original_name: string | null;
  document_content_type: string | null;
  document_size: number | null;
  issued_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PublicArsipSurat {
  letter_number: string;
  letter_date: string;
  subject: string;
  category_name: string | null;
  category_code: string | null;
  jenjang: Jenjang | null;
  classification: Classification | null;
  classification_label: string | null;
  status: ArsipStatus;
}

export interface ArsipFilters {
  q: string;
  number: string;
  subject: string;
  year: string;
  date_from: string;
  date_to: string;
  status: string;
  document_access: string;
  jenjang: string;
  classification: string;
}

export const EMPTY_ARSIP_FILTERS: ArsipFilters = {
  q: "",
  number: "",
  subject: "",
  year: "",
  date_from: "",
  date_to: "",
  status: "",
  document_access: "",
  jenjang: "",
  classification: "",
};

export const JENJANG_OPTIONS: Jenjang[] = ["SD", "SMP", "SMA"];

export const CLASSIFICATION_OPTIONS: Array<{
  value: Classification;
  label: string;
  description: string;
}> = [
  { value: "A", label: "Internal", description: "Surat untuk kebutuhan internal." },
  { value: "B", label: "Eksternal", description: "Surat ditujukan ke pihak eksternal." },
  { value: "C", label: "Istimewa", description: "Surat dengan klasifikasi istimewa." },
];

export function classificationDisplayName(
  surat: Pick<ArsipSurat, "classification" | "classification_label">
): string {
  if (!surat.classification) return "-";
  return `${surat.classification} — ${surat.classification_label || ""}`.trim();
}

export const ARSIP_STATUS_OPTIONS: ArsipStatus[] = [
  "Draft",
  "Diterbitkan",
  "Dibatalkan",
  "Tidak Terpakai",
];

export const DOCUMENT_ACCESS_OPTIONS: Array<{
  value: DocumentAccess;
  label: string;
  description: string;
}> = [
  {
    value: "semua_guru",
    label: "Semua Guru",
    description: "Guru dapat melihat, membuka, dan mengunduh dokumen jika surat diterbitkan.",
  },
  {
    value: "hanya_tu",
    label: "Hanya TU",
    description: "Surat dan dokumen hanya dapat diakses oleh akun TU.",
  },
];

export function accessLabel(access: DocumentAccess): string {
  return access === "semua_guru" ? "Semua Guru" : "Hanya TU";
}

export function statusBadgeClass(status: ArsipStatus): string {
  switch (status) {
    case "Diterbitkan":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "Draft":
      return "bg-sky-50 text-sky-700 border-sky-200";
    case "Dibatalkan":
      return "bg-rose-50 text-rose-700 border-rose-200";
    case "Tidak Terpakai":
      return "bg-slate-100 text-slate-600 border-slate-200";
  }
}

export function accessBadgeClass(access: DocumentAccess): string {
  return access === "semua_guru"
    ? "bg-teal-50 text-teal-700 border-teal-200"
    : "bg-amber-50 text-amber-700 border-amber-200";
}

const dateFormatter = new Intl.DateTimeFormat("id-ID", { dateStyle: "long" });
const dateTimeFormatter = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "long",
  timeStyle: "short",
});

export function formatLetterDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (match) {
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    if (!Number.isNaN(date.getTime())) return dateFormatter.format(date);
  }
  const fallback = new Date(value);
  return Number.isNaN(fallback.getTime()) ? value : dateFormatter.format(fallback);
}

export function formatDateTime(value: string | null): string {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : dateTimeFormatter.format(date);
}

export function formatFileSize(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes)) return "-";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function documentAllowedForTeacher(surat: ArsipSurat): boolean {
  return (
    surat.status === "Diterbitkan" &&
    surat.document_access === "semua_guru" &&
    surat.has_document
  );
}

export function buildArsipQuery(filters: ArsipFilters): string {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.number.trim()) params.set("number", filters.number.trim());
  if (filters.subject.trim()) params.set("subject", filters.subject.trim());
  if (filters.year.trim()) params.set("year", filters.year.trim());
  if (filters.date_from) params.set("date_from", filters.date_from);
  if (filters.date_to) params.set("date_to", filters.date_to);
  if (filters.status) params.set("status", filters.status);
  if (filters.document_access) params.set("document_access", filters.document_access);
  if (filters.jenjang) params.set("jenjang", filters.jenjang);
  if (filters.classification) params.set("classification", filters.classification);
  params.set("limit", "200");
  return params.toString();
}

export function categoryDisplayName(
  surat: Pick<ArsipSurat, "category_name" | "category_code">
): string {
  if (!surat.category_name) return "Arsip lama";
  return surat.category_code
    ? `${surat.category_name} (${surat.category_code})`
    : surat.category_name;
}

export function rupiahSafeFilename(surat: ArsipSurat): string {
  const fallback = `surat-${surat.letter_number.replace(/[\\/:*?"<>|]+/g, "-")}`;
  return surat.document_original_name || fallback;
}
