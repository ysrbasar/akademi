import { createParamDecorator, ExecutionContext, SetMetadata, UnauthorizedException } from '@nestjs/common';
import type { Role } from '@odak/shared';
import type { AppRequest, AuthUser } from '../request-context';

export const IS_PUBLIC = 'odak:isPublic';
export const ROLES = 'odak:roles';
export const SKIP_CSRF = 'odak:skipCsrf';
export const ALLOW_WITHOUT_MFA = 'odak:allowWithoutMfa';

/** Kimlik doğrulaması gerektirmeyen uç nokta. (Opsiyonel oturum yine okunur.) */
export const Public = () => SetMetadata(IS_PUBLIC, true);
/** Uç noktaya erişebilecek roller (en az biri). Kaynak sahipliği ayrıca servis katmanında kontrol edilir. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);
/** Yalnızca imza ile doğrulanan webhook'lar içindir. */
export const SkipCsrf = () => SetMetadata(SKIP_CSRF, true);
/** Yönetici hesaplarının MFA kurulumunu tamamlamadan erişebileceği uç noktalar. */
export const AllowWithoutMfa = () => SetMetadata(ALLOW_WITHOUT_MFA, true);

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthUser => {
  const req = ctx.switchToHttp().getRequest<AppRequest>();
  if (!req.user) throw new UnauthorizedException();
  return req.user;
});

export const OptionalUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthUser | undefined => {
  return ctx.switchToHttp().getRequest<AppRequest>().user;
});
