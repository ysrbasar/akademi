import type { INestApplication } from '@nestjs/common';
import type { PrismaService } from '../src/infrastructure/database/prisma.service';
import { bootApp, newClient, registerParent, registerTeacher, resetData, STRONG_PASSWORD } from './helpers';

let app: INestApplication;
let prisma: PrismaService;

beforeAll(async () => {
  ({ app, prisma } = await bootApp());
  await resetData(prisma);
});
afterAll(async () => app.close());

const ECE = { firstName: 'Ece', birthDate: '2012-04-18', gradeLevel: 'ortaokul_8', examGoal: 'lgs' };

describe('Veli → öğrenci profilleri', () => {
  it('veli birden fazla öğrenci oluşturup listeleyebilir; rıza ve audit kaydı tutulur', async () => {
    const { client, user } = await registerParent(app);
    const a = await client.post('/api/parents/me/students', ECE).expect(201);
    await client.post('/api/parents/me/students', { firstName: 'Kerem', birthDate: '2008-09-02', gradeLevel: 'lise_12', examGoal: 'yks_ayt' }).expect(201);
    const list = await client.get('/api/parents/me/students').expect(200);
    expect(list.body.items.map((s: { firstName: string }) => s.firstName)).toEqual(['Ece', 'Kerem']);
    expect(a.body.age).toBeGreaterThan(10);
    expect(await prisma.userConsent.count({ where: { userId: user.id, studentId: a.body.id } })).toBe(1);
    expect(await prisma.auditLog.count({ where: { action: 'student.created', actorUserId: user.id } })).toBe(2);
  });

  it('IDOR: başka bir veli öğrenciyi göremez, düzenleyemez, silemez (404)', async () => {
    const owner = await registerParent(app);
    const intruder = await registerParent(app);
    const s = await owner.client.post('/api/parents/me/students', ECE).expect(201);
    await intruder.client.get(`/api/parents/me/students/${s.body.id}`).expect(404);
    await intruder.client.patch(`/api/parents/me/students/${s.body.id}`, { firstName: 'Hacker' }).expect(404);
    await intruder.client.delete(`/api/parents/me/students/${s.body.id}`).expect(404);
    await intruder.client.post(`/api/parents/me/students/${s.body.id}/login`, { username: 'saldirgan', password: STRONG_PASSWORD }).expect(404);
    expect((await intruder.client.get('/api/parents/me/students').expect(200)).body.items).toHaveLength(0);
    const fresh = await owner.client.get(`/api/parents/me/students/${s.body.id}`).expect(200);
    expect(fresh.body.firstName).toBe('Ece');
  });

  it('öğretmen veli uç noktalarına erişemez (403)', async () => {
    const { client } = await registerTeacher(app);
    await client.get('/api/parents/me/students').expect(403);
    await client.post('/api/parents/me/students', ECE).expect(403);
  });

  it('giriş yapmamış kullanıcı 401 alır', async () => {
    const c = await newClient(app);
    await c.get('/api/parents/me/students').expect(401);
  });

  it('gelecek tarihli doğum tarihi reddedilir', async () => {
    const { client } = await registerParent(app);
    await client.post('/api/parents/me/students', { ...ECE, birthDate: '2099-01-01' }).expect(400);
  });

  it('öğrenci giriş hesabı: kullanıcı adıyla giriş, yalnızca kendi verisi, veli kapatınca oturum düşer', async () => {
    const { client } = await registerParent(app);
    const s = await client.post('/api/parents/me/students', ECE).expect(201);
    const withLogin = await client.post(`/api/parents/me/students/${s.body.id}/login`, { username: 'ece.yilmaz', password: STRONG_PASSWORD }).expect(201);
    expect(withLogin.body.login).toEqual({ username: 'ece.yilmaz', active: true });
    await client.post(`/api/parents/me/students/${s.body.id}/login`, { username: 'ece.yilmaz2', password: STRONG_PASSWORD }).expect(409);

    const student = await newClient(app);
    const login = await student.post('/api/auth/login', { identifier: 'ECE.YILMAZ', password: STRONG_PASSWORD }).expect(200);
    expect(login.body.user.homePath).toBe('/panel/ogrenci');
    const me = await student.get('/api/students/me').expect(200);
    expect(me.body.firstName).toBe('Ece');
    expect(me.body).not.toHaveProperty('notes');
    await student.get('/api/parents/me/students').expect(403);
    await student.get('/api/teachers/me/profile').expect(403);
    // Öğrenci hesabı veli kontrolündedir: kendi ayarlarını ve parolasını değiştiremez.
    await student.patch('/api/users/me', { firstName: 'Başka' }).expect(403);
    await student.put('/api/users/me/preferences', { notifyEmail: false, notifyWhatsapp: false, notifySms: false }).expect(403);
    await student.post('/api/users/me/consents', { type: 'marketing_email', granted: true }).expect(403);
    await student.post('/api/auth/change-password', { currentPassword: STRONG_PASSWORD, newPassword: 'Yeni-Guclu-Parola-1' }).expect(403);

    await client.post(`/api/parents/me/students/${s.body.id}/login/disable`).expect(200);
    await student.get('/api/students/me').expect(401);
    await newClient(app).then((c) => c.post('/api/auth/login', { identifier: 'ece.yilmaz', password: STRONG_PASSWORD }).expect(403));
  });

  it('aynı kullanıcı adı ikinci kez alınamaz', async () => {
    const a = await registerParent(app);
    const b = await registerParent(app);
    const sa = await a.client.post('/api/parents/me/students', ECE).expect(201);
    const sb = await b.client.post('/api/parents/me/students', ECE).expect(201);
    await a.client.post(`/api/parents/me/students/${sa.body.id}/login`, { username: 'ortak.ad', password: STRONG_PASSWORD }).expect(201);
    const r = await b.client.post(`/api/parents/me/students/${sb.body.id}/login`, { username: 'ortak.ad', password: STRONG_PASSWORD }).expect(409);
    expect(r.body.message).toMatch(/kullanıcı adı alınmış/);
  });

  it('öğrenci silme yumuşak silmedir ve listeden kalkar', async () => {
    const { client } = await registerParent(app);
    const s = await client.post('/api/parents/me/students', ECE).expect(201);
    await client.delete(`/api/parents/me/students/${s.body.id}`).expect(200);
    await client.get(`/api/parents/me/students/${s.body.id}`).expect(404);
    expect(await prisma.studentProfile.count({ where: { id: s.body.id } })).toBe(1);
  });
});

