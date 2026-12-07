import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from '../../config/env';

/** Kriptografik olarak güvenli, URL uyumlu rastgele token. */
export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export function hmacSha256(secret: string | Buffer, value: string | Buffer): Buffer {
  return createHmac('sha256', secret).update(value).digest();
}

export function safeEqual(a: string | Buffer, b: string | Buffer): boolean {
  const ab = typeof a === 'string' ? Buffer.from(a) : a;
  const bb = typeof b === 'string' ? Buffer.from(b) : b;
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

/**
 * Uygulama seviyesinde alan şifreleme (AES-256-GCM).
 * Biçim: "<anahtarId>.<iv b64url>.<tag b64url>.<şifreli b64url>"
 * Anahtar rotasyonu: yeni anahtar DATA_ENCRYPTION_KEYS'e eklenip aktif yapılır; eski
 * anahtarlar çözme için listede kalır. `needsReencryption` ile yeniden şifreleme yapılır.
 */
export function encryptField(plain: string, keyId = env().DATA_ENCRYPTION_ACTIVE_KEY): string {
  const key = env().DATA_ENCRYPTION_KEYS.get(keyId);
  if (!key) throw new Error('Şifreleme anahtarı bulunamadı.');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(keyId));
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [keyId, iv.toString('base64url'), tag.toString('base64url'), enc.toString('base64url')].join('.');
}

export function decryptField(payload: string): string {
  const [keyId, ivB64, tagB64, dataB64] = payload.split('.');
  if (!keyId || !ivB64 || !tagB64 || dataB64 === undefined) throw new Error('Şifreli veri biçimi geçersiz.');
  const key = env().DATA_ENCRYPTION_KEYS.get(keyId);
  if (!key) throw new Error('Şifreleme anahtarı bulunamadı.');
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64url'));
  decipher.setAAD(Buffer.from(keyId));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64url')), decipher.final()]).toString('utf8');
}

export function needsReencryption(payload: string): boolean {
  return payload.split('.')[0] !== env().DATA_ENCRYPTION_ACTIVE_KEY;
}
