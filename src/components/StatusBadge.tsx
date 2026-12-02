export type AttendanceStatus = "H" | "S" | "I" | "A";

export const STATUS_META: Record<
  AttendanceStatus,
  { label: string; short: string; bg: string; text: string; border: string }
> = {
  H: {
    label: "Hadir",
    short: "H",
    bg: "bg-green-100",
    text: "text-green-800",
    border: "border-green-300",
  },
  S: {
    label: "Sakit",
    short: "S",
    bg: "bg-amber-100",
    text: "text-amber-800",
    border: "border-amber-300",
  },
  I: {
    label: "Izin",
    short: "I",
    bg: "bg-blue-100",
    text: "text-blue-800",
    border: "border-blue-300",
  },
  A: {
    label: "Alpa",
    short: "A",
    bg: "bg-red-100",
    text: "text-red-800",
    border: "border-red-300",
  },
};

export function StatusBadge({ status }: { status: AttendanceStatus }) {
  const m = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${m.bg} ${m.text} ${m.border}`}
    >
      {m.short} · {m.label}
    </span>
  );
}
