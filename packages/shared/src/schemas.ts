import { z } from 'zod';
import { normalizeTrMobile } from './phone';

/** Hata mesajları kullanıcıya gösterilir; anlaşılır Türkçe olmalıdır. */

export const emailSchema = z
  .string({ error: 'E-posta adresi gerekli.' })
  .trim()
  .toLowerCase()
  .max(254, 'E-posta adresi çok uzun.')
  .pipe(z.email({ error: 'Geçerli bir e-posta adresi girin.' }));

/**
 * Parola politikası: en az 10 karakter; harf ve rakam içermeli.
 * (NIST 800-63B yaklaşımı: uzunluk öncelikli, sık kullanılan parolalar reddedilir.)
 */
const COMMON_PASSWORDS = new Set([
  '1234567890', 'qwertyuiop', 'password123', 'parola1234', 'sifre12345', '123456789a', 'asdfghjkl1', 'abcdefgh12', 'qwerty1234', '1q2w3e4r5t',
]);

export const passwordSchema = z
  .string({ error: 'Parola gerekli.' })
  .min(10, 'Parola en az 10 karakter olmalı.')
  .max(128, 'Parola en fazla 128 karakter olabilir.')
  .refine((v) => /[A-Za-zÇĞİÖŞÜçğıöşü]/.test(v) && /\d/.test(v), 'Parola en az bir harf ve bir rakam içermeli.')
  .refine((v) => !COMMON_PASSWORDS.has(v.toLowerCase()), 'Bu parola çok yaygın; lütfen daha güçlü bir parola seçin.');

