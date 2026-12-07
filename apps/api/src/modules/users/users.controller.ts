import { Body, Controller, Get, Patch, Post, Put, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { personNameSchema, trMobileSchema } from '@odak/shared';
import { AllowWithoutMfa, CurrentUser } from '../../common/decorators/auth.decorators';
import { ZodPipe } from '../../common/pipes/zod.pipe';
import type { AppRequest, AuthUser } from '../../common/request-context';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { isUniqueViolation } from '../../infrastructure/database/prisma-errors';
import { maskIp } from '../../infrastructure/security/privacy';
import { AuditService } from '../audit/audit.service';
import { Errors } from '../../common/errors';
import { CONSENT_VERSION } from './consent.constants';

const updateMeSchema = z.object({
  firstName: personNameSchema.optional(),
  lastName: personNameSchema.optional(),
  phone: trMobileSchema.nullable().optional(),
});
const preferencesSchema = z.object({
  notifyEmail: z.boolean(),
  notifyWhatsapp: z.boolean(),
  notifySms: z.boolean(),
});
/** Kullanıcının kendisinin değiştirebildiği rıza türleri. Zorunlu beyanlar (koşullar) buradan geri alınamaz. */
const USER_MANAGED_CONSENTS = ['marketing_email', 'whatsapp_transactional', 'whatsapp_marketing', 'ai_processing'] as const;
const consentSchema = z.object({ type: z.enum(USER_MANAGED_CONSENTS), granted: z.boolean() });

/** Öğrenci hesapları veli kontrolündedir: hesap ayarlarını, bildirim ve rıza tercihlerini öğrenci değiştiremez. */
function assertNotStudentOnly(user: AuthUser) {
  if (user.roles.every((r) => r === 'student')) throw Errors.forbidden('Öğrenci hesabının ayarlarını yalnızca veli değiştirebilir.');
}

@ApiTags('users')
@Controller('users/me')
export class UsersController {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  @AllowWithoutMfa()
  @Get()
  async me(@CurrentUser() user: AuthUser) {
    const u = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { id: true, firstName: true, lastName: true, email: true, emailVerifiedAt: true, phoneE164: true, phoneVerifiedAt: true, username: true, mfaEnabled: true, createdAt: true, roles: { select: { role: true } } },
    });
    return { ...u, roles: u.roles.map((r) => r.role) };
  }

  @Patch()
  async update(@CurrentUser() user: AuthUser, @Body(new ZodPipe(updateMeSchema)) body: z.infer<typeof updateMeSchema>, @Req() req: AppRequest) {
    assertNotStudentOnly(user);
    const current = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { phoneE164: true } });
    try {
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          ...(body.firstName ? { firstName: body.firstName } : {}),
          ...(body.lastName ? { lastName: body.lastName } : {}),
          ...(body.phone !== undefined && body.phone !== current.phoneE164 ? { phoneE164: body.phone, phoneVerifiedAt: null } : {}),
        },
      });
    } catch (err) {
      if (isUniqueViolation(err, 'phone')) throw Errors.conflict('Bu telefon numarası başka bir hesapta kayıtlı.');
      throw err;
    }
    await this.audit.record({ action: 'user.profile_updated', actorUserId: user.id, actorRoles: user.roles, entityType: 'user', entityId: user.id, metadata: { fields: Object.keys(body) }, req });
    return this.me(user);
  }

  @Get('preferences')
  async preferences(@CurrentUser() user: AuthUser) {
    return this.prisma.userPreference.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id }, select: { notifyEmail: true, notifyWhatsapp: true, notifySms: true } });
  }

  @Put('preferences')
  async setPreferences(@CurrentUser() user: AuthUser, @Body(new ZodPipe(preferencesSchema)) body: z.infer<typeof preferencesSchema>) {
    assertNotStudentOnly(user);
    if (body.notifyWhatsapp || body.notifySms) {
      const u = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { phoneE164: true } });
      if (!u.phoneE164) throw Errors.validation('WhatsApp veya SMS bildirimi için önce telefon numaranızı ekleyin.');
    }
    return this.prisma.userPreference.upsert({ where: { userId: user.id }, update: body, create: { userId: user.id, ...body }, select: { notifyEmail: true, notifyWhatsapp: true, notifySms: true } });
  }

  @AllowWithoutMfa()
  @Get('consents')
  async consents(@CurrentUser() user: AuthUser) {
    const rows = await this.prisma.userConsent.findMany({ where: { userId: user.id, studentId: null }, orderBy: { createdAt: 'desc' } });
    const latest = new Map<string, (typeof rows)[number]>();
    for (const r of rows) if (!latest.has(r.type)) latest.set(r.type, r);
    return { items: [...latest.values()].map((r) => ({ type: r.type, granted: r.granted, version: r.version, updatedAt: r.createdAt })) };
  }

  @Post('consents')
  async setConsent(@CurrentUser() user: AuthUser, @Body(new ZodPipe(consentSchema)) body: z.infer<typeof consentSchema>, @Req() req: AppRequest) {
    assertNotStudentOnly(user);
    await this.prisma.userConsent.create({ data: { userId: user.id, type: body.type, granted: body.granted, version: CONSENT_VERSION, source: 'settings', ipMasked: maskIp(req.ip) } });
    await this.audit.record({ action: 'user.consent_changed', actorUserId: user.id, actorRoles: user.roles, entityType: 'user', entityId: user.id, metadata: body, req });
    return this.consents(user);
  }
}
