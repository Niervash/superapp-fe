import { Link } from "react-router-dom";
import { ChevronRight, FileText, Hash, LogIn } from "lucide-react";

export function EntryPage() {
  return (
    <div className="min-h-[100dvh] bg-surface-muted flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-brand-600 text-white font-bold text-lg flex items-center justify-center mx-auto mb-3">
            SA
          </div>
          <h1 className="text-xl font-bold text-slate-900">Super App Sekolah</h1>
          <p className="text-sm text-slate-500 mt-1">Pilih layanan yang ingin Anda buka</p>
        </div>

        <div className="space-y-3">
          <Link
            to="/login"
            className="group flex items-center gap-4 rounded-2xl border border-surface-border bg-white p-4 shadow-sm hover:shadow-md hover:border-brand-500/40 transition-all active:scale-[0.99]"
          >
            <span className="w-12 h-12 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
              <LogIn className="w-6 h-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-bold text-slate-900">Masuk ke Super App</span>
              <span className="block text-xs text-slate-500 mt-0.5">
                Untuk guru, TU, petugas, dan admin yang sudah memiliki akun.
              </span>
            </span>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-brand-600 shrink-0" />
          </Link>

          <Link
            to="/pengajuan-sarana"
            className="group flex items-center gap-4 rounded-2xl border border-surface-border bg-white p-4 shadow-sm hover:shadow-md hover:border-rose-400/50 transition-all active:scale-[0.99]"
          >
            <span className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <FileText className="w-6 h-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-bold text-slate-900">
                Isi Form Pengajuan Sarana dan Prasarana
              </span>
              <span className="block text-xs text-slate-500 mt-0.5">
                Tanpa perlu akun. Isi identitas mengajar dan daftar kebutuhan.
              </span>
            </span>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-rose-600 shrink-0" />
          </Link>

          <Link
            to="/informasi-nomor-surat"
            className="group flex items-center gap-4 rounded-2xl border border-surface-border bg-white p-4 shadow-sm hover:shadow-md hover:border-sky-400/50 transition-all active:scale-[0.99]"
          >
            <span className="w-12 h-12 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
              <Hash className="w-6 h-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-bold text-slate-900">
                Lihat Informasi Nomor Surat
              </span>
              <span className="block text-xs text-slate-500 mt-0.5">
                Tanpa perlu akun. Lihat nomor surat terbaru yang sudah diterbitkan
                dan boleh dilihat publik.
              </span>
            </span>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-sky-600 shrink-0" />
          </Link>
        </div>
      </div>
    </div>
  );
}
