import { Injectable, Logger } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../../config/env';
import { maskEmail } from '@odak/shared';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  /** Şablon anahtarı — loglama/izleme için. */
  template: string;
}

/**
 * E-posta adaptörü.
 * - `smtp`: gerçek gönderim (nodemailer).
 * - `dev`: YALNIZCA geliştirme/test. E-posta GÖNDERİLMEZ; bellekteki "geliştirme posta kutusuna"
 *   yazılır ve /api/dev/outbox üzerinden görüntülenir. Üretimde bu mod açılışta reddedilir.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger('E-posta');
  private transporter?: Transporter;
  private readonly devOutbox: (MailMessage & { at: string })[] = [];

  get mode(): 'dev' | 'smtp' {
    return env().EMAIL_PROVIDER;
  }

  async send(msg: MailMessage): Promise<void> {
    if (this.mode === 'dev') {
      this.devOutbox.unshift({ ...msg, at: new Date().toISOString() });
      this.devOutbox.splice(50);
      this.logger.warn(`[GELİŞTİRME MODU] "${msg.template}" e-postası gönderilmedi, geliştirme posta kutusuna yazıldı → ${maskEmail(msg.to)}`);
      return;
    }
    this.transporter ??= nodemailer.createTransport({
      host: env().SMTP_HOST,
      port: env().SMTP_PORT ?? 587,
      secure: (env().SMTP_PORT ?? 587) === 465,
      auth: env().SMTP_USER ? { user: env().SMTP_USER, pass: env().SMTP_PASSWORD } : undefined,
    });
    await this.transporter.sendMail({ from: env().EMAIL_FROM, to: msg.to, subject: msg.subject, text: msg.text, html: msg.html });
    this.logger.log(`"${msg.template}" e-postası gönderildi → ${maskEmail(msg.to)}`);
  }

  /** Yalnızca geliştirme modunda dolu olur. */
  outbox(): readonly (MailMessage & { at: string })[] {
    return this.mode === 'dev' ? this.devOutbox : [];
  }
}
