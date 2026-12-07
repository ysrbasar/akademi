import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Response } from 'express';
import type { AppRequest } from '../request-context';

/** Her isteğe izlenebilir kimlik verir ve PII içermeyen erişim logu yazar. */
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: AppRequest, res: Response, next: NextFunction): void {
    const incoming = req.header('x-request-id');
    req.requestId = incoming && /^[A-Za-z0-9-]{8,64}$/.test(incoming) ? incoming : randomUUID();
    res.setHeader('x-request-id', req.requestId);
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      if (process.env.NODE_ENV === 'test') return;
      const ms = Number(process.hrtime.bigint() - start) / 1e6;
      // Sorgu dizesi loglanmaz (token/kişisel veri içerebilir).
      this.logger.log(`${req.method} ${req.path} ${res.statusCode} ${ms.toFixed(1)}ms [${req.requestId}]`);
    });
    next();
  }
}
