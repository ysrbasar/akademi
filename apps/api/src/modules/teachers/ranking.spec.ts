import { bayesianRating, profileCompleteness, publicDisplayName, rankingScore, slugify } from './ranking';

const base = { identityVerified: false, educationVerified: false, experienceReviewed: false, ratingAvgX100: 0, ratingCount: 0, completedLessonCount: 0, experienceYears: 0, completeness: 0 };

describe('şeffaf sıralama', () => {
  it('az sayıda 5 yıldız, çok sayıda yüksek puanı geçemez (Bayes ortalaması)', () => {
    expect(bayesianRating(500, 1)).toBeLessThan(bayesianRating(480, 50));
  });
  it('doğrulama rozetleri puanı artırır', () => {
    expect(rankingScore({ ...base, identityVerified: true, educationVerified: true })).toBeGreaterThan(rankingScore(base));
  });
  it('0–1000 aralığında kalır', () => {
    const max = rankingScore({ identityVerified: true, educationVerified: true, experienceReviewed: true, ratingAvgX100: 500, ratingCount: 10_000, completedLessonCount: 10_000, experienceYears: 50, completeness: 1 });
    expect(max).toBeLessThanOrEqual(1000);
    expect(rankingScore(base)).toBeGreaterThanOrEqual(0);
  });
  it('eksik profil alanlarını listeler', () => {
    const r = profileCompleteness({ headline: 'x', bio: null, photoKey: null, introVideoUrl: null, hourlyRateKurus: 1000, subjectCount: 1, gradeCount: 0, teachingStyle: null });
    expect(r.missing).toContain('Tanıtım yazısı');
    expect(r.ratio).toBeCloseTo(3 / 8);
  });
});

describe('metin yardımcıları', () => {
  it('Türkçe karakterleri slug’a çevirir', () => {
    expect(slugify('Çağrı Şükrü Öğüt İnce')).toBe('cagri-sukru-ogut-ince');
  });
  it('soyadının yalnızca baş harfini gösterir', () => {
    expect(publicDisplayName('Ayşe', 'ılgaz')).toBe('Ayşe I.');
    expect(publicDisplayName('Ayşe', 'işler')).toBe('Ayşe İ.');
  });
});
