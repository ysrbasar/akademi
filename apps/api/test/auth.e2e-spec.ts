import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { PrismaService } from '../src/infrastructure/database/prisma.service';
import type { MailService } from '../src/infrastructure/mail/mail.service';
import { bootApp, cookieValue, newClient, registerParent, resetData, STRONG_PASSWORD, tokenFromOutbox, uniqueEmail } from './helpers';

let app: INestApplication;
let prisma: PrismaService;
let mail: MailService;

beforeAll(async () => {
  ({ app, prisma, mail } = await bootApp());
  await resetData(prisma);
});
afterAll(async () => app.close());

describe('Kayıt', () => {
  it('veli kaydı: HttpOnly çerezler, profil, rızalar ve audit kaydı oluşur', async () => {
    const c = await newClient(app);
    const email = uniqueEmail();
    const res = await c.post('/api/auth/register', { role: 'parent', firstName: 'Ayşe', lastName: 'Yılmaz', email: email.toUpperCase(), password: STRONG_PASSWORD, acceptTerms: true }).expect(201);
    expect(res.body.user.roles).toEqual(['parent']);
    expect(res.body.user.homePath).toBe('/panel/veli');
    expect(res.body.user.email).toBe(email);
    const cookies = (res.headers['set-cookie'] as unknown as string[]).join('\n');
    expect(cookies).toMatch(/odak_at=.*HttpOnly/);
    expect(cookies).toMatch(/odak_rt=.*Path=\/api\/auth.*HttpOnly.*SameSite=Strict/);
    expect(res.body.user).not.toHaveProperty('passwordHash');

    const user = await prisma.user.findUniqueOrThrow({ where: { email }, include: { parentProfile: true, consents: true } });
    expect(user.parentProfile).not.toBeNull();
    expect(user.consents.map((x) => x.type).sort()).toEqual(['kvkk_notice_ack', 'marketing_email', 'terms_of_use']);
    expect(await prisma.auditLog.count({ where: { action: 'auth.register', actorUserId: user.id } })).toBe(1);
    await c.get('/api/auth/me').expect(200);
  });

  it('aynı e-posta ile ikinci kayıt anlaşılır bir 409 döner', async () => {
    const { email } = await registerParent(app);
    const c = await newClient(app);
    const res = await c.post('/api/auth/register', { role: 'parent', firstName: 'Ali', lastName: 'Veli', email, password: STRONG_PASSWORD, acceptTerms: true }).expect(409);
    expect(res.body.message).toMatch(/zaten bir hesap var/);
  });

  it('öğrenci veya yönetici rolüyle kendi kendine kayıt olunamaz (rol yükseltme)', async () => {
    const c = await newClient(app);
    for (const role of ['student', 'admin', 'super_admin']) {
      const res = await c.post('/api/auth/register', { role, firstName: 'Ali', lastName: 'Veli', email: uniqueEmail(), password: STRONG_PASSWORD, acceptTerms: true }).expect(400);
      expect(res.body.fieldErrors.role).toBeDefined();
    }
  });

  it('zayıf parolayı alan bazında Türkçe hata ile reddeder', async () => {
    const c = await newClient(app);
    const res = await c.post('/api/auth/register', { role: 'parent', firstName: 'Ali', lastName: 'Veli', email: uniqueEmail(), password: 'kisa', acceptTerms: true }).expect(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.fieldErrors.password[0]).toMatch(/en az 10 karakter/);
  });
});

describe('CSRF', () => {
  it('CSRF tokenı olmadan değişiklik isteği reddedilir', async () => {
    const res = await request(app.getHttpServer()).post('/api/auth/login').send({ identifier: 'a@b.co', password: 'x' }).expect(403);
    expect(res.body.code).toBe('CSRF_INVALID');
  });
  it('yanlış Origin başlığı reddedilir', async () => {
    const c = await newClient(app);
    await c.agent.post('/api/auth/login').set('x-csrf-token', c.csrf).set('origin', 'https://kotu-site.example').send({ identifier: 'a@b.co', password: 'x' }).expect(403);
  });
  it('başlık ile çerez eşleşmezse reddedilir', async () => {
    const c = await newClient(app);
    await c.agent.post('/api/auth/login').set('x-csrf-token', 'x'.repeat(32)).set('origin', 'http://localhost:3000').send({ identifier: 'a@b.co', password: 'x' }).expect(403);
  });
});

