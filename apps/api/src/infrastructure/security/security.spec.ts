import { resetEnvCache } from '../../config/env';
import { decryptField, encryptField, needsReencryption, randomToken, sha256Hex } from './crypto';
import { signJwt, verifyJwt } from './jwt';
import { base32Decode, base32Encode, hotp, totp, verifyTotp } from './totp';
import { maskIp, redact } from './privacy';
import { hashPassword, verifyPassword } from './password';

beforeEach(() => resetEnvCache());
const SECRET = 'x'.repeat(40);

describe('JWT (HS256)', () => {
  it('imzalar ve doğrular', () => {
    const t = signJwt({ sub: 'u1', sid: 's1', roles: ['parent'], mfa: false }, SECRET, 60);
    expect(verifyJwt(t, SECRET)?.sub).toBe('u1');
  });
  it('süresi dolmuş, farklı anahtarla imzalanmış veya alg=none tokenı reddeder', () => {
    const past = signJwt({ sub: 'u1', sid: 's1', roles: [], mfa: false }, SECRET, 60, Date.now() - 120_000);
    expect(verifyJwt(past, SECRET)).toBeNull();
    const other = signJwt({ sub: 'u1', sid: 's1', roles: [], mfa: false }, 'y'.repeat(40), 60);
    expect(verifyJwt(other, SECRET)).toBeNull();
    const [, body] = other.split('.');
    const none = `${Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url')}.${body}.`;
    expect(verifyJwt(none, SECRET)).toBeNull();
  });
  it('gövdesi değiştirilmiş tokenı (rol yükseltme) reddeder', () => {
    const t = signJwt({ sub: 'u1', sid: 's1', roles: ['parent'], mfa: false }, SECRET, 60);
    const [h, b, s] = t.split('.') as [string, string, string];
    const claims = JSON.parse(Buffer.from(b, 'base64url').toString());
    claims.roles = ['super_admin'];
    const forged = `${h}.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.${s}`;
    expect(verifyJwt(forged, SECRET)).toBeNull();
  });
});

describe('TOTP (RFC 6238)', () => {
  // RFC 4226 Ek D test vektörleri — sır "12345678901234567890"
  const secret = Buffer.from('12345678901234567890');
  it.each([[0, '755224'], [1, '287082'], [9, '520489']])('HOTP sayaç %i → %s', (c, code) => {
    expect(hotp(secret, c)).toBe(code);
  });
  it('base32 gidiş-dönüş', () => {
    expect(base32Decode(base32Encode(secret)).equals(secret)).toBe(true);
  });
  it('±1 adım toleransla doğrular, eski kodu reddeder', () => {
    const b32 = base32Encode(secret);
    const now = 1_700_000_000_000;
    expect(verifyTotp(b32, totp(b32, now - 30_000), now)).toBe(true);
    expect(verifyTotp(b32, totp(b32, now - 120_000), now)).toBe(false);
    expect(verifyTotp(b32, 'abcdef', now)).toBe(false);
  });
});

describe('alan şifreleme (AES-256-GCM)', () => {
  it('şifreler, çözer ve her seferinde farklı IV kullanır', () => {
    const a = encryptField('gizli');
    const b = encryptField('gizli');
    expect(a).not.toBe(b);
    expect(decryptField(a)).toBe('gizli');
  });
  it('anahtar rotasyonu: eski anahtarla şifrelenmiş veri çözülür ve yeniden şifreleme gerektiği bilinir', () => {
    const old = encryptField('veri', 'v2');
    expect(decryptField(old)).toBe('veri');
    expect(needsReencryption(old)).toBe(true);
    expect(needsReencryption(encryptField('veri'))).toBe(false);
  });
  it('değiştirilmiş şifreli veriyi reddeder', () => {
    const parts = encryptField('veri').split('.');
    parts[3] = Buffer.from('bozuk').toString('base64url');
    expect(() => decryptField(parts.join('.'))).toThrow();
  });
});

describe('gizlilik yardımcıları', () => {
  it('IP adresini maskeler', () => {
    expect(maskIp('192.168.10.25')).toBe('192.168.10.0');
    expect(maskIp('::ffff:10.1.2.3')).toBe('10.1.2.0');
    expect(maskIp('2001:db8:85a3:8d3:1319:8a2e:370:7348')).toBe('2001:db8:85a3::');
  });
  it('hassas anahtarları ve kişisel verileri gizler', () => {
    const r = redact({ password: 'x', nested: { token: 'y', note: 'ayse@example.com 0532 123 45 67' } }) as Record<string, any>;
    expect(r.password).toBe('[gizlendi]');
    expect(r.nested.token).toBe('[gizlendi]');
    expect(r.nested.note).toBe('a***@example.com [telefon]');
  });
});

describe('parola ve token', () => {
  it('argon2id ile hash’ler ve doğrular', async () => {
    const h = await hashPassword('Guclu-Parola-2026');
    expect(h.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPassword(h, 'Guclu-Parola-2026')).toBe(true);
    expect(await verifyPassword(h, 'yanlis')).toBe(false);
  });
  it('rastgele tokenlar benzersiz ve yeterince uzun', () => {
    expect(randomToken()).toHaveLength(43);
    expect(randomToken()).not.toBe(randomToken());
    expect(sha256Hex('a')).toHaveLength(64);
  });
});
