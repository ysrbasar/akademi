import { applyBps, assertKurus, type Kurus } from './money';

/**
 * Kademeli komisyon kuralı. `minLesson` dahil, `maxLesson` dahil (null = üst sınır yok).
 * Oranlar yönetim panelinden değiştirilebilir; her ödemede kullanılan oran işlem kaydına sabitlenir.
 */
export interface CommissionTier {
  minLesson: number;
  maxLesson: number | null;
  rateBps: number;
}

export const DEFAULT_COMMISSION_TIERS: readonly CommissionTier[] = [
  { minLesson: 1, maxLesson: 4, rateBps: 2_000 },
  { minLesson: 5, maxLesson: 12, rateBps: 1_500 },
  { minLesson: 13, maxLesson: 24, rateBps: 1_200 },
  { minLesson: 25, maxLesson: null, rateBps: 1_000 },
];

/** Öğretmenin kendi getirdiği öğrenciler için altyapı bedeli (varsayılan %4). */
export const DEFAULT_TEACHER_REFERRED_RATE_BPS = 400;

export function validateTiers(tiers: readonly CommissionTier[]): void {
  if (tiers.length === 0) throw new Error('En az bir komisyon kademesi gerekir.');
  const sorted = [...tiers].sort((a, b) => a.minLesson - b.minLesson);
  if (sorted[0]!.minLesson !== 1) throw new Error('İlk kademe 1. dersten başlamalıdır.');
  for (let i = 0; i < sorted.length; i++) {
    const t = sorted[i]!;
    if (t.rateBps < 0 || t.rateBps > 10_000) throw new Error('Komisyon oranı %0–%100 arasında olmalıdır.');
    if (t.maxLesson !== null && t.maxLesson < t.minLesson) throw new Error('Kademe aralığı geçersiz.');
    const next = sorted[i + 1];
    if (next) {
      if (t.maxLesson === null) throw new Error('Yalnızca son kademenin üst sınırı boş olabilir.');
      if (next.minLesson !== t.maxLesson + 1) throw new Error('Kademeler arasında boşluk veya çakışma var.');
    } else if (t.maxLesson !== null) {
      throw new Error('Son kademenin üst sınırı boş olmalıdır.');
    }
  }
}

export function rateForLessonNumber(lessonNumber: number, tiers: readonly CommissionTier[] = DEFAULT_COMMISSION_TIERS): number {
  if (!Number.isInteger(lessonNumber) || lessonNumber < 1) throw new Error('Ders sırası 1 veya daha büyük olmalıdır.');
  const tier = tiers.find((t) => lessonNumber >= t.minLesson && (t.maxLesson === null || lessonNumber <= t.maxLesson));
  if (!tier) throw new Error('Bu ders sırası için komisyon kademesi bulunamadı.');
  return tier.rateBps;
}

export interface CommissionInput {
  grossAmount: Kurus;
  /** Öğretmen–öğrenci ilişkisindeki kaçıncı ücretli ders (1'den başlar). */
  lessonNumber: number;
  teacherReferred: boolean;
  /** Ödeme kuruluşunun kestiği tutar (biliniyorsa); ayrı kalem olarak gösterilir. */
  providerFee?: Kurus;
  tiers?: readonly CommissionTier[];
  teacherReferredRateBps?: number;
}

export interface CommissionBreakdown {
  grossAmount: Kurus;
  rateBps: number;
  platformCommission: Kurus;
  providerFee: Kurus;
  teacherNet: Kurus;
  rule: 'tiered' | 'teacher_referred';
}

/** Saf fonksiyon: aynı girdi her zaman aynı kırılımı verir. Backend'de çalıştırılır. */
export function calculateCommission(input: CommissionInput): CommissionBreakdown {
  assertKurus(input.grossAmount);
  if (input.grossAmount < 0) throw new Error('Brüt tutar negatif olamaz.');
  const providerFee = input.providerFee ?? 0;
  assertKurus(providerFee);
  const tiers = input.tiers ?? DEFAULT_COMMISSION_TIERS;
  validateTiers(tiers);
  const rule = input.teacherReferred ? 'teacher_referred' : 'tiered';
  const rateBps = input.teacherReferred
    ? (input.teacherReferredRateBps ?? DEFAULT_TEACHER_REFERRED_RATE_BPS)
    : rateForLessonNumber(input.lessonNumber, tiers);
  const platformCommission = applyBps(input.grossAmount, rateBps);
  const teacherNet = input.grossAmount - platformCommission - providerFee;
  if (teacherNet < 0) throw new Error('Kesintiler brüt tutarı aşamaz.');
  return { grossAmount: input.grossAmount, rateBps, platformCommission, providerFee, teacherNet, rule };
}
