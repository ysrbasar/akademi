import { isIP } from 'node:net';

/** IP adresini kişisel veri olarak ele alır: IPv4 son oktet, IPv6 son 80 bit sıfırlanır. */
export function maskIp(ip: string | undefined | null): string | null {
  if (!ip) return null;
  const clean = ip.startsWith('::ffff:') ? ip.slice(7) : ip;
  const v = isIP(clean);
  if (v === 4) return clean.split('.').slice(0, 3).concat('0').join('.');
  if (v === 6) {
    const groups = clean.split(':');
    return `${groups.slice(0, 3).join(':')}::`;
  }
  return null;
}

const SENSITIVE_KEYS = /pass(word)?|secret|token|authorization|cookie|cvv|card|iban|tckn|identity|mfa|otp|code/i;
const EMAIL_RE = /([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;
const PHONE_RE = /\+?\d[\d\s-]{8,}\d/g;

/** Log ve audit metadata'sında kişisel/hassas verileri maskeler. */
export function redact(value: unknown, depth = 0): unknown {
  if (depth > 6) return '[derin]';
  if (value == null) return value;
  if (typeof value === 'string') return value.replace(EMAIL_RE, '$1***@$2').replace(PHONE_RE, '[telefon]');
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = SENSITIVE_KEYS.test(k) ? '[gizlendi]' : redact(v, depth + 1);
  }
  return out;
}

export function describeUserAgent(ua: string | undefined): string {
  if (!ua) return 'Bilinmeyen cihaz';
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Bilinmeyen sistem';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Tarayıcı';
  return `${browser} · ${os}`;
}
