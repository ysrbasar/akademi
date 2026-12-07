// Testler ayrı veritabanında, hız sınırlama kapalı ve e-posta "dev" modunda çalışır.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://ozelders:ozelders_dev@localhost:5432/ozelders_test?schema=public';
process.env.JWT_ACCESS_SECRET = 'test-secret-test-secret-test-secret-0123456789';
process.env.DATA_ENCRYPTION_KEYS = `v1:${Buffer.alloc(32, 1).toString('base64')},v2:${Buffer.alloc(32, 2).toString('base64')}`;
process.env.DATA_ENCRYPTION_ACTIVE_KEY = 'v1';
process.env.APP_URL = 'http://localhost:3000';
process.env.API_PUBLIC_URL = 'http://localhost:4000';
process.env.EMAIL_PROVIDER = 'dev';
process.env.RATE_LIMIT_DISABLED = 'true';
process.env.COOKIE_SECURE = 'false';
