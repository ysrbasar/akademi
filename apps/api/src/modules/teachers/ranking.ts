/**
 * Şeffaf öğretmen sıralama puanı (0–1000). Ücretle satın alınamaz; yalnızca ölçülebilir
 * kalite sinyallerine dayanır. Formül docs/ARCHITECTURE.md içinde yayınlanmıştır.
 */
export interface RankingInput {
  identityVerified: boolean;
  educationVerified: boolean;
  experienceReviewed: boolean;
  ratingAvgX100: number;
  ratingCount: number;
  completedLessonCount: number;
  experienceYears: number;
  completeness: number; // 0..1
}

const PRIOR_MEAN = 4.0;
const PRIOR_WEIGHT = 5;

export function bayesianRating(avgX100: number, count: number): number {
  const avg = avgX100 / 100;
  return (PRIOR_MEAN * PRIOR_WEIGHT + avg * count) / (PRIOR_WEIGHT + count);
}

export function rankingScore(i: RankingInput): number {
  const verification = (i.identityVerified ? 150 : 0) + (i.educationVerified ? 150 : 0) + (i.experienceReviewed ? 50 : 0);
  const rating = i.ratingCount > 0 ? (bayesianRating(i.ratingAvgX100, i.ratingCount) / 5) * 300 : (PRIOR_MEAN / 5) * 300 * 0.5;
  const lessons = (Math.min(i.completedLessonCount, 100) / 100) * 150;
  const experience = (Math.min(i.experienceYears, 10) / 10) * 50;
  const completeness = Math.max(0, Math.min(1, i.completeness)) * 150;
  return Math.round(verification + rating + lessons + experience + completeness);
}

export interface CompletenessInput {
  headline: string | null;
  bio: string | null;
  photoKey: string | null;
  introVideoUrl: string | null;
  hourlyRateKurus: number | null;
  subjectCount: number;
  gradeCount: number;
  teachingStyle: string | null;
}

export function profileCompleteness(p: CompletenessInput): { ratio: number; missing: string[] } {
  const checks: [boolean, string][] = [
    [!!p.headline, 'Profil başlığı'],
    [!!p.bio && p.bio.length >= 80, 'Tanıtım yazısı'],
    [!!p.photoKey, 'Profil fotoğrafı'],
    [!!p.introVideoUrl, 'Tanıtım videosu'],
    [p.hourlyRateKurus !== null, 'Ders ücreti'],
    [p.subjectCount > 0, 'Verdiğiniz dersler'],
    [p.gradeCount > 0, 'Sınıf seviyeleri'],
    [!!p.teachingStyle, 'Ders anlatım yönteminiz'],
  ];
  const done = checks.filter(([ok]) => ok).length;
  return { ratio: done / checks.length, missing: checks.filter(([ok]) => !ok).map(([, label]) => label) };
}

/** Türkçe karakterleri dönüştürerek URL uyumlu kısa ad üretir. */
export function slugify(text: string): string {
  const map: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', i: 'i', ö: 'o', ş: 's', ü: 'u', Ç: 'c', Ğ: 'g', İ: 'i', I: 'i', Ö: 'o', Ş: 's', Ü: 'u' };
  return text
    .split('')
    .map((ch) => map[ch] ?? ch)
    .join('')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function publicDisplayName(firstName: string, lastName: string): string {
  const initial = lastName.trim().charAt(0).toLocaleUpperCase('tr-TR');
  return initial ? `${firstName} ${initial}.` : firstName;
}
