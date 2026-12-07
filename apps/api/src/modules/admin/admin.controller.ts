import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { maskEmail, maskPhone, ROLES, type Role } from '@odak/shared';
import { CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { ZodPipe } from '../../common/pipes/zod.pipe';
import type { AppRequest, AuthUser } from '../../common/request-context';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { Errors } from '../../common/errors';
import type { Prisma } from '../../generated/prisma/client';

const usersQuery = z.object({
  q: z.string().trim().max(80).optional(),
  role: z.enum(ROLES).optional(),
  status: z.enum(['active', 'suspended', 'deleted']).optional(),
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
const statusBody = z.object({ status: z.enum(['active', 'suspended']), reason: z.string().trim().min(5, 'Gerekçe en az 5 karakter olmalı.').max(500) });
const roleBody = z.object({ role: z.enum(ROLES), action: z.enum(['grant', 'revoke']), reason: z.string().trim().min(5).max(500) });
const auditQuery = z.object({
  action: z.string().max(80).optional(),
  actorUserId: z.uuid().optional(),
  entityId: z.string().max(80).optional(),
  cursor: z.coerce.bigint().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

/**
 * Yönetim paneli API'si. Ayrı yetkilendirme katmanı: yalnızca personel rolleri, MFA zorunlu
 * (AuthGuard), görev bazlı kısıtlar (ör. rol değişikliği yalnızca super_admin).
 */
@ApiTags('admin')
@Roles('super_admin', 'admin', 'support')
@Controller('admin')
export class AdminController {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly auth: AuthService) {}

  @Get('stats')
  async stats() {
    const now = new Date();
    const dayAgo = new Date(now.getTime() - 86_400_000);
    const weekAgo = new Date(now.getTime() - 7 * 86_400_000);
    const monthAgo = new Date(now.getTime() - 30 * 86_400_000);
    const roleCount = (role: Role) => this.prisma.userRole.count({ where: { role, user: { status: 'active' } } });
    const [users, teachers, parents, students, publishedTeachers, pendingVerifications, bookingsDay, bookingsWeek, bookingsMonth, completed, cancelled] = await Promise.all([
      this.prisma.user.count({ where: { status: 'active' } }),
      roleCount('teacher'),
      roleCount('parent'),
      this.prisma.studentProfile.count({ where: { deletedAt: null } }),
      this.prisma.teacherProfile.count({ where: { isPublished: true } }),
      this.prisma.teacherVerification.count({ where: { status: 'in_review' } }),
      this.prisma.booking.count({ where: { createdAt: { gte: dayAgo } } }),
      this.prisma.booking.count({ where: { createdAt: { gte: weekAgo } } }),
      this.prisma.booking.count({ where: { createdAt: { gte: monthAgo } } }),
      this.prisma.booking.count({ where: { status: 'completed' } }),
      this.prisma.booking.count({ where: { status: 'cancelled' } }),
    ]);
    const totalFinished = completed + cancelled;
    return {
      users: { total: users, teachers, parents, students, publishedTeachers },
      verification: { pending: pendingVerifications },
      bookings: { day: bookingsDay, week: bookingsWeek, month: bookingsMonth, completed, cancellationRate: totalFinished ? Math.round((cancelled / totalFinished) * 1000) / 10 : 0 },
      integrations: {
        zoom: 'not_configured',
        whatsapp: 'not_configured',
        payment: 'not_configured',
      },
    };
  }

  @Get('users')
  async users(@CurrentUser() actor: AuthUser, @Query(new ZodPipe(usersQuery)) q: z.infer<typeof usersQuery>, @Req() req: AppRequest) {
    const where: Prisma.UserWhereInput = {
      ...(q.status ? { status: q.status } : {}),
      ...(q.role ? { roles: { some: { role: q.role } } } : {}),
      ...(q.q
        ? { OR: [{ email: { contains: q.q.toLowerCase() } }, { username: { contains: q.q.toLowerCase() } }, { firstName: { contains: q.q, mode: 'insensitive' } }, { lastName: { contains: q.q, mode: 'insensitive' } }] }
        : {}),
    };
    const rows = await this.prisma.user.findMany({
      where: q.cursor ? { AND: [where, { id: { lt: q.cursor } }] } : where,
      orderBy: { id: 'desc' },
      take: q.limit + 1,
      select: { id: true, firstName: true, lastName: true, email: true, username: true, phoneE164: true, status: true, emailVerifiedAt: true, mfaEnabled: true, lastLoginAt: true, createdAt: true, roles: { select: { role: true } } },
    });
    // Destek ekibi yalnızca maskelenmiş iletişim bilgisi görür (veri minimizasyonu).
    const fullContact = actor.roles.includes('admin') || actor.roles.includes('super_admin');
    if (q.q) await this.audit.record({ action: 'admin.users_viewed', actorUserId: actor.id, actorRoles: actor.roles, metadata: { query: q.q, role: q.role }, req });
    const page = rows.slice(0, q.limit);
    return {
      items: page.map((u) => ({
        ...u,
        email: u.email && !fullContact ? maskEmail(u.email) : u.email,
        phoneE164: u.phoneE164 && !fullContact ? maskPhone(u.phoneE164) : u.phoneE164,
        roles: u.roles.map((r) => r.role),
      })),
      nextCursor: rows.length > q.limit ? page[page.length - 1]!.id : null,
    };
  }

  @Roles('super_admin', 'admin')
  @Patch('users/:id/status')
  async setStatus(@CurrentUser() actor: AuthUser, @Param('id', new ParseUUIDPipe()) id: string, @Body(new ZodPipe(statusBody)) body: z.infer<typeof statusBody>, @Req() req: AppRequest) {
    if (id === actor.id) throw Errors.forbidden('Kendi hesabınızın durumunu değiştiremezsiniz.');
    const target = await this.prisma.user.findUnique({ where: { id }, include: { roles: true } });
    if (!target) throw Errors.notFound('Kullanıcı bulunamadı.');
    const targetRoles = target.roles.map((r) => r.role as Role);
    if (targetRoles.some((r) => r === 'super_admin' || r === 'admin') && !actor.roles.includes('super_admin')) {
      throw Errors.forbidden('Yönetici hesaplarının durumunu yalnızca süper yönetici değiştirebilir.');
    }
    await this.prisma.user.update({ where: { id }, data: { status: body.status } });
    if (body.status === 'suspended') await this.auth.revokeAllSessions(id, 'admin_suspended');
    await this.audit.record({ action: 'user.status_changed', actorUserId: actor.id, actorRoles: actor.roles, entityType: 'user', entityId: id, metadata: { from: target.status, to: body.status, reason: body.reason }, req });
    return { ok: true };
  }

  @Roles('super_admin')
  @Post('users/:id/roles')
  async changeRole(@CurrentUser() actor: AuthUser, @Param('id', new ParseUUIDPipe()) id: string, @Body(new ZodPipe(roleBody)) body: z.infer<typeof roleBody>, @Req() req: AppRequest) {
    if (id === actor.id) throw Errors.forbidden('Kendi rollerinizi değiştiremezsiniz.');
    const target = await this.prisma.user.findUnique({ where: { id }, select: { id: true } });
    if (!target) throw Errors.notFound('Kullanıcı bulunamadı.');
    if (body.action === 'grant') {
      await this.prisma.userRole.upsert({ where: { userId_role: { userId: id, role: body.role } }, update: {}, create: { userId: id, role: body.role, grantedById: actor.id } });
    } else {
      await this.prisma.userRole.deleteMany({ where: { userId: id, role: body.role } });
    }
    // Yetki değişikliği tüm oturumlara hemen yansısın.
    await this.auth.revokeAllSessions(id, 'roles_changed');
    await this.audit.record({ action: 'user.role_changed', actorUserId: actor.id, actorRoles: actor.roles, entityType: 'user', entityId: id, metadata: body, req });
    return { ok: true };
  }

  @Roles('super_admin', 'admin')
  @Get('audit-logs')
  async auditLogs(@CurrentUser() actor: AuthUser, @Query(new ZodPipe(auditQuery)) q: z.infer<typeof auditQuery>, @Req() req: AppRequest) {
    const rows = await this.prisma.auditLog.findMany({
      where: {
        ...(q.action ? { action: q.action } : {}),
        ...(q.actorUserId ? { actorUserId: q.actorUserId } : {}),
        ...(q.entityId ? { entityId: q.entityId } : {}),
        ...(q.cursor ? { id: { lt: q.cursor } } : {}),
      },
      orderBy: { id: 'desc' },
      take: q.limit + 1,
      include: { actor: { select: { firstName: true, lastName: true } } },
    });
    await this.audit.record({ action: 'admin.audit_viewed', actorUserId: actor.id, actorRoles: actor.roles, metadata: { filters: { action: q.action, actorUserId: q.actorUserId, entityId: q.entityId } }, req });
    const page = rows.slice(0, q.limit);
    return {
      items: page.map((r) => ({ ...r, id: r.id.toString(), actorName: r.actor ? `${r.actor.firstName} ${r.actor.lastName}` : null, actor: undefined })),
      nextCursor: rows.length > q.limit ? page[page.length - 1]!.id.toString() : null,
    };
  }
}
