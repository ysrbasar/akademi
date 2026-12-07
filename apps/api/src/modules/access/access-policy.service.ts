import { Global, Injectable, Module } from '@nestjs/common';
import { isStaff } from '@odak/shared';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import type { AuthUser } from '../../common/request-context';
import { Errors } from '../../common/errors';

/**
 * Kaynak sahipliği kontrolleri (IDOR koruması). Rol tek başına yeterli değildir:
 * - Veli yalnızca kendi çocuklarını,
 * - Öğrenci yalnızca kendi kayıtlarını,
 * - Öğretmen yalnızca ilişkili olduğu öğrencileri görebilir.
 * Yetkisiz erişimde kaydın varlığını sızdırmamak için 404 döner.
 */
@Injectable()
export class AccessPolicy {
  constructor(private readonly prisma: PrismaService) {}

  async isGuardianOf(parentUserId: string, studentId: string): Promise<boolean> {
    const link = await this.prisma.studentGuardian.findUnique({
      where: { parentUserId_studentId: { parentUserId, studentId } },
      select: { student: { select: { deletedAt: true } } },
    });
    return !!link && link.student.deletedAt === null;
  }

  async assertGuardianOf(user: AuthUser, studentId: string): Promise<void> {
    if (!user.roles.includes('parent') || !(await this.isGuardianOf(user.id, studentId))) {
      throw Errors.notFound('Öğrenci bulunamadı.');
    }
  }

  /** Öğrenci profilini görüntüleme yetkisi: veli, öğrencinin kendisi, ilişkili öğretmen veya destek ekibi. */
  async canViewStudent(user: AuthUser, studentId: string): Promise<boolean> {
    if (isStaff(user.roles)) return true;
    if (user.roles.includes('parent') && (await this.isGuardianOf(user.id, studentId))) return true;
    if (user.roles.includes('student')) {
      const own = await this.prisma.studentProfile.findFirst({ where: { id: studentId, userId: user.id, deletedAt: null }, select: { id: true } });
      if (own) return true;
    }
    if (user.roles.includes('teacher')) {
      const rel = await this.prisma.teacherStudentRelation.findFirst({ where: { studentId, teacher: { userId: user.id } }, select: { id: true } });
      if (rel) return true;
    }
    return false;
  }

  async assertCanViewStudent(user: AuthUser, studentId: string): Promise<void> {
    if (!(await this.canViewStudent(user, studentId))) throw Errors.notFound('Öğrenci bulunamadı.');
  }
}

@Global()
@Module({ providers: [AccessPolicy], exports: [AccessPolicy] })
export class AccessModule {}
