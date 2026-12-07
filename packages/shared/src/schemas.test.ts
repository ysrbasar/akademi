import { describe, expect, it } from 'vitest';
import { registerSchema, passwordSchema, studentProfileSchema, trMobileSchema, loginSchema } from './schemas';
import { normalizeTrMobile, maskPhone, maskEmail } from './phone';
import { ageOn, isMinor, homePathForRoles } from './index';

describe('kayıt şeması', () => {
  const base = { role: 'parent', firstName: 'Ayşe', lastName: 'Yılmaz', email: ' AYSE@Example.com ', password: 'guclu-Parola1', acceptTerms: true };
  it('geçerli veliyi kabul eder ve e-postayı normalize eder', () => {
    const r = registerSchema.parse(base);
    expect(r.email).toBe('ayse@example.com');
    expect(r.marketingConsent).toBe(false);
  });
  it('öğrenci rolüyle kendi kendine kayda izin vermez', () => {
    expect(registerSchema.safeParse({ ...base, role: 'student' }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, role: 'admin' }).success).toBe(false);
  });
  it('koşullar onaylanmadan kabul etmez', () => {
    const r = registerSchema.safeParse({ ...base, acceptTerms: false });
    expect(r.success).toBe(false);
  });
  it('Türkçe karakterli isimleri kabul eder, rakamlı isimleri reddeder', () => {
    expect(registerSchema.safeParse({ ...base, firstName: 'Çağrı Ömer' }).success).toBe(true);
    expect(registerSchema.safeParse({ ...base, firstName: 'Ali3' }).success).toBe(false);
  });
});

describe('parola politikası', () => {
  it.each(['kisa1', 'sadeceharfler', '12345678901', 'qwerty1234'])('"%s" reddedilir', (p) => {
    expect(passwordSchema.safeParse(p).success).toBe(false);
  });
  it('güçlü parolayı kabul eder', () => {
    expect(passwordSchema.safeParse('Matematik2026!').success).toBe(true);
  });
});

describe('telefon', () => {
  it.each(['0532 123 45 67', '+90 532 123 4567', '5321234567', '905321234567'])('%s normalize edilir', (v) => {
    expect(normalizeTrMobile(v)).toBe('+905321234567');
  });
  it('sabit hat ve hatalı numaraları reddeder', () => {
    expect(normalizeTrMobile('0212 123 45 67')).toBeNull();
    expect(trMobileSchema.safeParse('123').success).toBe(false);
  });
  it('maskeler', () => {
    expect(maskPhone('+905321234567')).toBe('+905** *** ** 67');
    expect(maskEmail('ayse@example.com')).toBe('a***@example.com');
  });
});

describe('öğrenci profili ve yaş', () => {
  it('gelecek tarihli doğum tarihini reddeder', () => {
    const r = studentProfileSchema.safeParse({ firstName: 'Ece', birthDate: '2099-01-01', gradeLevel: 'ortaokul_8', examGoal: 'lgs' });
    expect(r.success).toBe(false);
  });
  it('yaşı İstanbul takvimine göre hesaplar', () => {
    expect(ageOn(new Date('2010-06-15T00:00:00Z'), new Date('2026-06-14T12:00:00Z'))).toBe(15);
    expect(ageOn(new Date('2010-06-15T00:00:00Z'), new Date('2026-06-15T12:00:00Z'))).toBe(16);
    expect(isMinor(new Date('2008-12-07T00:00:00Z'), new Date('2026-12-06T12:00:00Z'))).toBe(true);
  });
});

describe('yardımcılar', () => {
  it('rol bazlı ana panel yönlendirmesi', () => {
    expect(homePathForRoles(['parent'])).toBe('/panel/veli');
    expect(homePathForRoles(['teacher', 'parent'])).toBe('/panel/ogretmen');
    expect(homePathForRoles(['admin'])).toBe('/yonetim');
  });
  it('giriş şeması MFA kodunu doğrular', () => {
    expect(loginSchema.safeParse({ identifier: 'a@b.co', password: 'x', mfaCode: '12ab56' }).success).toBe(false);
  });
});
