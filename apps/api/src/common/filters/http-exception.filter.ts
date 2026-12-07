import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Response } from 'express';
import { ERROR_CODES, type ApiErrorBody } from '@odak/shared';
import type { AppRequest } from '../request-context';
import { Prisma } from '../../generated/prisma/client';
import { isExclusionViolation } from '../../infrastructure/database/prisma-errors';

const STATUS_CODES: Record<number, string> = {
  400: ERROR_CODES.VALIDATION,
  401: ERROR_CODES.UNAUTHENTICATED,
  403: ERROR_CODES.FORBIDDEN,
  404: ERROR_CODES.NOT_FOUND,
  409: ERROR_CODES.CONFLICT,
  429: ERROR_CODES.RATE_LIMITED,
};

const DEFAULT_MESSAGES: Record<number, string> = {
  400: 'İstek geçersiz. Lütfen bilgileri kontrol edin.',
  401: 'Bu işlem için giriş yapmanız gerekiyor.',
  403: 'Bu işlem için yetkiniz yok.',
  404: 'Aradığınız sayfa veya kayıt bulunamadı.',
  409: 'Bu işlem mevcut bir kayıtla çakışıyor.',
  413: 'Gönderilen veri çok büyük.',
  429: 'Çok fazla istek gönderdiniz. Lütfen biraz bekleyip tekrar deneyin.',
};

/** Merkezi hata yönetimi: teknik ayrıntılar loglanır, kullanıcıya anlaşılır Türkçe mesaj döner. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Hata');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<AppRequest>();
    const body = this.toBody(exception);
    body.requestId = req.requestId;
    if (body.statusCode >= 500) {
      this.logger.error(`${req.method} ${req.path} → ${body.statusCode} [${req.requestId}] ${(exception as Error)?.stack ?? String(exception)}`);
    }
    res.status(body.statusCode).json(body);
  }

  private toBody(exception: unknown): ApiErrorBody {
    if (exception instanceof ThrottlerException) {
      return { statusCode: 429, code: ERROR_CODES.RATE_LIMITED, message: DEFAULT_MESSAGES[429]! };
    }
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const resp = exception.getResponse();
      const r = (typeof resp === 'object' && resp !== null ? resp : {}) as { code?: string; message?: unknown; fieldErrors?: Record<string, string[]> };
      const hasCustom = typeof r.code === 'string';
      const message = hasCustom && typeof r.message === 'string' ? r.message : (DEFAULT_MESSAGES[status] ?? 'İşlem tamamlanamadı.');
      return { statusCode: status, code: r.code ?? STATUS_CODES[status] ?? ERROR_CODES.INTERNAL, message, ...(r.fieldErrors ? { fieldErrors: r.fieldErrors } : {}) };
    }
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') return { statusCode: 409, code: ERROR_CODES.CONFLICT, message: 'Bu bilgilerle bir kayıt zaten mevcut.' };
      if (exception.code === 'P2025') return { statusCode: 404, code: ERROR_CODES.NOT_FOUND, message: DEFAULT_MESSAGES[404]! };
    }
    if (isExclusionViolation(exception)) {
      return { statusCode: 409, code: ERROR_CODES.CONFLICT, message: 'Seçtiğiniz saat artık uygun değil. Lütfen başka bir saat seçin.' };
    }
    return { statusCode: HttpStatus.INTERNAL_SERVER_ERROR, code: ERROR_CODES.INTERNAL, message: 'Beklenmeyen bir hata oluştu. Ekibimiz bilgilendirildi; lütfen biraz sonra tekrar deneyin.' };
  }
}