describe('Giriş ve kilitleme', () => {
  it('hatalı parola ile var olmayan kullanıcı aynı genel mesajı alır (hesap keşfi engeli)', async () => {
    const { email } = await registerParent(app);
    const c = await newClient(app);
    const a = await c.post('/api/auth/login', { identifier: email, password: 'Yanlis-Parola-1' }).expect(400);
    const b = await c.post('/api/auth/login', { identifier: uniqueEmail(), password: 'Yanlis-Parola-1' }).expect(400);
    expect(a.body.message).toBe(b.body.message);
  });

  it('5 hatalı denemeden sonra hesap kilitlenir; doğru parola da kabul edilmez', async () => {
    const { email } = await registerParent(app);
    const c = await newClient(app);
    for (let i = 0; i < 4; i++) await c.post('/api/auth/login', { identifier: email, password: 'Yanlis-Parola-1' }).expect(400);
    const locked = await c.post('/api/auth/login', { identifier: email, password: 'Yanlis-Parola-1' }).expect(423);
    expect(locked.body.code).toBe('ACCOUNT_LOCKED');
    await c.post('/api/auth/login', { identifier: email, password: STRONG_PASSWORD }).expect(423);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(await prisma.auditLog.count({ where: { action: 'auth.account_locked', actorUserId: user.id } })).toBe(1);
  });

  it('askıya alınmış hesap giriş yapamaz ve mevcut oturumu geçersizleşir', async () => {
    const { client, email } = await registerParent(app);
    await prisma.user.update({ where: { email }, data: { status: 'suspended' } });
    await client.get('/api/auth/me').expect(401);
    const c = await newClient(app);
    await c.post('/api/auth/login', { identifier: email, password: STRONG_PASSWORD }).expect(403);
  });
});

describe('Oturum ve refresh token rotasyonu', () => {
  it('refresh yeni token üretir; eski token tekrar kullanılırsa tüm oturum iptal edilir', async () => {
    const { email } = await registerParent(app);
    const c = await newClient(app);
    const login = await c.post('/api/auth/login', { identifier: email, password: STRONG_PASSWORD }).expect(200);
    const rt1 = cookieValue(login, 'odak_rt')!;
    const r1 = await c.post('/api/auth/refresh').expect(200);
    const rt2 = cookieValue(r1, 'odak_rt')!;
    expect(rt2).not.toBe(rt1);

    // Tolerans süresini aşmak için kullanım zamanını geriye al (çalınmış token senaryosu).
    await prisma.refreshToken.updateMany({ where: { usedAt: { not: null } }, data: { usedAt: new Date(Date.now() - 60_000) } });
    const attacker = await newClient(app);
    const reuse = await attacker.agent.post('/api/auth/refresh').set('x-csrf-token', attacker.csrf).set('origin', 'http://localhost:3000').set('Cookie', `odak_rt=${rt1}; odak_csrf=${attacker.csrf}`).expect(401);
    expect(reuse.body.message).toMatch(/oturumunuz sonlandırıldı/);
    // Meşru kullanıcının yeni tokenı da artık geçersiz (aile iptal edildi).
    await c.post('/api/auth/refresh').expect(401);
    await c.get('/api/auth/me').expect(401);
  });

  it('çıkış oturumu sunucu tarafında iptal eder (çalınmış erişim tokenı tekrar kullanılamaz)', async () => {
    const { email } = await registerParent(app);
    const c = await newClient(app);
    const login = await c.post('/api/auth/login', { identifier: email, password: STRONG_PASSWORD }).expect(200);
    const at = cookieValue(login, 'odak_at')!;
    await request(app.getHttpServer()).get('/api/auth/me').set('Cookie', `odak_at=${at}`).expect(200);
    await c.post('/api/auth/logout').expect(200);
    // Süresi dolmamış erişim tokenı bile reddedilir: oturum DB'de iptal edildi.
    await request(app.getHttpServer()).get('/api/auth/me').set('Cookie', `odak_at=${at}`).expect(401);
  });

  it('cihaz listesi ve diğer oturumları kapatma', async () => {
    const { client, email } = await registerParent(app);
    const other = await newClient(app);
    await other.post('/api/auth/login', { identifier: email, password: STRONG_PASSWORD }).expect(200);
    const list = await client.get('/api/auth/sessions').expect(200);
    expect(list.body.items).toHaveLength(2);
    expect(list.body.items.filter((s: { current: boolean }) => s.current)).toHaveLength(1);
    await client.post('/api/auth/sessions/revoke-others').expect(200);
    await other.get('/api/auth/me').expect(401);
    await client.get('/api/auth/me').expect(200);
  });

  it('başka bir kullanıcının oturumu kapatılamaz', async () => {
    const a = await registerParent(app);
    const b = await registerParent(app);
    const bSessions = await b.client.get('/api/auth/sessions').expect(200);
    await a.client.delete(`/api/auth/sessions/${bSessions.body.items[0].id}`).expect(404);
    await b.client.get('/api/auth/me').expect(200);
  });
});

