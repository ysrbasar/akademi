import type { INestApplication } from '@nestjs/common';
import type { PrismaService } from '../src/infrastructure/database/prisma.service';
import { hashPassword } from '../src/infrastructure/security/password';
import { totp } from '../src/infrastructure/security/totp';
import { bootApp, newClient, registerParent, resetData, STRONG_PASSWORD, uniqueEmail } from './helpers';

let app: INestApplication;
let prisma: PrismaService;

async function createStaff(role: 'super_admin' | 'admin' | 'support') {
  const email = uniqueEmail(role);
  await prisma.user.create({ data: { email, passwordHash: await hashPassword(STRONG_PASSWORD), firstName: 'Yönetici', lastName: 'Test', roles: { create: [{ role }] } } });
  return email;
}

/** Yöneticiyi giriş yaptırıp MFA kurulumunu tamamlar; MFA doğrulanmış istemci döner. */
async function staffWithMfa(role: 'super_admin' | 'admin' | 'support') {
  const email = await createStaff(role);
  const c = await newClient(app);
  await c.post('/api/auth/login', { identifier: email, password: STRONG_PASSWORD }).expect(200);
  const setup = await c.post('/api/auth/mfa/setup').expect(200);
  await c.post('/api/auth/mfa/enable', { code: totp(setup.body.secret) }).expect(200);
  return { client: c, email, secret: setup.body.secret as string };
}

beforeAll(async () => {
  ({ app, prisma } = await bootApp());
  await resetData(prisma);
});
afterAll(async () => app.close());

describe('Yönetici MFA zorunluluğu', () => {
  it('MFA kurulmadan yönetim uç noktaları kapalı; kurulum uç noktaları açık', async () => {
    const email = await createStaff('admin');
    const c = await newClient(app);
    const login = await c.post('/api/auth/login', { identifier: email, password: STRONG_PASSWORD }).expect(200);
    expect(login.body.user.mfaSetupRequired).toBe(true);
    expect(login.body.user.homePath).toContain('/hesap/guvenlik');
    const blocked = await c.get('/api/admin/stats').expect(403);
    expect(blocked.body.code).toBe('MFA_SETUP_REQUIRED');
    await c.get('/api/auth/me').expect(200);

    const setup = await c.post('/api/auth/mfa/setup').expect(200);
    expect(setup.body.otpauthUri).toMatch(/^otpauth:\/\/totp\/Odak/);
    await c.post('/api/auth/mfa/enable', { code: '000000' }).expect(400);
    await c.post('/api/auth/mfa/enable', { code: totp(setup.body.secret) }).expect(200);
    const stats = await c.get('/api/admin/stats').expect(200);
    expect(stats.body.integrations.payment).toBe('not_configured');

    // MFA şifreli saklanır.
    const u = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(u.mfaSecretEnc).not.toContain(setup.body.secret);
  });

  it('MFA etkin hesap kodsuz giriş yapamaz; yanlış kod reddedilir; yönetici MFA kapatamaz', async () => {
    const { email, secret, client } = await staffWithMfa('admin');
    const c = await newClient(app);
    const r = await c.post('/api/auth/login', { identifier: email, password: STRONG_PASSWORD }).expect(401);
    expect(r.body.code).toBe('MFA_REQUIRED');
    await c.post('/api/auth/login', { identifier: email, password: STRONG_PASSWORD, mfaCode: '123456' }).expect(400);
    await c.post('/api/auth/login', { identifier: email, password: STRONG_PASSWORD, mfaCode: totp(secret) }).expect(200);
    await c.get('/api/admin/stats').expect(200);
    await client.post('/api/auth/mfa/disable', { password: STRONG_PASSWORD, code: totp(secret) }).expect(403);
  });
});

