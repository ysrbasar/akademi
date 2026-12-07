import { env } from '../../config/env';
import type { MailMessage } from './mail.service';

/** E-posta şablonları tek yerde tutulur. */
function layout(title: string, body: string, cta?: { label: string; url: string }): string {
  const button = cta
    ? `<p style="margin:28px 0"><a href="${cta.url}" style="background:#3b4fe0;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:600">${cta.label}</a></p>`
    : '';
  return `<!doctype html><html lang="tr"><body style="font-family:Arial,Helvetica,sans-serif;background:#f5f6fb;padding:24px;color:#1b1f3b">
  <div style="max-width:520px;margin:auto;background:#fff;border-radius:16px;padding:32px">
  <p style="font-weight:700;font-size:20px;color:#3b4fe0;margin:0 0 16px">Odak</p>
  <h1 style="font-size:20px;margin:0 0 12px">${title}</h1>${body}${button}
  <p style="font-size:12px;color:#6b7194;margin-top:32px">Bu e-postayı siz talep etmediyseniz görmezden gelebilirsiniz.</p></div></body></html>`;
}

export function emailVerificationMail(to: string, firstName: string, token: string): MailMessage {
  const url = `${env().APP_URL}/eposta-dogrula?token=${encodeURIComponent(token)}`;
  return {
    to,
    template: 'email_verification',
    subject: 'Odak — E-posta adresinizi doğrulayın',
    text: `Merhaba ${firstName},\n\nE-posta adresinizi doğrulamak için bu bağlantıyı açın (24 saat geçerli):\n${url}\n`,
    html: layout(`Merhaba ${firstName},`, '<p>Hesabınızı güvenle kullanabilmeniz için e-posta adresinizi doğrulayın. Bağlantı 24 saat geçerlidir.</p>', { label: 'E-postamı doğrula', url }),
  };
}

export function passwordResetMail(to: string, firstName: string, token: string): MailMessage {
  const url = `${env().APP_URL}/sifre-sifirla?token=${encodeURIComponent(token)}`;
  return {
    to,
    template: 'password_reset',
    subject: 'Odak — Parola sıfırlama',
    text: `Merhaba ${firstName},\n\nParolanızı sıfırlamak için bu bağlantıyı açın (1 saat geçerli):\n${url}\n`,
    html: layout(`Merhaba ${firstName},`, '<p>Parola sıfırlama talebinizi aldık. Bağlantı 1 saat geçerlidir ve yalnızca bir kez kullanılabilir.</p>', { label: 'Yeni parola belirle', url }),
  };
}

export function passwordChangedMail(to: string, firstName: string): MailMessage {
  return {
    to,
    template: 'password_changed',
    subject: 'Odak — Parolanız değiştirildi',
    text: `Merhaba ${firstName},\n\nHesabınızın parolası az önce değiştirildi. Bu işlemi siz yapmadıysanız hemen destek ekibimizle iletişime geçin.\n`,
    html: layout(`Merhaba ${firstName},`, '<p>Hesabınızın parolası az önce değiştirildi ve diğer cihazlardaki oturumlarınız kapatıldı. Bu işlemi siz yapmadıysanız hemen destek ekibimizle iletişime geçin.</p>'),
  };
}
