import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { z } from 'zod';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  mfaCodeSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  type LoginInput,
  type RegisterInput,
} from '@odak/shared';
import { AllowWithoutMfa, CurrentUser, OptionalUser, Public } from '../../common/decorators/auth.decorators';
import { ZodPipe } from '../../common/pipes/zod.pipe';
import type { AppRequest, AuthUser } from '../../common/request-context';
import { randomToken } from '../../infrastructure/security/crypto';
import { AuthService } from './auth.service';
import { clearAuthCookies, cookieNames, setAuthCookies, setCsrfCookie } from './cookies';
import { Errors } from '../../common/errors';

const mfaDisableSchema = z.object({ password: z.string().min(1, 'Parolanızı girin.'), code: z.string().regex(/^\d{6}$/, '6 haneli kodu girin.') });

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Get('csrf')
  @ApiOperation({ summary: 'CSRF çerezi üretir (SPA ilk açılışta çağırır).' })
  csrf(@Req() req: AppRequest, @Res({ passthrough: true }) res: Response) {
    const existing = (req.cookies as Record<string, string> | undefined)?.[cookieNames().csrf];
    const token = existing && existing.length >= 20 ? existing : randomToken(24);
    setCsrfCookie(res, token);
    return { csrfToken: token };
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('register')
  @ApiOperation({ summary: 'Veli veya öğretmen hesabı oluşturur ve oturum açar.' })
  async register(@Body(new ZodPipe(registerSchema)) body: RegisterInput, @Req() req: AppRequest, @Res({ passthrough: true }) res: Response) {
    const { user, tokens } = await this.auth.register(body, req);
    setAuthCookies(res, tokens.accessToken, tokens.refreshToken, tokens.refreshExpiresAt);
    return { user };
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post('login')
  async login(@Body(new ZodPipe(loginSchema)) body: LoginInput, @Req() req: AppRequest, @Res({ passthrough: true }) res: Response) {
    const { user, tokens } = await this.auth.login(body, req);
    setAuthCookies(res, tokens.accessToken, tokens.refreshToken, tokens.refreshExpiresAt);
    return { user };
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(200)
  @Post('refresh')
  async refresh(@Req() req: AppRequest, @Res({ passthrough: true }) res: Response) {
    const token = (req.cookies as Record<string, string> | undefined)?.[cookieNames().refresh];
    try {
      const { user, tokens } = await this.auth.refresh(token, req);
      setAuthCookies(res, tokens.accessToken, tokens.refreshToken, tokens.refreshExpiresAt);
      return { user };
    } catch (err) {
      clearAuthCookies(res);
      throw err;
    }
  }

  @Public()
  @HttpCode(200)
  @Post('logout')
  async logout(@OptionalUser() user: AuthUser | undefined, @Req() req: AppRequest, @Res({ passthrough: true }) res: Response) {
    let sessionId = user?.sessionId;
    let userId = user?.id;
    if (!sessionId) {
      const found = await this.auth.sessionIdFromRefresh((req.cookies as Record<string, string> | undefined)?.[cookieNames().refresh]);
      sessionId = found?.sessionId;
      userId = found?.userId;
    }
    await this.auth.logout(sessionId, userId, req);
    clearAuthCookies(res);
    return { ok: true };
  }

  @AllowWithoutMfa()
  @Get('me')
  async me(@CurrentUser() user: AuthUser) {
    return { user: await this.auth.sessionUser(user.id, user.mfaVerified) };
  }

  @Public()
  @HttpCode(200)
  @Post('verify-email')
  async verifyEmail(@Body(new ZodPipe(verifyEmailSchema)) body: { token: string }, @Req() req: AppRequest) {
    await this.auth.verifyEmail(body.token, req);
    return { ok: true, message: 'E-posta adresiniz doğrulandı.' };
  }

  @AllowWithoutMfa()
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @HttpCode(200)
  @Post('resend-verification')
  async resend(@CurrentUser() user: AuthUser) {
    await this.auth.sendEmailVerification(user.id);
    return { ok: true, message: 'Doğrulama bağlantısı e-posta adresinize gönderildi.' };
  }

  @Public()
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @HttpCode(200)
  @Post('forgot-password')
  async forgot(@Body(new ZodPipe(forgotPasswordSchema)) body: { email: string }, @Req() req: AppRequest) {
    await this.auth.forgotPassword(body.email, req);
    return { ok: true, message: 'Bu e-posta adresiyle bir hesap varsa parola sıfırlama bağlantısı gönderdik.' };
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(200)
  @Post('reset-password')
  async reset(@Body(new ZodPipe(resetPasswordSchema)) body: { token: string; password: string }, @Req() req: AppRequest, @Res({ passthrough: true }) res: Response) {
    await this.auth.resetPassword(body.token, body.password, req);
    clearAuthCookies(res);
    return { ok: true, message: 'Parolanız güncellendi. Yeni parolanızla giriş yapabilirsiniz.' };
  }

  @AllowWithoutMfa()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(200)
  @Post('change-password')
  async changePassword(@CurrentUser() user: AuthUser, @Body(new ZodPipe(changePasswordSchema)) body: { currentPassword: string; newPassword: string }, @Req() req: AppRequest) {
    if (user.roles.every((r) => r === 'student')) throw Errors.forbidden('Öğrenci parolasını veli panelinden veliniz değiştirebilir.');
    await this.auth.changePassword(user.id, user.sessionId, body.currentPassword, body.newPassword, req);
    return { ok: true, message: 'Parolanız değiştirildi. Diğer cihazlardaki oturumlarınız kapatıldı.' };
  }

  @AllowWithoutMfa()
  @Get('sessions')
  async sessions(@CurrentUser() user: AuthUser) {
    return { items: await this.auth.listSessions(user.id, user.sessionId) };
  }

  @AllowWithoutMfa()
  @Delete('sessions/:id')
  async revokeSession(@CurrentUser() user: AuthUser, @Param('id', new ParseUUIDPipe()) id: string, @Req() req: AppRequest) {
    if (id === user.sessionId) throw Errors.validation('Mevcut oturumu kapatmak için çıkış yapın.');
    await this.auth.revokeOwnSession(user.id, id, req);
    return { ok: true };
  }

  @AllowWithoutMfa()
  @HttpCode(200)
  @Post('sessions/revoke-others')
  async revokeOthers(@CurrentUser() user: AuthUser) {
    const count = await this.auth.revokeAllSessions(user.id, 'user_revoked_others', user.sessionId);
    return { ok: true, revoked: count };
  }

  @AllowWithoutMfa()
  @HttpCode(200)
  @Post('mfa/setup')
  mfaSetup(@CurrentUser() user: AuthUser) {
    return this.auth.mfaSetup(user.id);
  }

  @AllowWithoutMfa()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post('mfa/enable')
  async mfaEnable(@CurrentUser() user: AuthUser, @Body(new ZodPipe(mfaCodeSchema)) body: { code: string }, @Req() req: AppRequest, @Res({ passthrough: true }) res: Response) {
    const { user: dto, tokens } = await this.auth.mfaEnable(user.id, user.sessionId, body.code, req);
    setAuthCookies(res, tokens.accessToken, tokens.refreshToken, tokens.refreshExpiresAt);
    return { user: dto };
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(200)
  @Post('mfa/disable')
  async mfaDisable(@CurrentUser() user: AuthUser, @Body(new ZodPipe(mfaDisableSchema)) body: { password: string; code: string }, @Req() req: AppRequest) {
    await this.auth.mfaDisable(user.id, body.password, body.code, req);
    return { ok: true };
  }
}