describe('Onboarding (panel öğreticisi)', () => {
  it('rolüne uygun öğreticiyi kaydeder; başka rolün öğreticisine yazamaz', async () => {
    const { client } = await registerParent(app);
    const initial = await client.get('/api/onboarding').expect(200);
    expect(initial.body.items).toEqual([{ tourKey: 'parent', stepIndex: 0, status: 'not_started', completedSteps: [] }]);
    await client.put('/api/onboarding/parent', { stepIndex: 3, status: 'in_progress' }).expect(200);
    const done = await client.put('/api/onboarding/parent', { stepIndex: 9, status: 'completed' }).expect(200);
    expect(done.body.completedSteps).toHaveLength(10);
    await client.put('/api/onboarding/teacher', { stepIndex: 0, status: 'in_progress' }).expect(403);
    const restart = await client.put('/api/onboarding/parent', { stepIndex: 0, status: 'not_started' }).expect(200);
    expect(restart.body.completedSteps).toEqual([]);
  });
});

describe('Kullanıcı tercihleri ve rızalar', () => {
  it('telefon olmadan WhatsApp bildirimi açılamaz; rıza geçmişi eklemeli tutulur', async () => {
    const { client, user } = await registerParent(app);
    await client.put('/api/users/me/preferences', { notifyEmail: true, notifyWhatsapp: true, notifySms: false }).expect(400);
    await client.patch('/api/users/me', { phone: '0532 123 45 67' }).expect(200);
    await client.put('/api/users/me/preferences', { notifyEmail: true, notifyWhatsapp: true, notifySms: false }).expect(200);
    await client.post('/api/users/me/consents', { type: 'whatsapp_transactional', granted: true }).expect(201);
    const c = await client.post('/api/users/me/consents', { type: 'whatsapp_transactional', granted: false }).expect(201);
    expect(c.body.items.find((x: { type: string }) => x.type === 'whatsapp_transactional').granted).toBe(false);
    expect(await prisma.userConsent.count({ where: { userId: user.id, type: 'whatsapp_transactional' } })).toBe(2);
    await client.post('/api/users/me/consents', { type: 'terms_of_use', granted: false }).expect(400);
  });
});
