import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { isStaff, type Role } from '@odak/shared';
import { env } from '../../config/env';
import { verifyJwt } from '../../infrastructure/security/jwt';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { cookieNames } from '../../modules/auth/cookies';
import { ALLOW_WITHOUT_MFA, IS_PUBLIC, ROLES } from '../decorators/auth.decorators';
import { Errors } from '../errors';
import type { AppRequest } from '../request-context';

/**
 * Kimlik doğrulama + rol kontrolü.
 * - Erişim tokenı imza/süre doğrulamasından sonra oturumun iptal edilmediği DB'den kontrol edilir
 *   (anında oturum iptali / cihaz yönetimi için).
 * - Rol kontrolü kaba yetkilendirmedir; kaynak sahipliği servis katmanında AccessPolicy ile yapılır.
 * - Yönetici rolleri MFA doğrulaması olmadan yalnızca @AllowWithoutMfa uç noktalarına erişebilir.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly prisma: PrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<AppRequest>();
    const targets = [ctx.getHandler(), ctx.getClass()];
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets) ?? false;
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES, targets);
    const allowWithoutMfa = this.reflector.getAllAndOverride<boolean>(ALLOW_WITHOUT_MFA, targets) ?? false;

    const token = (req.cookies as Record<string, string> | undefined)?.[cookieNames().access];
    if (token) {
      const claims = verifyJwt(token, env().JWT_ACCESS_SECRET);
      if (claims) {
        const session = await this.prisma.userSession.findUnique({
          where: { id: claims.sid },
          select: { userId: true, revokedAt: true, expiresAt: true, user: { select: { status: true } } },
        });
        if (session && !session.revokedAt && session.expiresAt > new Date() && session.userId === claims.sub && session.user.status === 'active') {
          req.user = { id: claims.sub, sessionId: claims.sid, roles: claims.roles as Role[], mfaVerified: claims.mfa };
        }
      }
    }

    if (isPublic) return true;
    if (!req.user) throw Errors.unauthenticated();

    if (isStaff(req.user.roles) && !req.user.mfaVerified && !allowWithoutMfa) {
      throw Errors.mfaSetupRequired();
    }
    if (roles && roles.length > 0 && !roles.some((r) => req.user!.roles.includes(r))) {
      throw Errors.forbidden();
    }
    return true;
  }
}
