import { hmacSha256, safeEqual } from './crypto';

/**
 * Yalnızca HS256 destekleyen, bağımlılıksız ve sıkı JWT uygulaması.
 * `alg` başlığı sabit beklenir (alg=none / algoritma karışıklığı saldırılarına kapalı).
 */
export interface AccessTokenClaims {
  sub: string;
  sid: string;
  roles: string[];
  /** Oturumda MFA doğrulandı mı */
  mfa: boolean;
  iat: number;
  exp: number;
  iss: string;
  aud: string;
}

const HEADER = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
export const JWT_ISSUER = 'odak-api';
export const JWT_AUDIENCE = 'odak-web';

export function signJwt(claims: Omit<AccessTokenClaims, 'iat' | 'exp' | 'iss' | 'aud'>, secret: string, ttlSeconds: number, now = Date.now()): string {
  const iat = Math.floor(now / 1000);
  const payload: AccessTokenClaims = { ...claims, iat, exp: iat + ttlSeconds, iss: JWT_ISSUER, aud: JWT_AUDIENCE };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = hmacSha256(secret, `${HEADER}.${body}`).toString('base64url');
  return `${HEADER}.${body}.${sig}`;
}

export function verifyJwt(token: string, secret: string, now = Date.now()): AccessTokenClaims | null {
  if (typeof token !== 'string' || token.length > 4096) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts as [string, string, string];
  if (!safeEqual(header, HEADER)) return null;
  const expected = hmacSha256(secret, `${header}.${body}`).toString('base64url');
  if (!safeEqual(sig, expected)) return null;
  let claims: AccessTokenClaims;
  try {
    claims = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as AccessTokenClaims;
  } catch {
    return null;
  }
  const nowSec = Math.floor(now / 1000);
  if (typeof claims.exp !== 'number' || claims.exp <= nowSec) return null;
  if (typeof claims.iat !== 'number' || claims.iat > nowSec + 60) return null;
  if (claims.iss !== JWT_ISSUER || claims.aud !== JWT_AUDIENCE) return null;
  if (typeof claims.sub !== 'string' || typeof claims.sid !== 'string' || !Array.isArray(claims.roles)) return null;
  return claims;
}