export const personNameSchema = z
  .string({ error: 'Bu alan gerekli.' })
  .trim()
  .min(2, 'En az 2 karakter girin.')
  .max(60, 'En fazla 60 karakter girebilirsiniz.')
  .regex(/^[\p{L}][\p{L}\s'.-]*$/u, 'Yalnızca harf, boşluk ve kesme işareti kullanabilirsiniz.');

export const trMobileSchema = z
  .string({ error: 'Telefon numarası gerekli.' })
  .transform((v, ctx) => {
    const n = normalizeTrMobile(v);
    if (!n) {
      ctx.addIssue({ code: 'custom', message: 'Geçerli bir cep telefonu girin (ör. 0532 123 45 67).' });
      return z.NEVER;
    }
    return n;
  });

export const registerSchema = z.object({
  role: z.enum(['parent', 'teacher'], { error: 'Hesap türünü seçin.' }),
  firstName: personNameSchema,
  lastName: personNameSchema,
  email: emailSchema,
  password: passwordSchema,
  phone: trMobileSchema.optional(),
  /** KVKK aydınlatma metninin okunduğu beyanı (açık rıza değildir; ayrı tutulur). */
  acceptTerms: z.literal(true, { error: 'Devam etmek için kullanım koşullarını ve aydınlatma metnini onaylayın.' }),
  marketingConsent: z.boolean().default(false),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  /** E-posta veya (veliye bağlı öğrenci hesabı için) kullanıcı adı. */
  identifier: z.string({ error: 'E-posta veya kullanıcı adı gerekli.' }).trim().min(3, 'E-posta veya kullanıcı adı gerekli.').max(254),
  password: z.string({ error: 'Parola gerekli.' }).min(1, 'Parola gerekli.').max(128),
  mfaCode: z.string().regex(/^\d{6}$/, '6 haneli doğrulama kodunu girin.').optional(),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({ email: emailSchema });
export const resetPasswordSchema = z.object({
  token: z.string().min(20).max(200),
  password: passwordSchema,
});
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Mevcut parolanızı girin.'),
  newPassword: passwordSchema,
});
export const verifyEmailSchema = z.object({ token: z.string().min(20).max(200) });

export const mfaCodeSchema = z.object({ code: z.string().regex(/^\d{6}$/, '6 haneli doğrulama kodunu girin.') });

export const usernameSchema = z
  .string({ error: 'Kullanıcı adı gerekli.' })
  .trim()
  .toLowerCase()
  .min(4, 'Kullanıcı adı en az 4 karakter olmalı.')
  .max(30, 'Kullanıcı adı en fazla 30 karakter olabilir.')
  .regex(/^[a-z0-9._]+$/, 'Yalnızca küçük harf (Türkçe karakter olmadan), rakam, nokta ve alt çizgi kullanın.');

export const GRADE_LEVEL_CODES = [
  'ilkokul_1', 'ilkokul_2', 'ilkokul_3', 'ilkokul_4',
  'ortaokul_5', 'ortaokul_6', 'ortaokul_7', 'ortaokul_8',
  'lise_9', 'lise_10', 'lise_11', 'lise_12', 'mezun', 'universite', 'yetiskin',
] as const;
export type GradeLevelCode = (typeof GRADE_LEVEL_CODES)[number];

export const GRADE_LEVEL_LABELS: Record<GradeLevelCode, string> = {
  ilkokul_1: '1. sınıf', ilkokul_2: '2. sınıf', ilkokul_3: '3. sınıf', ilkokul_4: '4. sınıf',
  ortaokul_5: '5. sınıf', ortaokul_6: '6. sınıf', ortaokul_7: '7. sınıf', ortaokul_8: '8. sınıf (LGS)',
  lise_9: '9. sınıf', lise_10: '10. sınıf', lise_11: '11. sınıf', lise_12: '12. sınıf (YKS)',
  mezun: 'Mezun (YKS)', universite: 'Üniversite', yetiskin: 'Yetişkin',
};

export const EXAM_GOALS = ['lgs', 'yks_tyt', 'yks_ayt', 'yks_ydt', 'okul_destek', 'yabanci_dil', 'diger'] as const;
export type ExamGoal = (typeof EXAM_GOALS)[number];
export const EXAM_GOAL_LABELS: Record<ExamGoal, string> = {
  lgs: 'LGS hazırlık', yks_tyt: 'YKS – TYT', yks_ayt: 'YKS – AYT', yks_ydt: 'YKS – YDT',
  okul_destek: 'Okul derslerine destek', yabanci_dil: 'Yabancı dil', diger: 'Diğer',
};

const isoDate = z
  .string({ error: 'Doğum tarihi gerekli.' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tarihi GG.AA.YYYY biçiminde seçin.')
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d < new Date() && d.getUTCFullYear() > 1950;
  }, 'Geçerli bir doğum tarihi girin.');

/** Veli tarafından oluşturulan öğrenci profili. Veri minimizasyonu: yalnızca gerekli alanlar. */
export const studentProfileSchema = z.object({
  firstName: personNameSchema,
  /** Soyadı isteğe bağlı; öğretmene yalnızca baş harfi gösterilir. */
  lastName: personNameSchema.optional(),
  birthDate: isoDate,
  gradeLevel: z.enum(GRADE_LEVEL_CODES, { error: 'Sınıf seviyesini seçin.' }),
  examGoal: z.enum(EXAM_GOALS, { error: 'Hedefi seçin.' }),
  schoolType: z.enum(['devlet', 'ozel', 'diger']).optional(),
  notes: z.string().trim().max(500, 'Not en fazla 500 karakter olabilir.').optional(),
});
export type StudentProfileInput = z.infer<typeof studentProfileSchema>;
export const studentProfileUpdateSchema = studentProfileSchema.partial();

export const studentLoginSetupSchema = z.object({
  username: usernameSchema,
  password: passwordSchema,
});

export const teacherBasicProfileSchema = z.object({
  headline: z.string().trim().min(10, 'Başlık en az 10 karakter olmalı.').max(120, 'Başlık en fazla 120 karakter olabilir.'),
  bio: z.string().trim().min(80, 'Kendinizi en az 80 karakterle tanıtın.').max(3000, 'Tanıtım yazısı en fazla 3000 karakter olabilir.'),
  experienceYears: z.coerce.number().int('Tam sayı girin.').min(0).max(60, 'Geçerli bir değer girin.'),
  teachingStyle: z.string().trim().max(1500).optional(),
  city: z.string().trim().max(60).optional(),
  district: z.string().trim().max(60).optional(),
  offersOnline: z.boolean(),
  offersInPerson: z.boolean(),
  hourlyRateKurus: z.coerce.number().int().min(10_000, 'Saatlik ücret en az 100 TL olmalı.').max(5_000_000, 'Saatlik ücret çok yüksek.'),
}).refine((v) => v.offersOnline || v.offersInPerson, { message: 'En az bir ders şekli (online veya yüz yüze) seçin.', path: ['offersOnline'] });
export type TeacherBasicProfileInput = z.infer<typeof teacherBasicProfileSchema>;

export const onboardingProgressSchema = z.object({
  tourKey: z.enum(['parent', 'teacher', 'student']),
  stepIndex: z.number().int().min(0).max(50),
  status: z.enum(['in_progress', 'completed', 'skipped']),
});
export type OnboardingProgressInput = z.infer<typeof onboardingProgressSchema>;

export const teacherSearchSchema = z.object({
  q: z.string().trim().max(80).optional(),
  subject: z.string().trim().max(60).optional(),
  grade: z.enum(GRADE_LEVEL_CODES).optional(),
  exam: z.enum(EXAM_GOALS).optional(),
  mode: z.enum(['online', 'yuz_yuze']).optional(),
  city: z.string().trim().max(60).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  minExperience: z.coerce.number().int().min(0).max(60).optional(),
  verifiedOnly: z.coerce.boolean().optional(),
  sort: z.enum(['onerilen', 'puan', 'fiyat_artan', 'fiyat_azalan', 'deneyim']).default('onerilen'),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(30).default(12),
});
export type TeacherSearchInput = z.infer<typeof teacherSearchSchema>;
