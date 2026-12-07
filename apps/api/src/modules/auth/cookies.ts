import type { CookieOptions, Response } from 'express';
import { env } from '../../config/env';

/**
 * Çerezler: erişim ve yenileme tokenları HttpOnly (JS erişemez → XSS ile çalınamaz).
 * CSRF tokenı JS tarafından okunup X-CSRF-Token başlığında geri gönderilir (double-submit).
 * Üretimde __Host- öneki: yalnızca HTTPS, alan adı sabit, path=/.
 */
export function cookieNames() {
  const secure = env().COOKIE_SECURE;
  const p = secure && !env().COOKIE_DOMAIN ? '__Host-' : '';
  return {
    access: `${p}odak_at`,
    // Yenileme çerezi yalnızca /api/auth yoluna gider; __Host- path=/ gerektirdiğinden __Secure- kullanılır.
    refresh: `${secure ? '__Secure-' : ''}odak_rt`,
    csrf: `${p}odak_csrf`,
  };
}

function base(): CookieOptions {
  const e = env();
  return { secure: e.COOKIE_SECURE, sameSite: 'lax', ...(e.COOKIE_DOMAIN ? { domain: e.COOKIE_DOMAIN } : {}) };
}

export function setAuthCookies(res: Response, accessToken: string, refreshToken: string, refreshExpires: Date): void {
  const n = cookieNames();
  res.cookie(n.access, accessToken, { ...base(), httpOnly: true, path: '/', maxAge: env().ACCESS_TOKEN_TTL_SECONDS * 1000 });
  res.cookie(n.refresh, refreshToken, { ...base(), httpOnly: true, sameSite: 'strict', path: '/api/auth', expires: refreshExpires });
}

export function clearAuthCookies(res: Response): void {
  const n = cookieNames();
  res.clearCookie(n.access, { ...base(), httpOnly: true, path: '/' });
  res.clearCookie(n.refresh, { ...base(), httpOnly: true, sameSite: 'strict', path: '/api/auth' });
}

export function setCsrfCookie(res: Response, token: string): void {
  res.cookie(cookieNames().csrf, token, { ...base(), httpOnly: false, path: '/', maxAge: 7 * 24 * 3600 * 1000 });
}
