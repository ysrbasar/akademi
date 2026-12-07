import { Injectable, Logger } from '@nestjs/common';
import {
  homePathForRoles,
  MFA_REQUIRED_ROLES,
  isStaff,
  type LoginInput,
  type RegisterInput,
  type Role,
} from '@odak/shared';
import { env } from '../../config/env';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { isUniqueViolation } from '../../infrastructure/database/prisma-errors';
import { decryptField, encryptField, randomToken, sha256Hex } from '../../infrastructure/security/crypto';
import { signJwt } from '../../infrastructure/security/jwt';
import { burnPasswordCheck, hashPassword, needsRehash, verifyPassword } from '../../infrastructure/security/password';
import { describeUserAgent, maskIp } from '../../infrastructure/security/privacy';
import { generateTotpSecret, otpauthUri, verifyTotp } from '../../infrastructure/security/totp';
import { MailService } from '../../infrastructure/mail/mail.service';
import { emailVerificationMail, passwordChangedMail, passwordResetMail } from '../../infrastructure/mail/templates';
import { AuditService } from '../audit/audit.service';
import { Errors } from '../../common/errors';
import type { AppRequest } from '../../common/request-context';
import { TeachersService } from '../teachers/teachers.service';
import { CONSENT_VERSION } from '../users/consent.constants';

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
}

export interface SessionUserDto {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  username: string | null;
  emailVerified: boolean;
  roles: Role[];
  mfaEnabled: boolean;
  mfaVerified: boolean;
  mfaSetupRequired: boolean;
  homePath: string;
}

type RequestMeta = Pick<AppRequest, 'ip' | 'requestId' | 'header'>;

const EMAIL_TOKEN_TTL_MS = 24 * 3600 * 1000;
const RESET_TOKEN_TTL_MS = 3600 * 1000;

