import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { env, loadEnv } from './config/env';
import { AppModule } from './app.module';

export async function createApp(): Promise<NestExpressApplication> {
  loadEnv();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: env().NODE_ENV === 'test' ? ['error'] : ['log', 'warn', 'error'],
    bodyParser: true,
  });
  app.set('trust proxy', env().TRUST_PROXY);
  app.disable('x-powered-by');
  app.setGlobalPrefix('api');
  const common = {
    crossOriginResourcePolicy: { policy: 'same-site' as const },
    hsts: env().NODE_ENV === 'production' ? { maxAge: 31_536_000, includeSubDomains: true } : false,
  };
  // API yalnızca JSON döner → en sıkı CSP. Swagger arayüzü (yalnızca geliştirmede) helmet varsayılan CSP'si ile.
  const strict = helmet({ ...common, contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } } });
  const docs = helmet(common);
  app.use((req: { path: string }, res: unknown, next: () => void) => (req.path.startsWith('/api/docs') ? docs : strict)(req as never, res as never, next));
  app.use(cookieParser());
  app.useBodyParser('json', { limit: '256kb' });
  app.enableCors({ origin: [new URL(env().APP_URL).origin], credentials: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], allowedHeaders: ['content-type', 'x-csrf-token', 'x-request-id', 'idempotency-key'] });
  app.enableShutdownHooks();

  if (env().NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Odak API')
      .setDescription('Odak özel ders pazaryeri REST API. Kimlik doğrulama HttpOnly çerezlerle yapılır; değişiklik yapan isteklerde X-CSRF-Token başlığı gerekir.')
      .setVersion('0.1.0')
      .addCookieAuth('odak_at')
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document, { jsonDocumentUrl: 'api/docs/openapi.json' });
  }
  return app;
}
