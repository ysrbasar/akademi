import { Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { TeacherBasicProfileInput, TeacherSearchInput } from '@odak/shared';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { Errors } from '../../common/errors';
import type { AppRequest } from '../../common/request-context';
import type { Prisma } from '../../generated/prisma/client';
import { profileCompleteness, publicDisplayName, rankingScore, slugify } from './ranking';

type Tx = Prisma.TransactionClient;
type RequestMeta = Pick<AppRequest, 'ip' | 'requestId' | 'header'>;

const VERIFICATION_STEPS = ['email', 'phone', 'identity', 'education', 'additional', 'admin_approval'] as const;

const publicSelect = {
  id: true,
  slug: true,
  headline: true,
  experienceYears: true,
  educationSummary: true,
  city: true,
  district: true,
  offersOnline: true,
  offersInPerson: true,
  hourlyRateKurus: true,
  trialPricePolicy: true,
  photoKey: true,
  identityVerified: true,
  educationVerified: true,
  experienceReviewed: true,
  ratingAvgX100: true,
  ratingCount: true,
  completedLessonCount: true,
  rankingScore: true,
  user: { select: { firstName: true, lastName: true } },
  subjects: { select: { subject: { select: { slug: true, name: true } } } },
  examGoals: { select: { examGoal: true } },
} satisfies Prisma.TeacherProfileSelect;

type PublicRow = Prisma.TeacherProfileGetPayload<{ select: typeof publicSelect }>;

export function toPublicCard(t: PublicRow) {
  return {
    id: t.id,
    slug: t.slug,
    displayName: publicDisplayName(t.user.firstName, t.user.lastName),
    initials: `${t.user.firstName.charAt(0)}${t.user.lastName.charAt(0)}`.toLocaleUpperCase('tr-TR'),
    headline: t.headline,
    experienceYears: t.experienceYears,
    educationSummary: t.educationSummary,
    city: t.city,
    district: t.district,
    offersOnline: t.offersOnline,
    offersInPerson: t.offersInPerson,
    hourlyRateKurus: t.hourlyRateKurus,
    freeTrial: t.trialPricePolicy === 'free',
    photoUrl: null as string | null, // Faz 2: imzalı/CDN URL
    badges: {
      identityVerified: t.identityVerified,
      educationVerified: t.educationVerified,
      experienceReviewed: t.experienceReviewed,
      platformTeacher: t.identityVerified && t.educationVerified,
    },
    rating: t.ratingCount > 0 ? t.ratingAvgX100 / 100 : null,
    ratingCount: t.ratingCount,
    completedLessonCount: t.completedLessonCount,
    subjects: t.subjects.map((s) => s.subject),
    examGoals: t.examGoals.map((e) => e.examGoal),
    /** Faz 4'te takvimden hesaplanacak. */
    nextAvailableAt: null as string | null,
  };
}

const SORTS = {
  onerilen: { field: 'rankingScore', dir: 'desc' },
  puan: { field: 'ratingAvgX100', dir: 'desc' },
  fiyat_artan: { field: 'hourlyRateKurus', dir: 'asc' },
  fiyat_azalan: { field: 'hourlyRateKurus', dir: 'desc' },
  deneyim: { field: 'experienceYears', dir: 'desc' },
} as const;

function encodeCursor(v: number | null, id: string): string {
  return Buffer.from(JSON.stringify([v, id])).toString('base64url');
}
function decodeCursor(c: string): [number, string] | null {
  try {
    const parsed = JSON.parse(Buffer.from(c, 'base64url').toString('utf8')) as unknown;
    if (Array.isArray(parsed) && typeof parsed[0] === 'number' && typeof parsed[1] === 'string' && /^[0-9a-f-]{36}$/.test(parsed[1])) {
      return [parsed[0], parsed[1]];
    }
  } catch {
    /* geçersiz cursor */
  }
  return null;
}

@Injectable()
export class TeachersService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  /** Kayıt sırasında (aynı transaction içinde) boş öğretmen profili ve doğrulama adımları oluşturur. */
  async createInitialProfile(tx: Tx, userId: string, fullName: string): Promise<void> {
    const base = slugify(fullName) || 'ogretmen';
    const slug = `${base}-${randomBytes(3).toString('hex')}`;
    await tx.teacherProfile.create({
      data: {
        userId,
        slug,
        verifications: {
          create: VERIFICATION_STEPS.map((step) => ({ step, status: step === 'email' ? 'pending' : 'not_started' })),
        },
      },
    });
  }

  private async requireOwnProfile(userId: string) {
    const profile = await this.prisma.teacherProfile.findUnique({
      where: { userId },
      include: {
        subjects: { include: { subject: true } },
        gradeLevels: true,
        examGoals: true,
        verifications: { orderBy: { createdAt: 'asc' } },
        user: { select: { firstName: true, lastName: true, emailVerifiedAt: true, phoneVerifiedAt: true } },
      },
    });
    if (!profile) throw Errors.notFound('Öğretmen profili bulunamadı.');
    return profile;
  }

  async getOwnProfile(userId: string) {
    const p = await this.requireOwnProfile(userId);
    const completeness = profileCompleteness({ ...p, subjectCount: p.subjects.length, gradeCount: p.gradeLevels.length });
    const stepOrder = new Map(VERIFICATION_STEPS.map((s, i) => [s, i]));
    return {
      id: p.id,
      slug: p.slug,
      displayName: publicDisplayName(p.user.firstName, p.user.lastName),
      headline: p.headline,
      bio: p.bio,
      teachingStyle: p.teachingStyle,
      experienceYears: p.experienceYears,
      city: p.city,
      district: p.district,
      offersOnline: p.offersOnline,
      offersInPerson: p.offersInPerson,
      hourlyRateKurus: p.hourlyRateKurus,
      isPublished: p.isPublished,
      subjects: p.subjects.map((s) => ({ id: s.subject.id, slug: s.subject.slug, name: s.subject.name })),
      gradeLevels: p.gradeLevels.map((g) => g.gradeLevelCode),
      examGoals: p.examGoals.map((e) => e.examGoal),
      completeness: { percent: Math.round(completeness.ratio * 100), missing: completeness.missing },
      verification: p.verifications
        .map((v) => {
          // E-posta/telefon adımları kullanıcı kaydından türetilir.
          const derived = v.step === 'email' ? (p.user.emailVerifiedAt ? 'approved' : 'pending') : v.step === 'phone' ? (p.user.phoneVerifiedAt ? 'approved' : v.status) : v.status;
          return { step: v.step, status: derived, note: v.publicNote };
        })
        .sort((a, b) => stepOrder.get(a.step)! - stepOrder.get(b.step)!),
      badges: { identityVerified: p.identityVerified, educationVerified: p.educationVerified, experienceReviewed: p.experienceReviewed },
      stats: { ratingAvg: p.ratingCount ? p.ratingAvgX100 / 100 : null, ratingCount: p.ratingCount, completedLessons: p.completedLessonCount, profileViews: p.profileViewCount },
    };
  }

  async updateOwnProfile(userId: string, input: TeacherBasicProfileInput, req: RequestMeta) {
    const profile = await this.requireOwnProfile(userId);
    await this.prisma.teacherProfile.update({
      where: { id: profile.id },
      data: {
        headline: input.headline,
        bio: input.bio,
        teachingStyle: input.teachingStyle ?? null,
        experienceYears: input.experienceYears,
        city: input.city ?? null,
        district: input.district ?? null,
        offersOnline: input.offersOnline,
        offersInPerson: input.offersInPerson,
        hourlyRateKurus: input.hourlyRateKurus,
      },
    });
    await this.recomputeRanking(profile.id);
    await this.audit.record({ action: 'teacher.profile_updated', actorUserId: userId, actorRoles: ['teacher'], entityType: 'teacher_profile', entityId: profile.id, metadata: { fields: Object.keys(input) }, req });
    return this.getOwnProfile(userId);
  }

  async setOwnTeaching(userId: string, input: { subjectIds: string[]; gradeLevels: string[]; examGoals: string[] }, req: RequestMeta) {
    const profile = await this.requireOwnProfile(userId);
    const subjects = await this.prisma.subject.findMany({ where: { id: { in: input.subjectIds }, isActive: true }, select: { id: true } });
    if (subjects.length !== new Set(input.subjectIds).size) throw Errors.validation('Seçilen derslerden bazıları bulunamadı.', { subjectIds: ['Geçersiz ders seçimi.'] });
    const grades = await this.prisma.gradeLevel.findMany({ where: { code: { in: input.gradeLevels } }, select: { code: true } });
    if (grades.length !== new Set(input.gradeLevels).size) throw Errors.validation('Geçersiz sınıf seviyesi.', { gradeLevels: ['Geçersiz sınıf seviyesi.'] });
    await this.prisma.$transaction([
      this.prisma.teacherSubject.deleteMany({ where: { teacherId: profile.id } }),
      this.prisma.teacherGradeLevel.deleteMany({ where: { teacherId: profile.id } }),
      this.prisma.teacherExamGoal.deleteMany({ where: { teacherId: profile.id } }),
      this.prisma.teacherSubject.createMany({ data: subjects.map((s) => ({ teacherId: profile.id, subjectId: s.id })) }),
      this.prisma.teacherGradeLevel.createMany({ data: grades.map((g) => ({ teacherId: profile.id, gradeLevelCode: g.code })) }),
      this.prisma.teacherExamGoal.createMany({ data: [...new Set(input.examGoals)].map((e) => ({ teacherId: profile.id, examGoal: e as never })) }),
    ]);
    await this.recomputeRanking(profile.id);
    await this.audit.record({ action: 'teacher.profile_updated', actorUserId: userId, actorRoles: ['teacher'], entityType: 'teacher_profile', entityId: profile.id, metadata: { fields: ['subjects', 'gradeLevels', 'examGoals'] }, req });
    return this.getOwnProfile(userId);
  }

  async recomputeRanking(teacherId: string): Promise<void> {
    const p = await this.prisma.teacherProfile.findUniqueOrThrow({
      where: { id: teacherId },
      include: { _count: { select: { subjects: true, gradeLevels: true } } },
    });
    const completeness = profileCompleteness({ ...p, subjectCount: p._count.subjects, gradeCount: p._count.gradeLevels });
    const score = rankingScore({ ...p, completeness: completeness.ratio });
    await this.prisma.teacherProfile.update({ where: { id: teacherId }, data: { rankingScore: score } });
  }

  // ───────────────────────── Herkese açık arama ─────────────────────────

  async search(input: TeacherSearchInput) {
    const where: Prisma.TeacherProfileWhereInput = { isPublished: true, user: { status: 'active' } };
    const and: Prisma.TeacherProfileWhereInput[] = [];
    if (input.subject) and.push({ subjects: { some: { subject: { slug: input.subject } } } });
    if (input.grade) and.push({ gradeLevels: { some: { gradeLevelCode: input.grade } } });
    if (input.exam) and.push({ examGoals: { some: { examGoal: input.exam } } });
    if (input.mode === 'online') and.push({ offersOnline: true });
    if (input.mode === 'yuz_yuze') and.push({ offersInPerson: true });
    if (input.city) and.push({ city: { equals: input.city, mode: 'insensitive' } });
    if (input.minPrice !== undefined) and.push({ hourlyRateKurus: { gte: input.minPrice } });
    if (input.maxPrice !== undefined) and.push({ hourlyRateKurus: { lte: input.maxPrice } });
    if (input.minExperience !== undefined) and.push({ experienceYears: { gte: input.minExperience } });
    if (input.verifiedOnly) and.push({ identityVerified: true, educationVerified: true });
    if (input.q) {
      const q = input.q;
      and.push({
        OR: [
          { headline: { contains: q, mode: 'insensitive' } },
          { subjects: { some: { subject: { name: { contains: q, mode: 'insensitive' } } } } },
          { user: { firstName: { contains: q, mode: 'insensitive' } } },
        ],
      });
    }

    const sort = SORTS[input.sort];
    const field = sort.field;
    const cmp = sort.dir === 'desc' ? 'lt' : 'gt';
    if (input.cursor) {
      const cur = decodeCursor(input.cursor);
      if (!cur) throw Errors.validation('Geçersiz sayfa bağlantısı.');
      const [v, id] = cur;
      and.push({ OR: [{ [field]: { [cmp]: v } }, { [field]: v, id: { [cmp]: id } }] });
    }
    if (and.length) where.AND = and;

    const rows = await this.prisma.teacherProfile.findMany({
      where,
      select: publicSelect,
      orderBy: [{ [field]: sort.dir }, { id: sort.dir }],
      take: input.limit + 1,
    });
    const hasMore = rows.length > input.limit;
    const page = rows.slice(0, input.limit);
    const last = page[page.length - 1];
    const lastValue = last ? ((last as unknown as Record<string, number | null>)[field] ?? 0) : 0;
    return {
      items: page.map(toPublicCard),
      nextCursor: hasMore && last ? encodeCursor(lastValue, last.id) : null,
    };
  }

  async publicProfile(slug: string) {
    const t = await this.prisma.teacherProfile.findFirst({
      where: { slug, isPublished: true, user: { status: 'active' } },
      select: {
        ...publicSelect,
        bio: true,
        teachingStyle: true,
        introVideoUrl: true,
        lessonDurations: true,
        trialPriceKurus: true,
        gradeLevels: { select: { gradeLevel: { select: { code: true, name: true } } } },
        educations: { select: { institution: true, department: true, degree: true, endYear: true, isVerified: true }, orderBy: { endYear: 'desc' } },
        reviews: {
          where: { status: 'published' },
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: { id: true, rating: true, comment: true, createdAt: true, student: { select: { gradeLevel: { select: { name: true } } } } },
        },
      },
    });
    if (!t) throw Errors.notFound('Öğretmen bulunamadı.');
    // Görüntülenme sayacı: istek başına artırılır (bot filtrelemesi Faz 8).
    await this.prisma.teacherProfile.update({ where: { id: t.id }, data: { profileViewCount: { increment: 1 } } });
    return {
      ...toPublicCard(t),
      bio: t.bio,
      teachingStyle: t.teachingStyle,
      introVideoUrl: t.introVideoUrl,
      lessonDurations: t.lessonDurations,
      trialPriceKurus: t.trialPriceKurus,
      gradeLevels: t.gradeLevels.map((g) => g.gradeLevel),
      educations: t.educations,
      reviews: t.reviews.map((r) => ({ id: r.id, rating: r.rating, comment: r.comment, createdAt: r.createdAt, studentGrade: r.student.gradeLevel.name })),
    };
  }

  async featured(limit = 6) {
    const rows = await this.prisma.teacherProfile.findMany({
      where: { isPublished: true, user: { status: 'active' } },
      orderBy: [{ rankingScore: 'desc' }, { id: 'desc' }],
      take: limit,
      select: publicSelect,
    });
    return rows.map(toPublicCard);
  }
}
