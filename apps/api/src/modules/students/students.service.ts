import { Injectable } from '@nestjs/common';
import { ageOn, type StudentProfileInput } from '@odak/shared';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { isUniqueViolation } from '../../infrastructure/database/prisma-errors';
import { hashPassword } from '../../infrastructure/security/password';
import { maskIp } from '../../infrastructure/security/privacy';
import { AuditService } from '../audit/audit.service';
import { AccessPolicy } from '../access/access-policy.service';
import { AuthService } from '../auth/auth.service';
import { Errors } from '../../common/errors';
import type { AppRequest, AuthUser } from '../../common/request-context';
import { CONSENT_VERSION } from '../users/consent.constants';
import type { StudentProfile } from '../../generated/prisma/client';

type RequestMeta = Pick<AppRequest, 'ip' | 'requestId' | 'header'>;
const MAX_STUDENTS_PER_PARENT = 10;
const AVATAR_COLORS = ['indigo', 'teal', 'amber', 'rose', 'violet', 'sky'];

@Injectable()
export class StudentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly access: AccessPolicy,
    private readonly auth: AuthService,
  ) {}

  private toDto(s: StudentProfile & { account?: { username: string | null; status: string } | null }) {
    return {
      id: s.id,
      firstName: s.firstName,
      lastName: s.lastName,
      birthDate: s.birthDate.toISOString().slice(0, 10),
      age: ageOn(s.birthDate),
      gradeLevel: s.gradeLevelCode,
      examGoal: s.examGoal,
      schoolType: s.schoolType,
      notes: s.notes,
      avatarColor: s.avatarColor,
      login: s.account ? { username: s.account.username, active: s.account.status === 'active' } : null,
      createdAt: s.createdAt,
    };
  }

  async listForParent(parentUserId: string) {
    const rows = await this.prisma.studentProfile.findMany({
      where: { deletedAt: null, guardians: { some: { parentUserId } } },
      include: { account: { select: { username: true, status: true } } },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((s) => this.toDto(s));
  }

  async create(user: AuthUser, input: StudentProfileInput, req: RequestMeta) {
    const count = await this.prisma.studentGuardian.count({ where: { parentUserId: user.id, student: { deletedAt: null } } });
    if (count >= MAX_STUDENTS_PER_PARENT) throw Errors.validation(`En fazla ${MAX_STUDENTS_PER_PARENT} öğrenci profili oluşturabilirsiniz.`);
    const student = await this.prisma.$transaction(async (tx) => {
      const s = await tx.studentProfile.create({
        data: {
          firstName: input.firstName,
          lastName: input.lastName ?? null,
          birthDate: new Date(`${input.birthDate}T00:00:00Z`),
          gradeLevelCode: input.gradeLevel,
          examGoal: input.examGoal,
          schoolType: input.schoolType ?? null,
          notes: input.notes ?? null,
          avatarColor: AVATAR_COLORS[count % AVATAR_COLORS.length]!,
          createdByUserId: user.id,
          guardians: { create: { parentUserId: user.id, isPrimary: true } },
        },
      });
      // Veli, çocuğunun verilerinin işlenmesine ilişkin aydınlatma metnini onayladığını beyan eder.
      await tx.userConsent.create({
        data: { userId: user.id, studentId: s.id, type: 'kvkk_notice_ack', granted: true, version: CONSENT_VERSION, source: 'student_create', ipMasked: maskIp(req.ip) },
      });
      await this.audit.record({ action: 'student.created', actorUserId: user.id, actorRoles: user.roles, entityType: 'student', entityId: s.id, req }, tx);
      return s;
    });
    return this.toDto({ ...student, account: null });
  }

  async get(user: AuthUser, studentId: string) {
    await this.access.assertGuardianOf(user, studentId);
    const s = await this.prisma.studentProfile.findUniqueOrThrow({ where: { id: studentId }, include: { account: { select: { username: true, status: true } } } });
    return this.toDto(s);
  }

  async update(user: AuthUser, studentId: string, input: Partial<StudentProfileInput>, req: RequestMeta) {
    await this.access.assertGuardianOf(user, studentId);
    const s = await this.prisma.studentProfile.update({
      where: { id: studentId },
      data: {
        ...(input.firstName !== undefined ? { firstName: input.firstName } : {}),
        ...(input.lastName !== undefined ? { lastName: input.lastName } : {}),
        ...(input.birthDate !== undefined ? { birthDate: new Date(`${input.birthDate}T00:00:00Z`) } : {}),
        ...(input.gradeLevel !== undefined ? { gradeLevelCode: input.gradeLevel } : {}),
        ...(input.examGoal !== undefined ? { examGoal: input.examGoal } : {}),
        ...(input.schoolType !== undefined ? { schoolType: input.schoolType } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
      },
      include: { account: { select: { username: true, status: true } } },
    });
    await this.audit.record({ action: 'student.updated', actorUserId: user.id, actorRoles: user.roles, entityType: 'student', entityId: studentId, metadata: { fields: Object.keys(input) }, req });
    return this.toDto(s);
  }

  /** Yumuşak silme: geçmiş ders/ödeme kayıtları korunur, öğrenci girişi kapatılır. */
  async remove(user: AuthUser, studentId: string, req: RequestMeta) {
    await this.access.assertGuardianOf(user, studentId);
    const active = await this.prisma.booking.count({ where: { studentId, status: { in: ['pending_payment', 'confirmed', 'rescheduled'] } } });
    if (active > 0) throw Errors.conflict('Bu öğrencinin yaklaşan dersleri var. Önce dersleri iptal edin veya tamamlanmasını bekleyin.');
    const s = await this.prisma.studentProfile.update({ where: { id: studentId }, data: { deletedAt: new Date() } });
    if (s.userId) {
      await this.prisma.user.update({ where: { id: s.userId }, data: { status: 'suspended' } });
      await this.auth.revokeAllSessions(s.userId, 'student_deleted');
    }
    await this.audit.record({ action: 'student.deleted', actorUserId: user.id, actorRoles: user.roles, entityType: 'student', entityId: studentId, req });
  }

  /** Veli, öğrencisi için kullanıcı adı + parola ile giriş hesabı oluşturur (e-posta gerekmez). */
  async createLogin(user: AuthUser, studentId: string, input: { username: string; password: string }, req: RequestMeta) {
    await this.access.assertGuardianOf(user, studentId);
    const student = await this.prisma.studentProfile.findUniqueOrThrow({ where: { id: studentId } });
    if (student.userId) throw Errors.conflict('Bu öğrencinin zaten bir giriş hesabı var.');
    const parent = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { lastName: true } });
    const passwordHash = await hashPassword(input.password);
    try {
      await this.prisma.$transaction(async (tx) => {
        const account = await tx.user.create({
          data: {
            username: input.username,
            passwordHash,
            passwordChangedAt: new Date(),
            firstName: student.firstName,
            lastName: student.lastName ?? parent.lastName,
            roles: { create: [{ role: 'student', grantedById: user.id }] },
            preferences: { create: { notifyEmail: false, notifyWhatsapp: false } },
          },
        });
        await tx.studentProfile.update({ where: { id: studentId }, data: { userId: account.id } });
        await this.audit.record({ action: 'student.login_created', actorUserId: user.id, actorRoles: user.roles, entityType: 'student', entityId: studentId, req }, tx);
      });
    } catch (err) {
      if (isUniqueViolation(err, 'username')) throw Errors.conflict('Bu kullanıcı adı alınmış. Lütfen başka bir kullanıcı adı deneyin.');
      throw err;
    }
    return this.get(user, studentId);
  }

  async resetLoginPassword(user: AuthUser, studentId: string, password: string, req: RequestMeta) {
    await this.access.assertGuardianOf(user, studentId);
    const student = await this.prisma.studentProfile.findUniqueOrThrow({ where: { id: studentId } });
    if (!student.userId) throw Errors.validation('Bu öğrencinin giriş hesabı yok.');
    await this.prisma.user.update({ where: { id: student.userId }, data: { passwordHash: await hashPassword(password), passwordChangedAt: new Date(), status: 'active', failedLoginCount: 0, lockedUntil: null } });
    await this.auth.revokeAllSessions(student.userId, 'parent_reset_password');
    await this.audit.record({ action: 'student.login_created', actorUserId: user.id, actorRoles: user.roles, entityType: 'student', entityId: studentId, metadata: { passwordReset: true }, req });
  }

  async disableLogin(user: AuthUser, studentId: string, req: RequestMeta) {
    await this.access.assertGuardianOf(user, studentId);
    const student = await this.prisma.studentProfile.findUniqueOrThrow({ where: { id: studentId } });
    if (!student.userId) throw Errors.validation('Bu öğrencinin giriş hesabı yok.');
    await this.prisma.user.update({ where: { id: student.userId }, data: { status: 'suspended' } });
    await this.auth.revokeAllSessions(student.userId, 'parent_disabled');
    await this.audit.record({ action: 'student.login_disabled', actorUserId: user.id, actorRoles: user.roles, entityType: 'student', entityId: studentId, req });
  }

  /** Öğrencinin kendi görünümü: veliye ait notlar ve finansal veriler dahil edilmez. */
  async me(userId: string) {
    const s = await this.prisma.studentProfile.findFirst({ where: { userId, deletedAt: null }, include: { gradeLevel: true } });
    if (!s) throw Errors.notFound('Öğrenci profili bulunamadı.');
    return { id: s.id, firstName: s.firstName, gradeLevel: s.gradeLevelCode, gradeLevelName: s.gradeLevel.name, examGoal: s.examGoal, avatarColor: s.avatarColor };
  }
}
