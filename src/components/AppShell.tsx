import { useEffect, useMemo, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Award,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  Download,
  GraduationCap,
  Home,
  LogOut,
  Search,
  Settings,
  Users,
  WifiOff,
} from "lucide-react";
import { usePwaInstall } from "../lib/usePwaInstall";
import { useAuth } from "../modules/auth/AuthContext";
import { PwaInstallBanner, PwaInstallModal } from "./PwaInstallControls";

export function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [online, setOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);
  const [menuQuery, setMenuQuery] = useState("");
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const {
    isInstalled,
    canPromptNatively,
    isIos,
    isMobile,
    bannerDismissed,
    promptInstall,
    dismissBanner,
  } = usePwaInstall();

  async function handleInstallClick() {
    const result = await promptInstall();
    if (result === "manual") {
      setInstallModalOpen(true);
    }
  }

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  const navItems = useMemo(
    () => [
      { to: "/", label: "Beranda", icon: Home, end: true },
      { to: "/absensi", label: "Absensi", icon: ClipboardCheck },
      { to: "/nilai", label: "Rekap Nilai", icon: Award },
      { to: "/siswa", label: "Data Siswa", icon: Users },
      { to: "/rekap", label: "Rekap", icon: BarChart3 },
      ...(user?.role === "admin"
        ? [
            { to: "/akademik", label: "Akademik", icon: BookOpen },
            { to: "/pengaturan", label: "Pengaturan", icon: Settings },
          ]
        : []),
    ],
    [user?.role]
  );

  const filteredNavItems = useMemo(() => {
    const q = menuQuery.trim().toLowerCase();
    if (!q) return [];
    return navItems.filter((item) => item.label.toLowerCase().includes(q));
  }, [menuQuery, navItems]);

  const userInitial = (user?.name || "U").trim().charAt(0).toUpperCase();

  return (
    <div className="min-h-[100dvh] w-full overflow-x-clip flex flex-col bg-white md:bg-surface-muted">
      <PwaInstallBanner
        visible={!isInstalled && !bannerDismissed && (canPromptNatively || isIos)}
        onInstall={handleInstallClick}
        onDismiss={dismissBanner}
      />

      {!online && (
        <div
          role="status"
          className="bg-amber-100 border-b border-amber-300 text-amber-900 px-4 py-2 text-sm flex items-center justify-center gap-2"
        >
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>Tidak ada koneksi internet. Pastikan jaringan terhubung sebelum menyimpan.</span>
        </div>
      )}

      {/* Desktop Navbar */}
      <header className="hidden md:block bg-white/95 backdrop-blur border-b border-surface-border sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 min-w-0">
            <NavLink to="/" className="flex items-center gap-2.5 shrink-0 group">
              <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 to-indigo-600 text-white flex items-center justify-center shadow-sm">
                <GraduationCap className="w-5 h-5" />
              </span>
              <div className="leading-tight">
                <span className="font-bold text-slate-900 tracking-tight block text-sm">
                  Super App
                </span>
                <span className="text-[11px] text-slate-500 block">Sekolah</span>
              </div>
            </NavLink>

            <nav className="flex items-center gap-1" aria-label="Navigasi utama">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `px-3.5 py-2 rounded-full text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap ${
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
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {!isInstalled && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="min-h-[38px] px-3 py-1.5 rounded-full bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200/80 text-sm font-semibold flex items-center gap-1.5 transition-colors"
                title="Install Super App ke Desktop"
              >
                <Download className="w-4 h-4" />
                <span>Install App</span>
              </button>
            )}
            <div className="flex items-center gap-2.5 pl-3 border-l border-slate-200">
              <div className="w-8 h-8 rounded-full bg-indigo-50 text-indigo-700 font-bold text-xs flex items-center justify-center">
                {userInitial}
              </div>
              <div className="text-left leading-tight">
                <p className="text-sm font-semibold text-slate-800">{user?.name}</p>
                <p className="text-[11px] text-slate-500 capitalize">{user?.role}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[38px] px-3 py-1.5 rounded-full border border-slate-200 text-slate-700 hover:bg-slate-100 text-sm font-medium flex items-center gap-1.5"
              aria-label="Keluar"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar</span>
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
    </div>
  );
}