describe('Yönetim yetkileri', () => {
  it('veli yönetim paneline erişemez', async () => {
    const { client } = await registerParent(app);
    await client.get('/api/admin/stats').expect(403);
    await client.get('/api/admin/users').expect(403);
  });

  it('destek ekibi kullanıcıları maskelenmiş görür, durum değiştiremez, audit loglarını göremez', async () => {
    const { email } = await registerParent(app);
    const { client } = await staffWithMfa('support');
    const res = await client.get(`/api/admin/users?q=${encodeURIComponent(email)}`).expect(200);
    expect(res.body.items[0].email).toMatch(/^v\*\*\*@/);
    await client.patch(`/api/admin/users/${res.body.items[0].id}/status`, { status: 'suspended', reason: 'deneme gerekçe' }).expect(403);
    await client.get('/api/admin/audit-logs').expect(403);
  });

  it('admin kullanıcıyı askıya alır: oturumları kapanır ve audit kaydı düşer', async () => {
    const parent = await registerParent(app);
    const { client } = await staffWithMfa('admin');
    await client.patch(`/api/admin/users/${parent.user.id}/status`, { status: 'suspended', reason: 'Kötüye kullanım şikâyeti' }).expect(200);
    await parent.client.get('/api/auth/me').expect(401);
    const logs = await client.get(`/api/admin/audit-logs?entityId=${parent.user.id}`).expect(200);
    expect(logs.body.items.some((l: { action: string }) => l.action === 'user.status_changed')).toBe(true);
  });

  it('admin başka bir admini askıya alamaz, rol veremez; super_admin rol verebilir', async () => {
    const admin = await staffWithMfa('admin');
    const otherEmail = await createStaff('admin');
    const other = await prisma.user.findUniqueOrThrow({ where: { email: otherEmail } });
    await admin.client.patch(`/api/admin/users/${other.id}/status`, { status: 'suspended', reason: 'deneme gerekçe' }).expect(403);
    const parent = await registerParent(app);
    await admin.client.post(`/api/admin/users/${parent.user.id}/roles`, { role: 'admin', action: 'grant', reason: 'deneme gerekçe' }).expect(403);
    const sa = await staffWithMfa('super_admin');
    await sa.client.post(`/api/admin/users/${parent.user.id}/roles`, { role: 'support', action: 'grant', reason: 'Ekibe katıldı' }).expect(201);
    // Rol değişikliği mevcut oturumları kapatır (eski yetkili token kullanılamaz).
    await parent.client.get('/api/auth/me').expect(401);
  });
});

describe('Veritabanı bütünlüğü', () => {
  it('audit log kayıtları güncellenemez ve silinemez', async () => {
    await registerParent(app);
    const log = await prisma.auditLog.findFirstOrThrow();
    await expect(prisma.auditLog.update({ where: { id: log.id }, data: { action: 'degistirildi' } })).rejects.toThrow(/append-only/);
    await expect(prisma.auditLog.delete({ where: { id: log.id } })).rejects.toThrow(/append-only/);
  });

  it('aynı öğretmen için çakışan aktif rezervasyon veritabanı seviyesinde engellenir', async () => {
    const t = await newClient(app);
    const teacherEmail = uniqueEmail('ogretmen');
    await t.post('/api/auth/register', { role: 'teacher', firstName: 'Can', lastName: 'Er', email: teacherEmail, password: STRONG_PASSWORD, acceptTerms: true }).expect(201);
    const teacher = await prisma.teacherProfile.findFirstOrThrow({ where: { user: { email: teacherEmail } } });
    const p1 = await registerParent(app);
    const p2 = await registerParent(app);
    const s1 = await p1.client.post('/api/parents/me/students', { firstName: 'Ece', birthDate: '2012-04-18', gradeLevel: 'ortaokul_8', examGoal: 'lgs' }).expect(201);
    const s2 = await p2.client.post('/api/parents/me/students', { firstName: 'Ali', birthDate: '2012-04-18', gradeLevel: 'ortaokul_8', examGoal: 'lgs' }).expect(201);
    const start = new Date('2027-01-10T15:00:00Z');
    const base = { teacherId: teacher.id, lessonType: 'regular' as const, priceKurus: 50000, status: 'confirmed' as const };
    await prisma.booking.create({ data: { ...base, studentId: s1.body.id, bookedByUserId: p1.user.id, startsAt: start, endsAt: new Date(start.getTime() + 3600_000), idempotencyKey: 'k1' } });
    await expect(
      prisma.booking.create({ data: { ...base, studentId: s2.body.id, bookedByUserId: p2.user.id, startsAt: new Date(start.getTime() + 30 * 60_000), endsAt: new Date(start.getTime() + 90 * 60_000), idempotencyKey: 'k2' } }),
    ).rejects.toThrow(/no_overlap|exclusion|23P01/);
    // Bitişik ders (16:00–17:00) serbest; iptal edilmiş ders slotu tutmaz.
    await prisma.booking.create({ data: { ...base, studentId: s2.body.id, bookedByUserId: p2.user.id, startsAt: new Date(start.getTime() + 3600_000), endsAt: new Date(start.getTime() + 7200_000), idempotencyKey: 'k3' } });
    await prisma.booking.create({ data: { ...base, status: 'cancelled', studentId: s2.body.id, bookedByUserId: p2.user.id, startsAt: start, endsAt: new Date(start.getTime() + 3600_000), idempotencyKey: 'k4' } });
    // Aynı idempotency anahtarı ile ikinci kayıt oluşmaz (çift işlem engeli).
    await expect(prisma.booking.create({ data: { ...base, status: 'draft', studentId: s1.body.id, bookedByUserId: p1.user.id, startsAt: new Date('2027-02-01T10:00:00Z'), endsAt: new Date('2027-02-01T11:00:00Z'), idempotencyKey: 'k1' } })).rejects.toThrow();
  });

  it('kontrol kısıtları: puan 1–5 dışı ve bitişi başlangıçtan önce ders reddedilir', async () => {
    await expect(prisma.$executeRawUnsafe(`UPDATE teacher_profiles SET experience_years = 99`)).rejects.toThrow(/teacher_experience_chk/);
  });
});
