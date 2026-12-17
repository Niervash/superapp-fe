import { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Archive,
  Award,
  BarChart3,
  BookOpen,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  Download,
  GraduationCap,
  Hash,
  Home,
  Layers,
  LogOut,
  Search,
  Settings,
  UserCheck,
  Users,
  WifiOff,
} from "lucide-react";
import { usePwaInstall } from "../lib/usePwaInstall";
import { useOfflineSync } from "../lib/offlineSync";
import { useAuth } from "../modules/auth/AuthContext";
import { PwaInstallBanner, PwaInstallModal } from "./PwaInstallControls";
import { SyncManagerModal, SyncStatusButton } from "./SyncStatusControls";

export function AppShell() {
  const { user, logout } = useAuth();
  const {
    isOnline,
    syncStatus,
    queue,
    pendingCount,
    actionRequiredCount,
    otherUsersPending,
    checkingConnection,
    checkConnection,
    syncNow,
  } = useOfflineSync();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuQuery, setMenuQuery] = useState("");
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [akademikOpen, setAkademikOpen] = useState(false);
  const akademikRef = useRef<HTMLDivElement>(null);
  const {
    isInstalled,
    canPromptNatively,
    isIos,
    isMobile,
    bannerDismissed,
    promptInstall,
    dismissBanner,
  } = usePwaInstall();

  useEffect(() => {
    setAkademikOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (akademikRef.current && !akademikRef.current.contains(e.target as Node)) {
        setAkademikOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") setAkademikOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  async function handleInstallClick() {
    const result = await promptInstall();
    if (result === "manual") {
      setInstallModalOpen(true);
    }
  }

  async function handleLogout() {
    if (queue.length > 0) {
      setLogoutConfirmOpen(true);
      return;
    }
    await logout();
    navigate("/mulai");
  }

  async function confirmForceLogout() {
    setLogoutConfirmOpen(false);
    await logout();
    navigate("/mulai");
  }

  const mainNavItems = useMemo(() => {
    if (user?.role === "tu") {
      return [{ to: "/tu", label: "Beranda", icon: Home, end: true }];
    }
    const items = [
      { to: "/", label: "Beranda", icon: Home, end: true },
      { to: "/absensi", label: "Absensi", icon: ClipboardCheck },
      { to: "/nilai", label: "Rekap Nilai", icon: Award },
      { to: "/siswa", label: "Data Siswa", icon: Users },
      { to: "/rekap", label: "Rekap", icon: BarChart3 },
    ];
    if (user?.role === "pengguna") {
      items.push({ to: "/arsip-surat", label: "Arsip Surat", icon: Archive });
    }
    return items;
  }, [user?.role]);

  const akademikSubItems = useMemo(
    () => [
      {
        to: "/akademik?tab=assignments",
        label: "Penugasan Guru",
        desc: "Atur guru, kelas & mapel",
        icon: UserCheck,
      },
      {
        to: "/akademik?tab=subjects",
        label: "Mata Pelajaran",
        desc: "Tambah & kelola mapel",
        icon: BookOpen,
      },
      {
        to: "/akademik?tab=levels",
        label: "Jenjang & Kelas",
        desc: "SD, SMP & tingkat kelas",
        icon: Layers,
      },
    ],
    []
  );

  const navItems = useMemo(
    () => [
      ...mainNavItems,
      ...(user?.role === "admin"
        ? [
            { to: "/admin/pengajuan-sarana", label: "Pengajuan", icon: ClipboardList },
            { to: "/akademik", label: "Akademik", icon: BookOpen },
            { to: "/pengaturan", label: "Pengaturan", icon: Settings },
          ]
        : []),
      ...(user?.role === "tu"
        ? [
            { to: "/tu/arsip-surat", label: "Arsip Surat", icon: Archive },
            { to: "/tu/format-penomoran", label: "Format Penomoran", icon: Hash },
            { to: "/tu/pengajuan-sarana", label: "Pengajuan", icon: ClipboardList },
          ]
        : []),
    ],
    [mainNavItems, user?.role]
  );

  const searchableItems = useMemo(
    () => [
      ...mainNavItems,
      ...(user?.role === "admin"
        ? [
            {
              to: "/admin/pengajuan-sarana",
              label: "Pengajuan Sarana & Prasarana",
              icon: ClipboardList,
            },
            ...akademikSubItems.map(({ to, label, icon }) => ({ to, label, icon })),
            { to: "/pengaturan", label: "Pengaturan Akun", icon: Settings },
          ]
        : []),
      ...(user?.role === "tu"
        ? [
            { to: "/tu/arsip-surat", label: "Arsip Surat", icon: Archive },
            { to: "/tu/format-penomoran", label: "Format Penomoran", icon: Hash },
            {
              to: "/tu/pengajuan-sarana",
              label: "Pengajuan Sarana & Prasarana",
              icon: ClipboardList,
            },
          ]
        : []),
    ],
    [mainNavItems, akademikSubItems, user?.role]
  );

  const filteredNavItems = useMemo(() => {
    const q = menuQuery.trim().toLowerCase();
    if (!q) return [];
    return searchableItems.filter((item) => item.label.toLowerCase().includes(q));
  }, [menuQuery, searchableItems]);

  const isAkademikActive = location.pathname.startsWith("/akademik");

  const userInitial = (user?.name || "U").trim().charAt(0).toUpperCase();

  return (
    <div className="min-h-[100dvh] w-full overflow-x-clip flex flex-col bg-white md:bg-surface-muted">
      <PwaInstallBanner
        visible={!isInstalled && !bannerDismissed && (canPromptNatively || isIos)}
        onInstall={handleInstallClick}
        onDismiss={dismissBanner}
      />

      {!isOnline && (
        <div
          role="status"
          className="bg-amber-100 border-b border-amber-300 text-amber-900 px-4 py-2 text-xs sm:text-sm flex flex-wrap items-center justify-center gap-2"
        >
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>
            {user?.role === "tu"
              ? "Mode Offline aktif — koneksi ke server terputus. Data administrasi akan dimuat ulang saat koneksi kembali."
              : "Mode Offline aktif — perubahan Absensi & Rekap Nilai disimpan di antrean lokal dan akan disinkronkan saat koneksi kembali."}
          </span>
          <button
            type="button"
            onClick={() => checkConnection()}
            disabled={checkingConnection}
            className="px-2.5 py-1 rounded-full bg-amber-200/80 hover:bg-amber-300/80 text-amber-950 text-xs font-semibold transition-colors disabled:opacity-50"
          >
            {checkingConnection ? "Mengecek..." : "Refresh Cek Koneksi"}
          </button>
        </div>
      )}

      {otherUsersPending.count > 0 && (
        <div
          role="status"
          className="bg-indigo-50 border-b border-indigo-200 text-indigo-900 px-4 py-2 text-xs flex items-center justify-center gap-2"
        >
          <span>
            Info perangkat bersama: ada {otherUsersPending.count} perubahan offline belum tersinkron dari
            akun <strong>{otherUsersPending.userNames.join(", ")}</strong> (tetap disimpan aman).
          </span>
        </div>
      )}

      {/* Desktop Navbar */}
      <header className="hidden md:block bg-white/95 backdrop-blur border-b border-surface-border sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 lg:gap-5 min-w-0">
            <NavLink to="/" className="flex items-center gap-2 shrink-0 group">
              <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 to-indigo-600 text-white flex items-center justify-center shadow-sm">
                <GraduationCap className="w-5 h-5" />
              </span>
              <div className="leading-tight hidden lg:block">
                <span className="font-bold text-slate-900 tracking-tight block text-sm">
                  Super App
                </span>
                <span className="text-[11px] text-slate-500 block">Sekolah</span>
              </div>
            </NavLink>

            <nav className="flex items-center gap-1" aria-label="Navigasi utama">
              {mainNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `px-2.5 lg:px-3 py-1.5 rounded-full text-[13px] lg:text-sm font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? "bg-rose-500 text-white shadow-sm"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}

              {user?.role === "tu" && (
                <>
                  <span className="h-5 w-px bg-slate-200 mx-1 shrink-0" aria-hidden="true" />

                  <NavLink
                    to="/tu/arsip-surat"
                    className={({ isActive }) =>
                      `px-2.5 lg:px-3 py-1.5 rounded-full text-[13px] lg:text-sm font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? "bg-rose-500 text-white shadow-sm"
                          : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                      }`
                    }
                  >
                    <Archive className="w-4 h-4 shrink-0" />
                    <span>Arsip Surat</span>
                  </NavLink>

                  <NavLink
                    to="/tu/format-penomoran"
                    className={({ isActive }) =>
                      `px-2.5 lg:px-3 py-1.5 rounded-full text-[13px] lg:text-sm font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? "bg-rose-500 text-white shadow-sm"
                          : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                      }`
                    }
                  >
                    <Hash className="w-4 h-4 shrink-0" />
                    <span>Format Penomoran</span>
                  </NavLink>

                  <NavLink
                    to="/tu/pengajuan-sarana"
                    className={({ isActive }) =>
                      `px-2.5 lg:px-3 py-1.5 rounded-full text-[13px] lg:text-sm font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? "bg-rose-500 text-white shadow-sm"
                          : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                      }`
                    }
                  >
                    <ClipboardList className="w-4 h-4 shrink-0" />
                    <span>Pengajuan</span>
                  </NavLink>
                </>
              )}

              {user?.role === "admin" && (
                <>
                  <span className="h-5 w-px bg-slate-200 mx-1 shrink-0" aria-hidden="true" />

                  <NavLink
                    to="/admin/pengajuan-sarana"
                    className={({ isActive }) =>
                      `px-2.5 lg:px-3 py-1.5 rounded-full text-[13px] lg:text-sm font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? "bg-rose-500 text-white shadow-sm"
                          : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                      }`
                    }
                  >
                    <ClipboardList className="w-4 h-4 shrink-0" />
                    <span>Pengajuan</span>
                  </NavLink>

                  <div className="relative shrink-0" ref={akademikRef}>
                    <button
                      type="button"
                      onClick={() => setAkademikOpen((prev) => !prev)}
                      aria-expanded={akademikOpen}
                      aria-haspopup="menu"
                      className={`px-2.5 lg:px-3 py-1.5 rounded-full text-[13px] lg:text-sm font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                        isAkademikActive
                          ? "bg-rose-500 text-white shadow-sm"
                          : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <BookOpen className="w-4 h-4 shrink-0" />
                      <span>Akademik</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform ${
                          akademikOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {akademikOpen && (
                      <div
                        role="menu"
                        className="absolute left-0 mt-2 w-60 bg-white rounded-2xl border border-slate-200 shadow-lg py-1.5 z-50"
                      >
                        {akademikSubItems.map((sub) => {
                          const SubIcon = sub.icon;
                          return (
                            <NavLink
                              key={sub.to}
                              to={sub.to}
                              role="menuitem"
                              onClick={() => setAkademikOpen(false)}
                              className="px-3.5 py-2.5 flex items-start gap-2.5 hover:bg-slate-50 transition-colors"
                            >
                              <span className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 mt-0.5">
                                <SubIcon className="w-4 h-4" />
                              </span>
                              <div className="min-w-0 leading-tight">
                                <p className="text-sm font-semibold text-slate-800">{sub.label}</p>
                                <p className="text-[11px] text-slate-500 mt-0.5">{sub.desc}</p>
                              </div>
                            </NavLink>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <NavLink
                    to="/pengaturan"
                    className={({ isActive }) =>
                      `px-2.5 lg:px-3 py-1.5 rounded-full text-[13px] lg:text-sm font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? "bg-rose-500 text-white shadow-sm"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      }`
                    }
                  >
                    <Settings className="w-4 h-4 shrink-0" />
                    <span>Pengaturan</span>
                  </NavLink>
                </>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user?.role !== "tu" && (
              <SyncStatusButton onClick={() => setSyncModalOpen(true)} />
            )}
            {!isInstalled && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="min-h-[36px] px-2.5 lg:px-3 py-1.5 rounded-full bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200/80 text-xs lg:text-sm font-semibold flex items-center gap-1.5 transition-colors shrink-0"
                title="Install Super App ke Desktop"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span className="hidden xl:inline">Install App</span>
              </button>
            )}
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200 shrink-0">
              <div
                className="w-8 h-8 rounded-full bg-indigo-50 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0"
                title={`${user?.name} (${user?.role})`}
              >
                {userInitial}
              </div>
              <div className="text-left leading-tight hidden lg:block max-w-[110px]">
                <p className="text-sm font-semibold text-slate-800 truncate">{user?.name}</p>
                <p className="text-[11px] text-slate-500 capitalize truncate">{user?.role}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[36px] px-2.5 lg:px-3 py-1.5 rounded-full border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs lg:text-sm font-medium flex items-center gap-1.5 shrink-0"
              aria-label="Keluar"
              title="Keluar"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span className="hidden lg:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Header + Horizontal Pill Navigation (No Bottom Bar) */}
      <header className="md:hidden bg-white sticky top-0 z-30 pt-3 pb-2 border-b border-slate-100">
        <div className="px-4 flex items-center gap-2.5 relative">
          <NavLink
            to="/"
            aria-label="Beranda Super App"
            className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-100 to-rose-100 border border-rose-200/60 text-rose-600 flex items-center justify-center shrink-0 shadow-xs"
          >
            <GraduationCap className="w-5 h-5" />
          </NavLink>

          <div className="flex-1 min-w-0 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={menuQuery}
              onChange={(e) => setMenuQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && filteredNavItems.length > 0) {
                  navigate(filteredNavItems[0].to);
                  setMenuQuery("");
                }
              }}
              placeholder="Cari menu..."
              aria-label="Cari menu"
              className="w-full h-10 pl-9 pr-3 rounded-full bg-slate-100/80 text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-rose-400"
            />

            {filteredNavItems.length > 0 && (
              <div className="absolute left-0 right-0 top-11 bg-white rounded-2xl border border-slate-200 shadow-lg py-1.5 z-40">
                {filteredNavItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.to}
                      type="button"
                      onClick={() => {
                        navigate(item.to);
                        setMenuQuery("");
                      }}
                      className="w-full px-3.5 py-2.5 text-left text-sm font-medium text-slate-800 hover:bg-slate-50 flex items-center gap-2.5"
                    >
                      <Icon className="w-4 h-4 text-rose-500" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {user?.role !== "tu" && (
            <SyncStatusButton onClick={() => setSyncModalOpen(true)} compact />
          )}
          {!isInstalled && (
              <button
                type="button"
                onClick={handleInstallClick}
                aria-label="Install aplikasi"
              title="Install ke Layar Utama"
              className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-600 hover:bg-indigo-100 flex items-center justify-center shrink-0"
            >
              <Download className="w-5 h-5" />
            </button>
          )}

          <button
            type="button"
            onClick={handleLogout}
            aria-label="Keluar"
            title={`Keluar (${user?.name || "Akun"})`}
            className="w-10 h-10 rounded-full text-slate-700 hover:bg-slate-100 flex items-center justify-center shrink-0"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>

        {/* Horizontal Scrollable Pill Tabs */}
        <nav
          aria-label="Navigasi modul"
          className="mt-3 px-4 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `px-4 py-2 rounded-full text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all ${
                    isActive
                      ? "bg-[#F43F5E] text-white shadow-sm"
                      : "text-slate-700 hover:bg-slate-100"
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 min-w-0 max-w-6xl w-full mx-auto px-4 py-5">
        <Outlet />
      </main>

      <PwaInstallModal
        open={installModalOpen}
        isIos={isIos}
        isMobile={isMobile}
        onClose={() => setInstallModalOpen(false)}
      />

      <SyncManagerModal open={syncModalOpen} onClose={() => setSyncModalOpen(false)} />

      {logoutConfirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi Keluar"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              Masih Ada Perubahan Belum Disinkronkan
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Anda masih memiliki <strong>{pendingCount + actionRequiredCount}</strong> perubahan lokal
              (status:{" "}
              <strong>
                {syncStatus === "action_required" ? "Perlu tindakan" : "Menunggu sinkronisasi"}
              </strong>
              ). Antrean lokal Anda akan tetap disimpan aman di perangkat ini jika Anda keluar, namun
              disarankan menyinkronkan terlebih dahulu jika sedang online.
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(false)}
                className="min-h-[38px] px-3.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              {isOnline && (
                <button
                  type="button"
                  onClick={async () => {
                    setLogoutConfirmOpen(false);
                    await syncNow();
                  }}
                  className="min-h-[38px] px-3.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
                >
                  Sinkronkan Sekarang
                </button>
              )}
              <button
                type="button"
                onClick={confirmForceLogout}
                className="min-h-[38px] px-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                Tetap Keluar (Simpan Antrean)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
