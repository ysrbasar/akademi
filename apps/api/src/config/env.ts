import { z } from 'zod';

/**
 * Ortam değişkenleri uygulama açılışında doğrulanır. Eksik veya hatalı değerde uygulama
 * başlamaz. Gerçek değerler asla koda yazılmaz; bkz. .env.example
 */
const bool = z
  .enum(['true', 'false', '1', '0'])
  .transform((v) => v === 'true' || v === '1');

const encryptionKeys = z
  .string()
  .min(1)
  .transform((raw, ctx) => {
    const map = new Map<string, Buffer>();
    for (const part of raw.split(',').map((p) => p.trim()).filter(Boolean)) {
      const idx = part.indexOf(':');
      const id = part.slice(0, idx);
      const key = Buffer.from(part.slice(idx + 1), 'base64');
      if (idx < 1 || !/^[a-z0-9]{1,8}$/.test(id) || key.length !== 32) {
        ctx.addIssue({ code: 'custom', message: 'DATA_ENCRYPTION_KEYS biçimi "v1:<32 bayt base64>,v2:..." olmalıdır.' });
        return z.NEVER;
      }
      map.set(id, key);
    }
    return map;
  });

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().default(4000),
    APP_URL: z.url().default('http://localhost:3000'),
    API_PUBLIC_URL: z.url().default('http://localhost:4000'),
    TRUST_PROXY: z.coerce.number().int().min(0).default(1),
    DATABASE_URL: z.string().startsWith('postgres'),
    REDIS_URL: z.string().optional(),

    JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET en az 32 karakter olmalı.'),
    ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
    COOKIE_SECURE: bool.default(false),
    COOKIE_DOMAIN: z.string().optional(),

    DATA_ENCRYPTION_KEYS: encryptionKeys,
    DATA_ENCRYPTION_ACTIVE_KEY: z.string().default('v1'),

    LOGIN_MAX_FAILED_ATTEMPTS: z.coerce.number().int().min(3).max(20).default(5),
    LOGIN_LOCK_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
    RATE_LIMIT_DISABLED: bool.default(false),

    EMAIL_PROVIDER: z.enum(['dev', 'smtp']).default('dev'),
    EMAIL_FROM: z.string().default('Odak <bildirim@odak.local>'),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().int().optional(),
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),

    // Entegrasyonlar (Faz 5) — boşsa ilgili özellik "yapılandırılmadı" durumunda kalır.
    ZOOM_ACCOUNT_ID: z.string().optional(),
    ZOOM_CLIENT_ID: z.string().optional(),
    ZOOM_CLIENT_SECRET: z.string().optional(),
    ZOOM_WEBHOOK_SECRET_TOKEN: z.string().optional(),
    WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
    WHATSAPP_ACCESS_TOKEN: z.string().optional(),
    WHATSAPP_APP_SECRET: z.string().optional(),
    WHATSAPP_WEBHOOK_VERIFY_TOKEN: z.string().optional(),
    PAYMENT_PROVIDER: z.string().default('none'),

    SEED_ADMIN_EMAIL: z.string().optional(),
    SEED_ADMIN_PASSWORD: z.string().optional(),
    SEED_DEMO: bool.default(false),
  })
  .superRefine((env, ctx) => {
    if (!env.DATA_ENCRYPTION_KEYS.has(env.DATA_ENCRYPTION_ACTIVE_KEY)) {
      ctx.addIssue({ code: 'custom', path: ['DATA_ENCRYPTION_ACTIVE_KEY'], message: 'Aktif anahtar DATA_ENCRYPTION_KEYS içinde bulunmalı.' });
    }
    if (env.NODE_ENV === 'production') {
      if (!env.COOKIE_SECURE) ctx.addIssue({ code: 'custom', path: ['COOKIE_SECURE'], message: 'Üretimde COOKIE_SECURE=true olmalı.' });
      if (env.EMAIL_PROVIDER === 'dev') ctx.addIssue({ code: 'custom', path: ['EMAIL_PROVIDER'], message: 'Üretimde gerçek e-posta sağlayıcısı (smtp) gerekir.' });
      if (env.RATE_LIMIT_DISABLED) ctx.addIssue({ code: 'custom', path: ['RATE_LIMIT_DISABLED'], message: 'Üretimde hız sınırlama kapatılamaz.' });
    }
    if (env.EMAIL_PROVIDER === 'smtp' && !env.SMTP_HOST) {
      ctx.addIssue({ code: 'custom', path: ['SMTP_HOST'], message: 'EMAIL_PROVIDER=smtp için SMTP_HOST gerekli.' });
    }
  });

export type Env = z.infer<typeof envSchema>;

let cached: Env | undefined;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  • ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Ortam değişkenleri geçersiz:\n${lines}`);
  }
  cached = parsed.data;
  return cached;
}

export function env(): Env {
  return cached ?? loadEnv();
}

/** Testlerde ortamı yeniden yüklemek için. */
export function resetEnvCache(): void {
  cached = undefined;
}

export const ENV = Symbol('ENV');
