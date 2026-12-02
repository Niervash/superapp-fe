import { Download, Monitor, Share, Smartphone, X } from "lucide-react";

interface PwaInstallModalProps {
  open: boolean;
  isIos: boolean;
  isMobile: boolean;
  onClose: () => void;
}

export function PwaInstallModal({ open, isIos, isMobile, onClose }: PwaInstallModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/icons/icon-192.png"
              alt="Super App Absensi"
              className="w-11 h-11 rounded-xl shadow-xs shrink-0"
            />
            <div>
              <h2 id="pwa-install-title" className="text-base font-bold text-slate-900">
                Install Super App
              </h2>
              <p className="text-xs text-slate-500">
                Pasang di layar utama untuk akses cepat seperti aplikasi native
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan install"
            className="w-8 h-8 rounded-full text-slate-500 hover:bg-slate-100 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isIos ? (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5 text-sm text-slate-700">
            <p className="font-semibold text-slate-900 flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-rose-500" />
              Cara Install di iPhone / iPad (Safari):
            </p>
            <ol className="list-decimal list-inside space-y-1.5 text-xs leading-relaxed">
              <li>
                Ketuk tombol{" "}
                <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                  Bagikan <Share className="w-3.5 h-3.5 text-indigo-600" />
                </span>{" "}
                di bilah bawah/atas Safari.
              </li>
              <li>
                Gulir ke bawah lalu pilih{" "}
                <span className="font-semibold text-slate-900">
                  &ldquo;Tambahkan ke Layar Utama&rdquo;
                </span>{" "}
                (Add to Home Screen).
              </li>
              <li>
                Ketuk <span className="font-semibold text-slate-900">Tambah</span> di pojok kanan atas.
              </li>
            </ol>
          </div>
        ) : isMobile ? (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5 text-sm text-slate-700">
            <p className="font-semibold text-slate-900 flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-rose-500" />
              Cara Install di HP Android (Chrome):
            </p>
            <ol className="list-decimal list-inside space-y-1.5 text-xs leading-relaxed">
              <li>
                Ketuk menu <span className="font-semibold text-slate-900">⋮ (tiga titik)</span> di
                pojok kanan atas browser.
              </li>
              <li>
                Pilih <span className="font-semibold text-slate-900">&ldquo;Install app&rdquo;</span>{" "}
                atau <span className="font-semibold text-slate-900">&ldquo;Tambahkan ke layar utama&rdquo;</span>.
              </li>
              <li>Konfirmasi dengan menekan <span className="font-semibold text-slate-900">Install</span>.</li>
            </ol>
          </div>
        ) : (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5 text-sm text-slate-700">
            <p className="font-semibold text-slate-900 flex items-center gap-2">
              <Monitor className="w-4 h-4 text-indigo-600" />
              Cara Install di Desktop (Chrome / Edge / Safari):
            </p>
            <ol className="list-decimal list-inside space-y-1.5 text-xs leading-relaxed">
              <li>
                Di Chrome atau Edge, klik ikon{" "}
                <span className="font-semibold text-slate-900">Install App</span> di sebelah kanan
                address bar, atau buka menu <span className="font-semibold text-slate-900">⋮ → Cast, save, and share → Install page as app</span>.
              </li>
              <li>
                Di Safari macOS, pilih menu <span className="font-semibold text-slate-900">File → Add to Dock</span>.
              </li>
            </ol>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[42px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors"
        >
          Mengerti
        </button>
      </div>
    </div>
  );
}

interface PwaInstallBannerProps {
  visible: boolean;
  onInstall: () => void;
  onDismiss: () => void;
}

export function PwaInstallBanner({ visible, onInstall, onDismiss }: PwaInstallBannerProps) {
  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Pasang aplikasi"
      className="bg-gradient-to-r from-indigo-600 to-rose-500 text-white px-4 py-2.5"
    >
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/icons/icon-192.png"
            alt=""
            className="w-8 h-8 rounded-lg shrink-0 ring-1 ring-white/30"
          />
          <div className="min-w-0 leading-tight">
            <p className="text-xs sm:text-sm font-semibold truncate">
              Install Super App Absensi
            </p>
            <p className="text-[11px] text-white/85 truncate">
              Buka langsung dari layar utama HP atau Desktop
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onInstall}
            className="px-3 py-1.5 rounded-full bg-white text-indigo-700 hover:bg-indigo-50 text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Install</span>
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Tutup banner install"
            className="w-7 h-7 rounded-full text-white/85 hover:bg-white/15 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
