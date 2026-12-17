const API_BASE =
  import.meta.env.VITE_API_BASE_URL || "https://superapp-be-production.up.railway.app/api";
const TOKEN_KEY = "superapp_token";

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  data?: unknown;
  constructor(status: number, message: string, data?: unknown) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export function isNetworkError(err: unknown): boolean {
  if (err instanceof ApiError) return false;
  return err instanceof TypeError || (err instanceof Error && /network|fetch|offline/i.test(err.message));
}

export async function pingServer(timeoutMs = 4500): Promise<boolean> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_BASE}/health`, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      credentials: "include",
    });
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("superapp:network-status", { detail: true }));
    }
  } catch (err) {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("superapp:network-status", { detail: false }));
    }
    throw err;
  }

  if (!res.ok) {
    let msg = `Terjadi kesalahan (${res.status})`;
    let data: unknown = undefined;
    try {
      data = await res.json();
      const rec = data as { detail?: unknown };
      if (typeof rec.detail === "string") {
        msg = rec.detail;
      } else if (Array.isArray(rec.detail) && rec.detail.length > 0) {
        const first = rec.detail[0] as { msg?: unknown; loc?: unknown };
        if (typeof first.msg === "string") {
          const loc = Array.isArray(first.loc) ? first.loc[first.loc.length - 1] : undefined;
          msg = typeof loc === "string" && !["body", "query", "path"].includes(loc)
            ? `${loc}: ${first.msg}`
            : first.msg;
        }
      } else if (rec.detail && typeof rec.detail === "object" && "message" in rec.detail) {
        const dMsg = (rec.detail as { message?: unknown }).message;
        if (typeof dMsg === "string") msg = dMsg;
      }
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(res.status, msg, data);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export async function downloadFile(path: string): Promise<Blob> {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    credentials: "include",
  });
  if (!res.ok) {
    let msg = `Gagal mengunduh berkas (${res.status}).`;
    let data: unknown = undefined;
    try {
      data = await res.json();
      const rec = data as { detail?: unknown };
      if (typeof rec.detail === "string") msg = rec.detail;
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(res.status, msg, data);
  }
  return res.blob();
}

export async function downloadCsv(path: string, filename: string): Promise<void> {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    credentials: "include",
  });
  if (!res.ok) {
    throw new ApiError(res.status, "Gagal mengunduh berkas CSV.");
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