describe('E-posta doğrulama ve parola sıfırlama', () => {
  it('doğrulama bağlantısı bir kez kullanılabilir', async () => {
    const { client, email } = await registerParent(app);
    const token = tokenFromOutbox(mail, 'email_verification');
    await client.post('/api/auth/verify-email', { token }).expect(200);
    await client.post('/api/auth/verify-email', { token }).expect(400);
    const u = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(u.emailVerifiedAt).not.toBeNull();
  });

  it('parola sıfırlama: hesap yoksa da aynı yanıt; sıfırlama tüm oturumları kapatır', async () => {
    const { client, email } = await registerParent(app);
    const anon = await newClient(app);
    const a = await anon.post('/api/auth/forgot-password', { email }).expect(200);
    const b = await anon.post('/api/auth/forgot-password', { email: uniqueEmail() }).expect(200);
    expect(a.body.message).toBe(b.body.message);
    const token = tokenFromOutbox(mail, 'password_reset');
    await anon.post('/api/auth/reset-password', { token, password: 'Yeni-Guclu-Parola-9' }).expect(200);
    await client.get('/api/auth/me').expect(401);
    await anon.post('/api/auth/login', { identifier: email, password: STRONG_PASSWORD }).expect(400);
    await anon.post('/api/auth/login', { identifier: email, password: 'Yeni-Guclu-Parola-9' }).expect(200);
    await anon.post('/api/auth/reset-password', { token, password: 'Baska-Guclu-Parola-9' }).expect(400);
  });

  it('parola değişikliği diğer oturumları kapatır, mevcut oturumu korur', async () => {
    const { client, email } = await registerParent(app);
    const other = await newClient(app);
    await other.post('/api/auth/login', { identifier: email, password: STRONG_PASSWORD }).expect(200);
    await client.post('/api/auth/change-password', { currentPassword: 'yanlis', newPassword: 'Yeni-Guclu-Parola-9' }).expect(400);
    await client.post('/api/auth/change-password', { currentPassword: STRONG_PASSWORD, newPassword: 'Yeni-Guclu-Parola-9' }).expect(200);
    await other.get('/api/auth/me').expect(401);
    await client.get('/api/auth/me').expect(200);
  });
});

describe('Güvenlik başlıkları ve hata biçimi', () => {
  it('helmet başlıkları ve istek kimliği mevcut; x-powered-by yok', async () => {
    const res = await request(app.getHttpServer()).get('/api/health/live').expect(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-request-id']).toBeDefined();
  });
  it('bilinmeyen yol Türkçe 404 döner', async () => {
    const res = await request(app.getHttpServer()).get('/api/olmayan-yol').expect(404);
    expect(res.body.message).toMatch(/bulunamadı/);
    expect(res.body.requestId).toBeDefined();
  });
});
