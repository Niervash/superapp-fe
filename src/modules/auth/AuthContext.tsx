import React, { createContext, useContext, useEffect, useState } from "react";
import { ApiError, apiRequest, getStoredToken, setStoredToken } from "../../lib/api";

const USER_CACHE_KEY = "superapp_user_cache";

function getCachedAuthUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_CACHE_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

function setCachedAuthUser(user: AuthUser | null): void {
  try {
    if (user) {
      localStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(USER_CACHE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export type UserRole = "admin" | "petugas" | "pengguna" | "tu";

export interface AuthUser {
  id: string;
  name: string;
  username: string;
  role: UserRole;
  active: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    return getStoredToken() ? getCachedAuthUser() : null;
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setCachedAuthUser(null);
      setLoading(false);
      return;
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      // Keep cached user while offline so user does not lose access
      setLoading(false);
      return;
    }
    apiRequest<AuthUser>("/auth/me")
      .then((u) => {
        setUser(u);
        setCachedAuthUser(u);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          setStoredToken(null);
          setCachedAuthUser(null);
          setUser(null);
        }
        // On network errors / 5xx, keep cached user & token for offline continuity
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(username: string, password: string) {
    const res = await apiRequest<{ access_token: string; user: AuthUser }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    setStoredToken(res.access_token);
    setCachedAuthUser(res.user);
    setUser(res.user);
  }

  async function logout() {
    try {
      await apiRequest("/auth/logout", { method: "POST" });
    } catch {
      // ignore network error on logout
    }
    setStoredToken(null);
    setCachedAuthUser(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
