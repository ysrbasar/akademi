import { HttpException, HttpStatus } from '@nestjs/common';
import { ERROR_CODES } from '@odak/shared';

/** Kullanıcıya gösterilecek Türkçe mesajı ve makine okunur kodu taşıyan hata. */
export class AppError extends HttpException {
  constructor(status: HttpStatus, public readonly code: string, message: string, public readonly fieldErrors?: Record<string, string[]>) {
    super({ code, message, fieldErrors }, status);
  }
}

export const Errors = {
  unauthenticated: (msg = 'Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.') => new AppError(HttpStatus.UNAUTHORIZED, ERROR_CODES.UNAUTHENTICATED, msg),
  forbidden: (msg = 'Bu işlem için yetkiniz yok.') => new AppError(HttpStatus.FORBIDDEN, ERROR_CODES.FORBIDDEN, msg),
  notFound: (msg = 'Aradığınız kayıt bulunamadı.') => new AppError(HttpStatus.NOT_FOUND, ERROR_CODES.NOT_FOUND, msg),
  conflict: (msg: string) => new AppError(HttpStatus.CONFLICT, ERROR_CODES.CONFLICT, msg),
  validation: (msg: string, fieldErrors?: Record<string, string[]>) => new AppError(HttpStatus.BAD_REQUEST, ERROR_CODES.VALIDATION, msg, fieldErrors),
  csrf: () => new AppError(HttpStatus.FORBIDDEN, ERROR_CODES.CSRF, 'Güvenlik doğrulaması başarısız oldu. Sayfayı yenileyip tekrar deneyin.'),
  mfaRequired: () => new AppError(HttpStatus.UNAUTHORIZED, ERROR_CODES.MFA_REQUIRED, 'Doğrulama uygulamanızdaki 6 haneli kodu girin.'),
  mfaSetupRequired: () => new AppError(HttpStatus.FORBIDDEN, ERROR_CODES.MFA_SETUP_REQUIRED, 'Yönetim paneline erişmek için önce iki adımlı doğrulamayı etkinleştirin.'),
  locked: (minutes: number) => new AppError(HttpStatus.LOCKED, ERROR_CODES.ACCOUNT_LOCKED, `Çok fazla hatalı deneme yapıldı. Güvenliğiniz için hesabınız ${minutes} dakika kilitlendi.`),
  notConfigured: (what: string) => new AppError(HttpStatus.SERVICE_UNAVAILABLE, ERROR_CODES.NOT_CONFIGURED, `${what} henüz yapılandırılmadı.`),
};
