import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Download, Lock, User } from "lucide-react";
import { PwaInstallModal } from "../../components/PwaInstallControls";
import { ApiError } from "../../lib/api";
import { usePwaInstall } from "../../lib/usePwaInstall";
import { useAuth } from "./AuthContext";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const { isInstalled, isIos, isMobile, promptInstall } = usePwaInstall();

  async function handleInstallClick() {
    const result = await promptInstall();
    if (result === "manual") {
      setInstallModalOpen(true);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !password) {
      setError("Masukkan username dan kata sandi.");
      return;
    }
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      navigate("/", { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal masuk. Periksa koneksi Anda.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-muted px-4 py-8">
      <div className="w-full max-w-sm bg-white rounded-2xl border border-surface-border shadow-sm p-6">
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-brand-600 text-white font-bold text-lg flex items-center justify-center mx-auto mb-3">
            SA
          </div>
          <h1 className="text-xl font-bold text-slate-900">Masuk ke Super App</h1>
          <p className="text-sm text-slate-500 mt-1">Masuk untuk mengakses layanan Super App sesuai peran Anda</p>
        </div>

        <Link
          to="/mulai"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 mb-4"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke halaman awal</span>
        </Link>

        {error && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="username" className="block text-sm font-medium text-slate-700 mb-1">
              Username
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-slate-300 text-sm focus:border-brand-600"
                placeholder="contoh: admin"
                disabled={submitting}
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-1">
              Kata Sandi
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-slate-300 text-sm focus:border-brand-600"
                placeholder="••••••••"
                disabled={submitting}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white font-semibold text-sm transition-colors"
          >
            {submitting ? "Memproses..." : "Masuk"}
          </button>
        </form>

        {!isInstalled && (
          <div className="mt-5 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={handleInstallClick}
              className="w-full min-h-[42px] rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Install Aplikasi (HP / Desktop)</span>
            </button>
          </div>
        )}
      </div>

      <PwaInstallModal
        open={installModalOpen}
        isIos={isIos}
        isMobile={isMobile}
        onClose={() => setInstallModalOpen(false)}
      />
    </div>
  );
}
