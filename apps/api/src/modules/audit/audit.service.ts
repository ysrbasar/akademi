import { Injectable, Logger } from '@nestjs/common';
import type { Role } from '@odak/shared';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { maskIp, redact } from '../../infrastructure/security/privacy';
import type { AppRequest } from '../../common/request-context';
import type { Prisma } from '../../generated/prisma/client';

/** Denetim kaydı eylemleri. Yeni eylem eklerken buraya ekleyin (tutarlı raporlama için). */
export type AuditAction =
  | 'auth.register'
  | 'auth.login'
  | 'auth.login_failed'
  | 'auth.account_locked'
  | 'auth.logout'
  | 'auth.refresh_reuse_detected'
  | 'auth.password_changed'
  | 'auth.password_reset_requested'
  | 'auth.password_reset'
  | 'auth.email_verified'
  | 'auth.mfa_enabled'
  | 'auth.mfa_disabled'
  | 'auth.session_revoked'
  | 'user.profile_updated'
  | 'user.consent_changed'
  | 'user.status_changed'
  | 'user.role_changed'
  | 'student.created'
  | 'student.updated'
  | 'student.deleted'
  | 'student.login_created'
  | 'student.login_disabled'
  | 'teacher.profile_updated'
  | 'admin.audit_viewed'
  | 'admin.users_viewed'
  | 'admin.data_export';

export interface AuditEntry {
  action: AuditAction;
  actorUserId?: string | null;
  actorRoles?: Role[];
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  req?: Pick<AppRequest, 'ip' | 'requestId' | 'header'>;
}

type Tx = Prisma.TransactionClient | PrismaService;

@Injectable()
export class AuditService {
  private readonly logger = new Logger('Audit');
  constructor(private readonly prisma: PrismaService) {}

  /** İş işlemiyle aynı transaction içinde yazmak için `tx` verin. */
  async record(entry: AuditEntry, tx: Tx = this.prisma): Promise<void> {
    try {
      await tx.auditLog.create({
        data: {
          action: entry.action,
          actorUserId: entry.actorUserId ?? null,
          actorRoles: entry.actorRoles ?? [],
          entityType: entry.entityType ?? null,
          entityId: entry.entityId ?? null,
          ipMasked: maskIp(entry.req?.ip),
          userAgent: entry.req?.header('user-agent')?.slice(0, 400) ?? null,
          requestId: entry.req?.requestId ?? null,
          metadata: (redact(entry.metadata ?? {}) ?? {}) as Prisma.InputJsonValue,
        },
      });
    } catch (err) {
      // Transaction içindeysek hatayı yukarı ilet (işlem geri alınsın); değilse logla.
      if (tx !== this.prisma) throw err;
      this.logger.error(`Audit kaydı yazılamadı: ${entry.action} ${(err as Error).message}`);
    }
  }
}
