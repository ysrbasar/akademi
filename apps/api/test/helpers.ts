import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp } from '../src/bootstrap';
import { PrismaService } from '../src/infrastructure/database/prisma.service';
import { MailService } from '../src/infrastructure/mail/mail.service';

export const ORIGIN = 'http://localhost:3000';
export const STRONG_PASSWORD = 'Guclu-Parola-2026';

export async function bootApp() {
  const app = await createApp();
  await app.init();
  return { app, prisma: app.get(PrismaService), mail: app.get(MailService) };
}

/** Kullanıcı rolündeki tabloları temizler (referans verileri korunur). */
export async function resetData(prisma: PrismaService) {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE audit_logs, reviews, booking_status_history, bookings, teacher_student_relations,
      student_guardians, user_consents, student_profiles, teacher_subjects, teacher_grade_levels, teacher_exam_goals,
      teacher_educations, teacher_documents, teacher_verifications, teacher_profiles, parent_profiles,
      onboarding_progress, refresh_tokens, user_sessions, auth_tokens, user_preferences, user_roles, users
    RESTART IDENTITY CASCADE`);
}

/** Çerezleri saklayan ve CSRF başlığını otomatik ekleyen istemci (tarayıcı gibi davranır). */
export class Client {
  readonly agent: ReturnType<typeof request.agent>;
  csrf = '';
  constructor(app: INestApplication) {
    this.agent = request.agent(app.getHttpServer());
  }
  async init() {
    const res = await this.agent.get('/api/auth/csrf').expect(200);
    this.csrf = res.body.csrfToken;
    return this;
  }
  get(url: string) {
    return this.agent.get(url);
  }
  private h<T extends request.Test>(t: T): T {
    return t.set('x-csrf-token', this.csrf).set('origin', ORIGIN) as T;
  }
  post(url: string, body?: object) {
    return this.h(this.agent.post(url)).send(body ?? {});
  }
  put(url: string, body?: object) {
    return this.h(this.agent.put(url)).send(body ?? {});
  }
  patch(url: string, body?: object) {
    return this.h(this.agent.patch(url)).send(body ?? {});
  }
  delete(url: string) {
    return this.h(this.agent.delete(url));
  }
}

export async function newClient(app: INestApplication) {
  return new Client(app).init();
}

let counter = 0;
export function uniqueEmail(prefix = 'kullanici') {
  counter++;
  return `${prefix}${Date.now()}${counter}@test.odak.local`;
}

export async function registerParent(app: INestApplication, email = uniqueEmail('veli')) {
  const c = await newClient(app);
  const res = await c.post('/api/auth/register', { role: 'parent', firstName: 'Ayşe', lastName: 'Yılmaz', email, password: STRONG_PASSWORD, acceptTerms: true });
  if (res.status !== 201) throw new Error(`Kayıt başarısız: ${res.status} ${JSON.stringify(res.body)}`);
  return { client: c, email, user: res.body.user };
}

export async function registerTeacher(app: INestApplication, email = uniqueEmail('ogretmen')) {
  const c = await newClient(app);
  const res = await c.post('/api/auth/register', { role: 'teacher', firstName: 'Mehmet', lastName: 'Öztürk', email, password: STRONG_PASSWORD, acceptTerms: true });
  if (res.status !== 201) throw new Error(`Kayıt başarısız: ${res.status} ${JSON.stringify(res.body)}`);
  return { client: c, email, user: res.body.user };
}

export function cookieValue(res: request.Response, name: string): string | undefined {
  const raw = res.headers['set-cookie'] as unknown as string[] | undefined;
  const c = raw?.find((x) => x.startsWith(`${name}=`));
  return c?.split(';')[0]?.slice(name.length + 1);
}

export function tokenFromOutbox(mail: MailService, template: string): string {
  const msg = mail.outbox().find((m) => m.template === template);
  const m = msg?.text.match(/token=([A-Za-z0-9_\-%]+)/);
  if (!m) throw new Error(`${template} e-postası bulunamadı`);
  return decodeURIComponent(m[1]!);
}
