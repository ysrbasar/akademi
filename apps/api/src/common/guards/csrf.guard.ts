import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { env } from '../../config/env';
import { safeEqual } from '../../infrastructure/security/crypto';
import { cookieNames } from '../../modules/auth/cookies';
import { SKIP_CSRF } from '../decorators/auth.decorators';
import { Errors } from '../errors';
import type { AppRequest } from '../request-context';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF koruması (derinlemesine savunma):
 * 1) SameSite=Lax/Strict çerezler,
 * 2) Origin/Referer başlığı izinli kaynakla eşleşmeli,
 * 3) Double-submit token: X-CSRF-Token başlığı = odak_csrf çerezi.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest<AppRequest>();
    if (SAFE_METHODS.has(req.method)) return true;
    if (this.reflector.getAllAndOverride<boolean>(SKIP_CSRF, [ctx.getHandler(), ctx.getClass()])) return true;

    const origin = req.header('origin') ?? refererOrigin(req.header('referer'));
    const allowed = new Set([new URL(env().APP_URL).origin, new URL(env().API_PUBLIC_URL).origin]);
    if (origin && !allowed.has(origin)) throw Errors.csrf();

    const cookie = (req.cookies as Record<string, string> | undefined)?.[cookieNames().csrf];
    const header = req.header('x-csrf-token');
    if (!cookie || !header || cookie.length < 20 || !safeEqual(cookie, header)) throw Errors.csrf();
    return true;
  }
}

function refererOrigin(referer: string | undefined): string | undefined {
  if (!referer) return undefined;
  try {
    return new URL(referer).origin;
  } catch {
    return undefined;
  }
}
