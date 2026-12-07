import { describe, expect, it } from 'vitest';
import { calculateCommission, rateForLessonNumber, validateTiers, DEFAULT_COMMISSION_TIERS } from './commission';
import { applyBps, tlToKurus, formatKurus } from './money';

describe('kademeli komisyon', () => {
  it.each([
    [1, 2000], [4, 2000], [5, 1500], [12, 1500], [13, 1200], [24, 1200], [25, 1000], [400, 1000],
  ])('%i. ders için oran %i bp', (lesson, bps) => {
    expect(rateForLessonNumber(lesson)).toBe(bps);
  });

  it('brüt, komisyon, kesinti ve net tutarı kuruş hassasiyetinde hesaplar', () => {
    const r = calculateCommission({ grossAmount: 75_000, lessonNumber: 3, teacherReferred: false, providerFee: 1_875 });
    expect(r).toEqual({ grossAmount: 75_000, rateBps: 2_000, platformCommission: 15_000, providerFee: 1_875, teacherNet: 58_125, rule: 'tiered' });
  });

  it('öğretmenin getirdiği öğrenci için altyapı bedeli uygular', () => {
    const r = calculateCommission({ grossAmount: 100_000, lessonNumber: 1, teacherReferred: true });
    expect(r.rateBps).toBe(400);
    expect(r.platformCommission).toBe(4_000);
    expect(r.teacherNet).toBe(96_000);
  });

  it('yarım kuruşu yukarı yuvarlar ve float kullanmaz', () => {
    expect(applyBps(12_345, 1_500)).toBe(1_852); // 1851.75 -> 1852
    expect(applyBps(1, 5_000)).toBe(1); // 0.5 -> 1
  });

  it('geçersiz kademeleri reddeder', () => {
    expect(() => validateTiers([{ minLesson: 1, maxLesson: 4, rateBps: 2000 }, { minLesson: 6, maxLesson: null, rateBps: 1000 }])).toThrow();
    expect(() => validateTiers([{ minLesson: 1, maxLesson: 4, rateBps: 2000 }])).toThrow();
    expect(() => validateTiers(DEFAULT_COMMISSION_TIERS)).not.toThrow();
  });

  it('kesintiler brütü aşarsa hata verir', () => {
    expect(() => calculateCommission({ grossAmount: 1000, lessonNumber: 1, teacherReferred: false, providerFee: 900 })).toThrow();
  });

  it('kuruş dışı tutarları reddeder', () => {
    expect(() => calculateCommission({ grossAmount: 10.5, lessonNumber: 1, teacherReferred: false })).toThrow();
  });
});

describe('para yardımcıları', () => {
  it('TL metnini kuruşa çevirir', () => {
    expect(tlToKurus('750')).toBe(75_000);
    expect(tlToKurus('1.250,50')).toBe(125_050);
    expect(tlToKurus(99.9)).toBe(9_990);
    expect(() => tlToKurus('abc')).toThrow();
  });
  it('Türk lirası biçiminde gösterir', () => {
    expect(formatKurus(125_050).replace(/\s/g, ' ')).toContain('1.250,5');
  });
});