@Injectable()
export class AuthService {
  private readonly logger = new Logger('Auth');

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
    private readonly teachers: TeachersService,
  ) {}

  // ───────────────────────────── Kayıt ─────────────────────────────

  async register(input: RegisterInput, req: RequestMeta): Promise<{ user: SessionUserDto; tokens: IssuedTokens }> {
    const passwordHash = await hashPassword(input.password);
    const ipMasked = maskIp(req.ip);
    let userId: string;
    try {
      userId = await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email: input.email,
            phoneE164: input.phone ?? null,
            passwordHash,
            passwordChangedAt: new Date(),
            firstName: input.firstName,
            lastName: input.lastName,
            roles: { create: [{ role: input.role }] },
            preferences: { create: {} },
            consents: {
              create: [
                { type: 'terms_of_use', granted: true, version: CONSENT_VERSION, source: 'register', ipMasked },
                { type: 'kvkk_notice_ack', granted: true, version: CONSENT_VERSION, source: 'register', ipMasked },
                { type: 'marketing_email', granted: input.marketingConsent, version: CONSENT_VERSION, source: 'register', ipMasked },
              ],
            },
          },
        });
        if (input.role === 'parent') {
          await tx.parentProfile.create({ data: { userId: user.id } });
        } else {
          await this.teachers.createInitialProfile(tx, user.id, `${input.firstName} ${input.lastName}`);
        }
        await this.audit.record({ action: 'auth.register', actorUserId: user.id, actorRoles: [input.role], entityType: 'user', entityId: user.id, req }, tx);
        return user.id;
      });
    } catch (err) {
      if (isUniqueViolation(err, 'email')) throw Errors.conflict('Bu e-posta adresiyle zaten bir hesap var. Giriş yapmayı veya parolanızı sıfırlamayı deneyin.');
      if (isUniqueViolation(err, 'phone')) throw Errors.conflict('Bu telefon numarası başka bir hesapta kayıtlı.');
      throw err;
    }

    await this.sendEmailVerification(userId).catch((e: Error) => this.logger.error(`Doğrulama e-postası gönderilemedi: ${e.message}`));
    const tokens = await this.createSession(userId, req, false);
    return { user: await this.sessionUser(userId, false), tokens };
  }

  // ───────────────────────────── Giriş ─────────────────────────────

  async login(input: LoginInput, req: RequestMeta): Promise<{ user: SessionUserDto; tokens: IssuedTokens }> {
    const identifier = input.identifier.trim().toLowerCase();
    const user = await this.prisma.user.findFirst({
      where: identifier.includes('@') ? { email: identifier } : { username: identifier },
      include: { roles: true },
    });

    const genericFail = () => Errors.validation('E-posta/kullanıcı adı veya parola hatalı.');

    if (!user || user.status === 'deleted') {
      await burnPasswordCheck(input.password);
      throw genericFail();
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const minutes = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60_000);
      throw Errors.locked(minutes);
    }

    const ok = await verifyPassword(user.passwordHash, input.password);
    if (!ok) {
      await this.registerFailedLogin(user.id, user.failedLoginCount, req);
      throw genericFail();
    }
    if (user.status === 'suspended') {
      throw Errors.forbidden('Hesabınız geçici olarak askıya alınmış. Ayrıntılar için destek ekibimizle iletişime geçin.');
    }

    let mfaVerified = false;
    if (user.mfaEnabled && user.mfaSecretEnc) {
      if (!input.mfaCode) throw Errors.mfaRequired();
      if (!verifyTotp(decryptField(user.mfaSecretEnc), input.mfaCode)) {
        await this.registerFailedLogin(user.id, user.failedLoginCount, req);
        throw Errors.validation('Doğrulama kodu hatalı veya süresi dolmuş.', { mfaCode: ['Doğrulama kodu hatalı.'] });
      }
      mfaVerified = true;
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginCount: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
        ...(needsRehash(user.passwordHash) ? { passwordHash: await hashPassword(input.password) } : {}),
      },
    });
    const roles = user.roles.map((r) => r.role as Role);
    await this.audit.record({ action: 'auth.login', actorUserId: user.id, actorRoles: roles, entityType: 'user', entityId: user.id, metadata: { mfa: mfaVerified }, req });
    const tokens = await this.createSession(user.id, req, mfaVerified);
    return { user: await this.sessionUser(user.id, mfaVerified), tokens };
  }

  private async registerFailedLogin(userId: string, currentCount: number, req: RequestMeta): Promise<void> {
    const max = env().LOGIN_MAX_FAILED_ATTEMPTS;
    const count = currentCount + 1;
    const lock = count >= max;
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        failedLoginCount: lock ? 0 : count,
        ...(lock ? { lockedUntil: new Date(Date.now() + env().LOGIN_LOCK_MINUTES * 60_000) } : {}),
      },
    });
    await this.audit.record({ action: lock ? 'auth.account_locked' : 'auth.login_failed', actorUserId: userId, entityType: 'user', entityId: userId, metadata: { attempt: count }, req });
    if (lock) throw Errors.locked(env().LOGIN_LOCK_MINUTES);
  }

  // ─────────────────────── Oturum ve token yönetimi ───────────────────────

  private async createSession(userId: string, req: RequestMeta, mfaVerified: boolean): Promise<IssuedTokens> {
    const refreshExpiresAt = new Date(Date.now() + env().REFRESH_TOKEN_TTL_DAYS * 86_400_000);
    const ua = req.header('user-agent') ?? undefined;
    const session = await this.prisma.userSession.create({
      data: {
        userId,
        userAgent: ua?.slice(0, 400) ?? null,
        deviceLabel: describeUserAgent(ua),
        ipMasked: maskIp(req.ip),
        expiresAt: refreshExpiresAt,
        mfaVerifiedAt: mfaVerified ? new Date() : null,
      },
    });
    return this.issueTokens(session.id, userId, refreshExpiresAt, null);
  }

  private async issueTokens(sessionId: string, userId: string, refreshExpiresAt: Date, parentId: string | null): Promise<IssuedTokens> {
    const [roles, session] = await Promise.all([
      this.prisma.userRole.findMany({ where: { userId }, select: { role: true } }),
      this.prisma.userSession.findUniqueOrThrow({ where: { id: sessionId }, select: { mfaVerifiedAt: true } }),
    ]);
    const refreshToken = randomToken(48);
    await this.prisma.refreshToken.create({
      data: { sessionId, tokenHash: sha256Hex(refreshToken), parentId, expiresAt: refreshExpiresAt },
    });
    const accessToken = signJwt(
      { sub: userId, sid: sessionId, roles: roles.map((r) => r.role), mfa: session.mfaVerifiedAt !== null },
      env().JWT_ACCESS_SECRET,
      env().ACCESS_TOKEN_TTL_SECONDS,
    );
    return { accessToken, refreshToken, refreshExpiresAt };
  }

  /**
   * Refresh token rotasyonu. Kullanılmış bir token yeniden gelirse token çalınmış olabilir:
   * tüm oturum (token ailesi) iptal edilir ve kullanıcı tekrar giriş yapmak zorunda kalır.
   * Eşzamanlı sekme yenilemelerine karşı 10 sn'lik tolerans: aynı token bu süre içinde ikinci kez
   * gelirse aile iptal edilmez, sadece istek reddedilir.
   */
  async refresh(refreshToken: string | undefined, req: RequestMeta): Promise<{ user: SessionUserDto; tokens: IssuedTokens }> {
    if (!refreshToken || refreshToken.length > 200) throw Errors.unauthenticated();
    const record = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256Hex(refreshToken) },
      include: { session: true },
    });
    if (!record) throw Errors.unauthenticated();
    const { session } = record;

    if (record.usedAt || record.revokedAt) {
      const graceMs = 10_000;
      if (record.usedAt && Date.now() - record.usedAt.getTime() < graceMs) throw Errors.unauthenticated('Oturum yenileniyor, lütfen tekrar deneyin.');
      await this.revokeSession(session.id, 'refresh_reuse');
      await this.audit.record({ action: 'auth.refresh_reuse_detected', actorUserId: session.userId, entityType: 'session', entityId: session.id, req });
      throw Errors.unauthenticated('Güvenliğiniz için oturumunuz sonlandırıldı. Lütfen tekrar giriş yapın.');
    }
    if (session.revokedAt || session.expiresAt <= new Date() || record.expiresAt <= new Date()) throw Errors.unauthenticated();
    const user = await this.prisma.user.findUnique({ where: { id: session.userId }, select: { status: true } });
    if (!user || user.status !== 'active') throw Errors.unauthenticated();

    // Yarış durumunda yalnızca bir istek token'ı "kullanılmış" olarak işaretleyebilir.
    const claimed = await this.prisma.refreshToken.updateMany({ where: { id: record.id, usedAt: null, revokedAt: null }, data: { usedAt: new Date() } });
    if (claimed.count !== 1) throw Errors.unauthenticated('Oturum yenileniyor, lütfen tekrar deneyin.');
    await this.prisma.userSession.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } });

    const tokens = await this.issueTokens(session.id, session.userId, session.expiresAt, record.id);
    return { user: await this.sessionUser(session.userId, session.mfaVerifiedAt !== null), tokens };
  }

  async logout(sessionId: string | undefined, actorUserId: string | undefined, req: RequestMeta): Promise<void> {
    if (!sessionId) return;
    await this.revokeSession(sessionId, 'logout');
    await this.audit.record({ action: 'auth.logout', actorUserId, entityType: 'session', entityId: sessionId, req });
  }

  /** Çıkışta refresh çereziyle oturumu bulmak için (erişim tokenı süresi dolmuş olabilir). */
  async sessionIdFromRefresh(refreshToken: string | undefined): Promise<{ sessionId: string; userId: string } | null> {
    if (!refreshToken || refreshToken.length > 200) return null;
    const rec = await this.prisma.refreshToken.findUnique({ where: { tokenHash: sha256Hex(refreshToken) }, select: { session: { select: { id: true, userId: true } } } });
    return rec ? { sessionId: rec.session.id, userId: rec.session.userId } : null;
  }

  async revokeSession(sessionId: string, reason: string): Promise<void> {
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.userSession.updateMany({ where: { id: sessionId, revokedAt: null }, data: { revokedAt: now, revokedReason: reason } }),
      this.prisma.refreshToken.updateMany({ where: { sessionId, revokedAt: null }, data: { revokedAt: now } }),
    ]);
  }

  async revokeAllSessions(userId: string, reason: string, exceptSessionId?: string): Promise<number> {
    const sessions = await this.prisma.userSession.findMany({
      where: { userId, revokedAt: null, ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}) },
      select: { id: true },
    });
    for (const s of sessions) await this.revokeSession(s.id, reason);
    return sessions.length;
  }

  async listSessions(userId: string, currentSessionId: string) {
    const sessions = await this.prisma.userSession.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastSeenAt: 'desc' },
      select: { id: true, deviceLabel: true, ipMasked: true, createdAt: true, lastSeenAt: true },
    });
    return sessions.map((s) => ({ ...s, current: s.id === currentSessionId }));
  }

  async revokeOwnSession(userId: string, sessionId: string, req: RequestMeta): Promise<void> {
    const session = await this.prisma.userSession.findFirst({ where: { id: sessionId, userId }, select: { id: true } });
    if (!session) throw Errors.notFound('Oturum bulunamadı.');
    await this.revokeSession(sessionId, 'user_revoked');
    await this.audit.record({ action: 'auth.session_revoked', actorUserId: userId, entityType: 'session', entityId: sessionId, req });
  }

  // ───────────────────────────── Kullanıcı bilgisi ─────────────────────────────

  async sessionUser(userId: string, mfaVerified: boolean): Promise<SessionUserDto> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { roles: true } });
    const roles = user.roles.map((r) => r.role as Role);
    const mfaSetupRequired = roles.some((r) => MFA_REQUIRED_ROLES.includes(r)) && !user.mfaEnabled;
    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      username: user.username,
      emailVerified: user.emailVerifiedAt !== null,
      roles,
      mfaEnabled: user.mfaEnabled,
      mfaVerified,
      mfaSetupRequired,
      homePath: mfaSetupRequired ? '/hesap/guvenlik?mfa=zorunlu' : homePathForRoles(roles),
    };
  }

  // ─────────────────────────── E-posta doğrulama ───────────────────────────

  async sendEmailVerification(userId: string): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!user.email || user.emailVerifiedAt) return;
    const token = randomToken(32);
    await this.prisma.$transaction([
      this.prisma.authToken.updateMany({ where: { userId, type: 'email_verification', usedAt: null }, data: { usedAt: new Date() } }),
      this.prisma.authToken.create({ data: { userId, type: 'email_verification', tokenHash: sha256Hex(token), expiresAt: new Date(Date.now() + EMAIL_TOKEN_TTL_MS) } }),
    ]);
    await this.mail.send(emailVerificationMail(user.email, user.firstName, token));
  }

  async verifyEmail(token: string, req: RequestMeta): Promise<void> {
    const rec = await this.consumeToken(token, 'email_verification');
    await this.prisma.user.update({ where: { id: rec.userId }, data: { emailVerifiedAt: new Date() } });
    await this.audit.record({ action: 'auth.email_verified', actorUserId: rec.userId, entityType: 'user', entityId: rec.userId, req });
  }

  private async consumeToken(token: string, type: 'email_verification' | 'password_reset') {
    const rec = await this.prisma.authToken.findUnique({ where: { tokenHash: sha256Hex(token) } });
    if (!rec || rec.type !== type || rec.usedAt || rec.expiresAt <= new Date()) {
      throw Errors.validation('Bağlantı geçersiz veya süresi dolmuş. Lütfen yeni bir bağlantı isteyin.');
    }
    const claimed = await this.prisma.authToken.updateMany({ where: { id: rec.id, usedAt: null }, data: { usedAt: new Date() } });
    if (claimed.count !== 1) throw Errors.validation('Bu bağlantı zaten kullanılmış.');
    return rec;
  }

  // ───────────────────────────── Parola ─────────────────────────────

  /** Hesap var olsun ya da olmasın aynı yanıt döner (hesap keşfini engeller). */
  async forgotPassword(email: string, req: RequestMeta): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.status !== 'active') return;
    const recent = await this.prisma.authToken.count({ where: { userId: user.id, type: 'password_reset', createdAt: { gt: new Date(Date.now() - 15 * 60_000) } } });
    if (recent >= 3) return;
    const token = randomToken(32);
    await this.prisma.authToken.create({ data: { userId: user.id, type: 'password_reset', tokenHash: sha256Hex(token), expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS) } });
    await this.audit.record({ action: 'auth.password_reset_requested', actorUserId: user.id, entityType: 'user', entityId: user.id, req });
    await this.mail.send(passwordResetMail(email, user.firstName, token));
  }

  async resetPassword(token: string, password: string, req: RequestMeta): Promise<void> {
    const rec = await this.consumeToken(token, 'password_reset');
    const user = await this.prisma.user.update({
      where: { id: rec.userId },
      data: { passwordHash: await hashPassword(password), passwordChangedAt: new Date(), failedLoginCount: 0, lockedUntil: null },
    });
    await this.revokeAllSessions(user.id, 'password_reset');
    await this.audit.record({ action: 'auth.password_reset', actorUserId: user.id, entityType: 'user', entityId: user.id, req });
    if (user.email) await this.mail.send(passwordChangedMail(user.email, user.firstName)).catch(() => undefined);
  }

  async changePassword(userId: string, sessionId: string, current: string, next: string, req: RequestMeta): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await verifyPassword(user.passwordHash, current))) {
      throw Errors.validation('Mevcut parola hatalı.', { currentPassword: ['Mevcut parola hatalı.'] });
    }
    if (await verifyPassword(user.passwordHash, next)) {
      throw Errors.validation('Yeni parola mevcut paroladan farklı olmalı.', { newPassword: ['Yeni parola mevcut paroladan farklı olmalı.'] });
    }
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(next), passwordChangedAt: new Date() } });
    await this.revokeAllSessions(userId, 'password_changed', sessionId);
    await this.audit.record({ action: 'auth.password_changed', actorUserId: userId, entityType: 'user', entityId: userId, req });
    if (user.email) await this.mail.send(passwordChangedMail(user.email, user.firstName)).catch(() => undefined);
  }

  // ───────────────────────────── MFA (TOTP) ─────────────────────────────

  async mfaSetup(userId: string): Promise<{ secret: string; otpauthUri: string }> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (user.mfaEnabled) throw Errors.conflict('İki adımlı doğrulama zaten etkin.');
    const secret = generateTotpSecret();
    await this.prisma.user.update({ where: { id: userId }, data: { mfaPendingSecretEnc: encryptField(secret) } });
    return { secret, otpauthUri: otpauthUri(secret, user.email ?? user.username ?? 'hesap') };
  }

  /** MFA'yı etkinleştirir ve mevcut oturumu "MFA doğrulandı" olarak işaretler. Yeni token döner. */
  async mfaEnable(userId: string, sessionId: string, code: string, req: RequestMeta): Promise<{ user: SessionUserDto; tokens: IssuedTokens }> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { roles: true } });
    if (!user.mfaPendingSecretEnc) throw Errors.validation('Önce kurulum adımını başlatın.');
    const secret = decryptField(user.mfaPendingSecretEnc);
    if (!verifyTotp(secret, code)) throw Errors.validation('Kod hatalı. Uygulamadaki güncel kodu girin.', { code: ['Kod hatalı.'] });
    await this.prisma.user.update({ where: { id: userId }, data: { mfaEnabled: true, mfaSecretEnc: encryptField(secret), mfaPendingSecretEnc: null } });
    await this.audit.record({ action: 'auth.mfa_enabled', actorUserId: userId, actorRoles: user.roles.map((r) => r.role as Role), entityType: 'user', entityId: userId, req });
    // Diğer oturumlar MFA'sız açıldığı için kapatılır; mevcut oturum yeniden başlatılır.
    await this.revokeAllSessions(userId, 'mfa_enabled');
    const tokens = await this.createSession(userId, req, true);
    return { user: await this.sessionUser(userId, true), tokens };
  }

  async mfaDisable(userId: string, password: string, code: string, req: RequestMeta): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { roles: true } });
    const roles = user.roles.map((r) => r.role as Role);
    if (isStaff(roles)) throw Errors.forbidden('Yönetici hesaplarında iki adımlı doğrulama kapatılamaz.');
    if (!user.mfaEnabled || !user.mfaSecretEnc) throw Errors.validation('İki adımlı doğrulama zaten kapalı.');
    if (!(await verifyPassword(user.passwordHash, password))) throw Errors.validation('Parola hatalı.', { password: ['Parola hatalı.'] });
    if (!verifyTotp(decryptField(user.mfaSecretEnc), code)) throw Errors.validation('Kod hatalı.', { code: ['Kod hatalı.'] });
    await this.prisma.user.update({ where: { id: userId }, data: { mfaEnabled: false, mfaSecretEnc: null } });
    await this.audit.record({ action: 'auth.mfa_disabled', actorUserId: userId, actorRoles: roles, entityType: 'user', entityId: userId, req });
  }
}
