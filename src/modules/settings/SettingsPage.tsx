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
    setError(null);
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

  async function handleRoleChange(u: AuthUser, nextRole: UserRole) {
    if (u.role === nextRole) return;
    setError(null);
    try {
      await apiRequest(`/auth/users/${u.id}`, {
        method: "PATCH",
        body: JSON.stringify({ role: nextRole }),
      });
      loadUsers();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal mengubah peran akun.");
    }
  }

  const roleLabel = (r: UserRole) =>
    r === "pengguna"
      ? "Guru (Pengguna)"
      : r === "petugas"
        ? "Petugas"
        : r === "tu"
          ? "TU (Tata Usaha)"
          : "Admin";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Pengaturan Akun</h1>
        <p className="text-sm text-slate-500">
          Kelola akun admin, TU (Tata Usaha), petugas absensi, dan guru (pengguna).
        </p>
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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
            <option value="tu">TU (Tata Usaha)</option>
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
            <div
              key={u.id}
              className="p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="font-medium text-sm text-slate-900 flex flex-wrap items-center gap-1.5">
                  <span className="truncate">{u.name}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 inline-flex items-center gap-1 shrink-0">
                    <Shield className="w-3 h-3" />
                    <span>{roleLabel(u.role)}</span>
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  @{u.username} · {u.active ? "Aktif" : "Nonaktif"}
                </p>
              </div>
              {u.id !== currentUser?.id && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    aria-label={`Ubah peran ${u.name}`}
                    value={u.role}
                    onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                    className="min-h-[38px] px-2.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 bg-white"
                  >
                    <option value="petugas">Petugas</option>
                    <option value="pengguna">Guru (Pengguna)</option>
                    <option value="tu">TU (Tata Usaha)</option>
                    <option value="admin">Admin</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => toggleActive(u)}
                    className="min-h-[38px] px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1"
                  >
                    {u.active ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                    <span>{u.active ? "Nonaktifkan" : "Aktifkan"}</span>
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
