import React, { useEffect, useState } from "react";
import { Plus, Shield, UserCheck, UserX } from "lucide-react";
import { apiRequest, ApiError } from "../../lib/api";
import { AuthUser, UserRole, useAuth } from "../auth/AuthContext";

export function SettingsPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("petugas");
  const [saving, setSaving] = useState(false);

  async function loadUsers() {
    setLoading(true);
    try {
      const list = await apiRequest<AuthUser[]>("/auth/users");
      setUsers(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memuat daftar akun.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await apiRequest("/auth/users", {
        method: "POST",
        body: JSON.stringify({ name, username, password, role }),
      });
      setName("");
      setUsername("");
      setPassword("");
      loadUsers();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal membuat akun.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(u: AuthUser) {
    try {
      await apiRequest(`/auth/users/${u.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !u.active }),
      });
      loadUsers();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memperbarui akun.");
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Pengaturan Akun</h1>
        <p className="text-sm text-slate-500">Kelola akun petugas absensi dan admin.</p>
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
          {error}
        </div>
      )}

      <form
        onSubmit={handleCreateUser}
        className="bg-white rounded-2xl border border-surface-border p-4 space-y-3"
      >
        <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
          <Plus className="w-4 h-4 text-brand-600" />
          <span>Buat Akun Baru</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama lengkap"
            className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
          />
          <input
            type="text"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Username"
            className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
          />
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Kata sandi (min 6)"
            className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="petugas">Petugas Absensi</option>
            <option value="pengguna">Pengguna / Guru (Nilai Terpisah)</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="min-h-[42px] px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold"
        >
          {saving ? "Menyimpan..." : "Tambah Akun"}
        </button>
      </form>

      <div className="bg-white rounded-2xl border border-surface-border divide-y divide-slate-100">
        {loading ? (
          <p className="p-6 text-center text-sm text-slate-500">Memuat akun...</p>
        ) : (
          users.map((u) => (
            <div key={u.id} className="p-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="font-medium text-sm text-slate-900 flex items-center gap-1.5">
                  <span>{u.name}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 capitalize">
                    <Shield className="w-3 h-3 inline mr-0.5" />
                    {u.role}
                  </span>
                </p>
                <p className="text-xs text-slate-500">
                  @{u.username} · {u.active ? "Aktif" : "Nonaktif"}
                </p>
              </div>
              {u.id !== currentUser?.id && (
                <button
                  type="button"
                  onClick={() => toggleActive(u)}
                  className="min-h-[38px] px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1"
                >
                  {u.active ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                  <span>{u.active ? "Nonaktifkan" : "Aktifkan"}</span>
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
