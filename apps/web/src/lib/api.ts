import type { ApiErrorBody } from '@odak/shared';

/** API'den dönen hatalar: `message` her zaman kullanıcıya gösterilebilir Türkçe metindir. */
export class ApiError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string, public readonly fieldErrors?: Record<string, string[]>) {
    super(message);
  }
}

/**
 * Tanıtım sürümü: NEXT_PUBLIC_DEMO_MODE=1 ile derlenir; istekler sunucu yerine tarayıcı içi sahte API'ye
 * (lib/demo/server.ts) gider. Normal derlemede bu dal hiç çalışmaz; demo kodu yalnızca
 * hiç yüklenmeyen ayrı bir parça olarak pakette kalır (Faz 8: derleme sırasında tamamen çıkarılacak).
 */
export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === '1';

const CSRF_COOKIE_NAMES = ['__Host-odak_csrf', 'odak_csrf'];

function readCookie(name: string): string | undefined {
  if (typeof document === 'undefined') return undefined;
  return document.cookie
    .split('; ')
    .find((c) => c.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

let csrfPromise: Promise<string> | null = null;
async function csrfToken(): Promise<string> {
  if (DEMO_MODE) return 'demo';
  for (const n of CSRF_COOKIE_NAMES) {
    const v = readCookie(n);
    if (v) return decodeURIComponent(v);
  }
  csrfPromise ??= fetch('/api/auth/csrf', { credentials: 'same-origin' })
    .then((r) => r.json() as Promise<{ csrfToken: string }>)
    .then((b) => b.csrfToken)
    .finally(() => {
      csrfPromise = null;
    });
  return csrfPromise;
}

let refreshPromise: Promise<boolean> | null = null;
async function tryRefresh(): Promise<boolean> {
  if (DEMO_MODE) return false;
  refreshPromise ??= (async () => {
    const res = await fetch('/api/auth/refresh', { method: 'POST', credentials: 'same-origin', headers: { 'x-csrf-token': await csrfToken() } });
    return res.ok;
  })().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

async function request<T>(method: Method, path: string, body?: unknown, retry = true): Promise<T> {
  const headers: Record<string, string> = { accept: 'application/json' };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (method !== 'GET') headers['x-csrf-token'] = await csrfToken();
  let res: Response;
  try {
    res = DEMO_MODE
      ? await (await import('./demo/server')).demoFetch(method, path, body)
      : await fetch(`/api${path}`, { method, headers, credentials: 'same-origin', body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.');
  }
  if (res.status === 401 && retry && !path.startsWith('/auth/login') && !path.startsWith('/auth/refresh')) {
    if (await tryRefresh()) return request<T>(method, path, body, false);
  }
  if (res.status === 403 && retry) {
    const clone = res.clone();
    const b = (await clone.json().catch(() => null)) as ApiErrorBody | null;
    if (b?.code === 'CSRF_INVALID') {
      document.cookie = 'odak_csrf=; Max-Age=0; path=/';
      return request<T>(method, path, body, false);
    }
  }
  if (!res.ok) {
    const b = (await res.json().catch(() => null)) as ApiErrorBody | null;
    throw new ApiError(res.status, b?.code ?? 'UNKNOWN', b?.message ?? 'İşlem tamamlanamadı. Lütfen tekrar deneyin.', b?.fieldErrors);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body ?? {}),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body ?? {}),
  delete: <T>(path: string) => request<T>('DELETE', path),
};

/** Sunucu bileşenlerinden (SSR) herkese açık API verisi almak için. */
export async function serverGet<T>(path: string, revalidate = 60): Promise<T | null> {
  if (DEMO_MODE) return ((await import('./demo/server')).demoServerGet(path) as T | null) ?? null;
  const base = process.env.API_INTERNAL_URL ?? 'http://localhost:4000';
  try {
    const res = await fetch(`${base}/api${path}`, { next: { revalidate }, headers: { accept: 'application/json' } });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`API ${res.status}`);
    return (await res.json()) as T;
  } catch (err) {
    console.error(`[serverGet] ${path}:`, (err as Error).message);
    return null;
  }
}
