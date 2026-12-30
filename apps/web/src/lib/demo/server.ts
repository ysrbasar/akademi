/**
 * DEMO MODU — tarayıcı içi sahte API.
 *
 * Yalnızca NEXT_PUBLIC_DEMO_MODE=1 ile derlenen tanıtım sürümünde kullanılır. Gerçek sunucu, veritabanı,
 * e-posta, ödeme veya başka bir entegrasyon YOKTUR: tüm veriler bu tarayıcının localStorage alanında tutulur,
 * başka cihazlara/kişilere görünmez ve "Demoyu sıfırla" ile silinir.
 *
 * Yanıt biçimleri gerçek API'den (apps/api) alınmış yanıtlarla birebir aynıdır; doğrulama için aynı
 * @odak/shared zod şemaları kullanılır. Güvenlik kontrolleri (rol, sahiplik) burada yalnızca arayüzün
 * gerçekçi davranması için taklit edilir; gerçek güvenlik sınırı API'dedir.
 */
import {
  changePasswordSchema,
  EXAM_GOALS,
  GRADE_LEVEL_LABELS,
  homePathForRoles,
  isStaff,
  loginSchema,
  mfaCodeSchema,
  personNameSchema,
  registerSchema,
  studentLoginSetupSchema,
  studentProfileSchema,
  studentProfileUpdateSchema,
  teacherBasicProfileSchema,
  teacherSearchSchema,
  trMobileSchema,
  passwordSchema,
  onboardingProgressSchema,
  type Role,
} from '@odak/shared';
import { z } from 'zod';
import seedJson from './seed.json';

import { DEMO_PASSWORD } from './accounts';
import { lessonStats, registerLessonRoutes, type LessonState } from './lessons';

const STORAGE_KEY = 'odak-demo-v1';

type Seed = typeof seedJson;
type SeedUser = Seed['users'][number];
type TeacherProfile = Omit<Seed['teacherProfiles'][keyof Seed['teacherProfiles']], 'district'> & { district: string | null };
type StudentRow = Seed['students'][number];

interface DemoUser extends Omit<SeedUser, 'roles' | 'phoneE164' | 'lastLoginAt' | 'username' | 'email'> {
  roles: Role[];
  phoneE164: string | null;
  lastLoginAt: string | null;
  username: string | null;
  email: string | null;
  passwordHash: string;
  prefs: { notifyEmail: boolean; notifyWhatsapp: boolean; notifySms: boolean };
  consents: { type: string; granted: boolean; version: string; updatedAt: string }[];
  onboarding: { tourKey: string; stepIndex: number; status: string; completedSteps: number[] }[];
  failedLogins: number;
}
interface DemoSession {
  id: string;
  userId: string;
  deviceLabel: string;
  createdAt: string;
  lastSeenAt: string;
  mfaVerified: boolean;
}
interface AuditRow {
  id: string;
  actorUserId: string | null;
  actorRoles: string[];
  action: string;
  entityType: string;
  entityId: string | null;
  ipMasked: string;
  userAgent: string;
  requestId: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}
interface State {
  version: 1;
  users: DemoUser[];
  teacherProfiles: Record<string, TeacherProfile>;
  students: StudentRow[];
  sessions: DemoSession[];
  currentSessionId: string | null;
  audit: AuditRow[];
  auditSeq: number;
  pendingMfaSecret: Record<string, string>;
  lessons?: LessonState;
}

// ───────────────────────── yardımcılar ─────────────────────────

class HttpErr extends Error {
  constructor(public status: number, public code: string, message: string, public fieldErrors?: Record<string, string[]>) {
    super(message);
  }
}
const E = {
  validation: (m = 'Lütfen işaretli alanları kontrol edin.', f?: Record<string, string[]>) => new HttpErr(400, 'VALIDATION_ERROR', m, f),
  unauth: (m = 'Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.') => new HttpErr(401, 'UNAUTHENTICATED', m),
  forbidden: (m = 'Bu işlem için yetkiniz yok.') => new HttpErr(403, 'FORBIDDEN', m),
  notFound: (m = 'Aradığınız sayfa veya kayıt bulunamadı.') => new HttpErr(404, 'NOT_FOUND', m),
  conflict: (m: string) => new HttpErr(409, 'CONFLICT', m),
};

function parse<S extends z.ZodType>(schema: S, value: unknown): z.infer<S> {
  const r = schema.safeParse(value);
  if (r.success) return r.data;
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of r.error.issues) (fieldErrors[issue.path.join('.') || '_'] ??= []).push(issue.message);
  throw E.validation(undefined, fieldErrors);
}

const now = () => new Date().toISOString();
const uuid = () => crypto.randomUUID();

/** Demo parolaları da düz metin saklanmaz (kullanıcı gerçek bir parola yazmış olabilir). */
async function hash(pw: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`odak-demo:${pw}`));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

function deviceLabel(): string {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Tarayıcı';
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Bilinmeyen sistem';
  return `${browser} · ${os}`;
}

function ageOf(birthDate: string): number {
  const b = new Date(`${birthDate}T00:00:00Z`);
  const n = new Date();
  let age = n.getUTCFullYear() - b.getUTCFullYear();
  if (n.getUTCMonth() < b.getUTCMonth() || (n.getUTCMonth() === b.getUTCMonth() && n.getUTCDate() < b.getUTCDate())) age--;
  return age;
}

// ───────────────────────── durum (localStorage) ─────────────────────────

let cache: State | null = null;

async function freshState(): Promise<State> {
  const pw = await hash(DEMO_PASSWORD);
  const t = now();
  const users: DemoUser[] = seedJson.users.map((u) => ({
    ...u,
    roles: u.roles as Role[],
    passwordHash: pw,
    prefs: { notifyEmail: true, notifyWhatsapp: false, notifySms: false },
    consents: u.roles.includes('student')
      ? []
      : [
          { type: 'terms_of_use', granted: true, version: 'demo', updatedAt: u.createdAt },
          { type: 'kvkk_notice_ack', granted: true, version: 'demo', updatedAt: u.createdAt },
        ],
    onboarding: [],
    failedLogins: 0,
  }));
  const state: State = {
    version: 1,
    users,
    teacherProfiles: structuredClone(seedJson.teacherProfiles) as Record<string, TeacherProfile>,
    students: structuredClone(seedJson.students),
    sessions: [],
    currentSessionId: null,
    audit: [],
    auditSeq: 0,
    pendingMfaSecret: {},
  };
  for (const u of users) audit(state, null, 'user.created', 'user', u.id, { kaynak: 'demo verisi' }, u.createdAt);
  void t;
  return state;
}

async function load(): Promise<State> {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const s = JSON.parse(raw) as State;
      if (s.version === 1) return (cache = s);
    }
  } catch {
    /* bozuk kayıt: sıfırdan başla */
  }
  cache = await freshState();
  save(cache);
  return cache;
}
function save(s: State) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* depolama dolu/kapalı: bellekte devam */
  }
}

export function resetDemo() {
  cache = null;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* yok say */
  }
}

function audit(s: State, actor: DemoUser | null, action: string, entityType: string, entityId: string | null, metadata: Record<string, unknown> = {}, at = now()) {
  s.auditSeq += 1;
  s.audit.unshift({
    id: String(s.auditSeq),
    actorUserId: actor?.id ?? null,
    actorRoles: actor?.roles ?? [],
    action,
    entityType,
    entityId,
    ipMasked: '— (demo)',
    userAgent: deviceLabel(),
    requestId: uuid(),
    metadata,
    createdAt: at,
  });
  if (s.audit.length > 500) s.audit.length = 500;
}

// ───────────────────────── oturum ─────────────────────────

function sessionUser(s: State): { user: DemoUser; session: DemoSession } | null {
  const session = s.sessions.find((x) => x.id === s.currentSessionId);
  if (!session) return null;
  const user = s.users.find((u) => u.id === session.userId);
  if (!user || user.status !== 'active') return null;
  return { user, session };
}

function toSessionUser(u: DemoUser, session: DemoSession) {
  const staff = isStaff(u.roles);
  return {
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName,
    email: u.email,
    username: u.username,
    emailVerified: !!u.emailVerifiedAt,
    roles: u.roles,
    mfaEnabled: u.mfaEnabled,
    mfaVerified: session.mfaVerified,
    mfaSetupRequired: staff && !u.mfaEnabled,
    homePath: homePathForRoles(u.roles),
  };
}

function startSession(s: State, u: DemoUser, mfaVerified: boolean): DemoSession {
  const session: DemoSession = { id: uuid(), userId: u.id, deviceLabel: deviceLabel(), createdAt: now(), lastSeenAt: now(), mfaVerified };
  s.sessions.push(session);
  s.currentSessionId = session.id;
  u.lastLoginAt = now();
  return session;
}

// ───────────────────────── yönlendirme ─────────────────────────

type Ctx = { s: State; method: string; path: string; query: URLSearchParams; body: Record<string, unknown> };
type Handler = (c: Ctx, params: string[]) => Promise<unknown> | unknown;
const routes: [string, RegExp, Handler][] = [];
const on = (method: string, pattern: string, h: Handler) =>
  routes.push([method, new RegExp(`^${pattern.replace(/:[a-zA-Z]+/g, '([^/]+)')}$`), h]);

function requireUser(c: Ctx, opts: { allowWithoutMfa?: boolean } = {}) {
  const su = sessionUser(c.s);
  if (!su) throw E.unauth();
  if (!opts.allowWithoutMfa && isStaff(su.user.roles) && !su.user.mfaEnabled)
    throw new HttpErr(403, 'MFA_SETUP_REQUIRED', 'Yönetim paneline erişmek için önce iki adımlı doğrulamayı etkinleştirin.');
  return su;
}
function requireRole(c: Ctx, roles: Role[]) {
  const su = requireUser(c);
  if (!su.user.roles.some((r) => roles.includes(r))) throw E.forbidden();
  return su;
}
function assertNotStudentOnly(u: DemoUser) {
  if (u.roles.every((r) => r === 'student')) throw E.forbidden('Öğrenci hesabının ayarlarını yalnızca veli değiştirebilir.');
}

// --- auth ---
on('GET', '/auth/csrf', () => ({ csrfToken: 'demo' }));
on('POST', '/auth/refresh', () => {
  throw E.unauth();
});
on('GET', '/auth/me', (c) => {
  const { user, session } = requireUser(c, { allowWithoutMfa: true });
  session.lastSeenAt = now();
  return { user: toSessionUser(user, session) };
});

on('POST', '/auth/login', async (c) => {
  const input = parse(loginSchema, c.body);
  const id = input.identifier.trim().toLowerCase();
  const u = c.s.users.find((x) => x.email === id || x.username === id);
  const bad = new HttpErr(401, 'UNAUTHENTICATED', 'E-posta/kullanıcı adı veya parola hatalı.');
  if (!u) throw bad;
  if (u.status !== 'active') throw E.forbidden('Hesabınız askıya alınmış. Destek ekibiyle iletişime geçin.');
  if (u.failedLogins >= 5) throw new HttpErr(423, 'ACCOUNT_LOCKED', 'Çok sayıda hatalı deneme yapıldı. Demo modunda "Demoyu sıfırla" ile kilidi açabilirsiniz.');
  if ((await hash(input.password)) !== u.passwordHash) {
    u.failedLogins += 1;
    audit(c.s, u, 'auth.login_failed', 'user', u.id);
    throw bad;
  }
  if (u.mfaEnabled) {
    if (!input.mfaCode) throw new HttpErr(401, 'MFA_REQUIRED', 'Doğrulama uygulamanızdaki 6 haneli kodu girin.');
    // Demo: gerçek TOTP anahtarı yok; herhangi bir 6 haneli kod kabul edilir (giriş ekranında belirtilir).
  }
  u.failedLogins = 0;
  const session = startSession(c.s, u, u.mfaEnabled);
  audit(c.s, u, 'auth.login', 'user', u.id, u.mfaEnabled ? { mfa: '[gizlendi]' } : {});
  return { user: toSessionUser(u, session) };
});

on('POST', '/auth/register', async (c) => {
  const input = parse(registerSchema, c.body);
  if (c.s.users.some((u) => u.email === input.email)) throw E.conflict('Bu e-posta adresiyle kayıtlı bir hesap var. Giriş yapmayı deneyin.');
  const t = now();
  const u: DemoUser = {
    id: uuid(),
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email,
    username: null,
    phoneE164: input.phone ?? null,
    roles: [input.role],
    status: 'active',
    emailVerifiedAt: null,
    mfaEnabled: false,
    createdAt: t,
    lastLoginAt: null,
    passwordHash: await hash(input.password),
    prefs: { notifyEmail: true, notifyWhatsapp: false, notifySms: false },
    consents: [
      { type: 'terms_of_use', granted: true, version: 'demo', updatedAt: t },
      { type: 'kvkk_notice_ack', granted: true, version: 'demo', updatedAt: t },
      ...(input.marketingConsent ? [{ type: 'marketing', granted: true, version: 'demo', updatedAt: t }] : []),
    ],
    onboarding: [],
    failedLogins: 0,
  };
  c.s.users.push(u);
  if (input.role === 'teacher') {
    const slug = `${input.firstName}-${input.lastName}`
      .toLocaleLowerCase('tr')
      .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    c.s.teacherProfiles[u.id] = {
      id: uuid(),
      slug: `${slug}-${Math.random().toString(16).slice(2, 6)}`,
      displayName: `${input.firstName} ${input.lastName[0]}.`,
      headline: null as unknown as string,
      bio: null as unknown as string,
      teachingStyle: null as unknown as string,
      experienceYears: 0,
      city: null as unknown as string,
      district: null,
      offersOnline: true,
      offersInPerson: false,
      hourlyRateKurus: 0,
      isPublished: false,
      subjects: [],
      gradeLevels: [],
      examGoals: [],
      completeness: { percent: 10, missing: ['Başlık', 'Tanıtım yazısı', 'Ders ücreti', 'Dersler', 'Profil fotoğrafı', 'Tanıtım videosu'] },
      verification: [
        { step: 'email', status: 'not_started', note: null },
        { step: 'phone', status: 'not_started', note: null },
        { step: 'identity', status: 'not_started', note: null },
        { step: 'education', status: 'not_started', note: null },
        { step: 'additional', status: 'not_started', note: null },
        { step: 'admin_approval', status: 'not_started', note: null },
      ],
      badges: { identityVerified: false, educationVerified: false, experienceReviewed: false },
      stats: { ratingAvg: null as unknown as number, ratingCount: 0, completedLessons: 0, profileViews: 0 },
    };
  }
  const session = startSession(c.s, u, false);
  audit(c.s, u, 'auth.register', 'user', u.id, { role: input.role });
  return { user: toSessionUser(u, session) };
});

on('POST', '/auth/logout', (c) => {
  const su = sessionUser(c.s);
  c.s.sessions = c.s.sessions.filter((x) => x.id !== c.s.currentSessionId);
  c.s.currentSessionId = null;
  if (su) audit(c.s, su.user, 'auth.logout', 'user', su.user.id);
  return { ok: true };
});

on('POST', '/auth/verify-email', (c) => {
  // Demo: e-posta gönderilmediği için bağlantı da yoktur; açık oturum varsa doğrulanmış sayılır.
  const su = sessionUser(c.s);
  if (!su) throw E.validation('Demo modunda e-posta doğrulama bağlantısı gönderilmez. Giriş yaptıktan sonra paneldeki "Yeniden gönder" düğmesini kullanın.');
  su.user.emailVerifiedAt ??= now();
  return { message: 'E-posta adresiniz doğrulandı.' };
});
on('POST', '/auth/resend-verification', (c) => {
  const { user } = requireUser(c, { allowWithoutMfa: true });
  user.emailVerifiedAt ??= now();
  if (user.roles.includes('teacher')) {
    const p = c.s.teacherProfiles[user.id];
    const step = p?.verification.find((v) => v.step === 'email');
    if (step) step.status = 'approved';
  }
  audit(c.s, user, 'auth.email_verified', 'user', user.id, { demo: true });
  return { message: 'Demo modunda e-posta gönderilmez; adresiniz doğrulanmış olarak işaretlendi.' };
});
on('POST', '/auth/forgot-password', () => ({
  message: 'Demo modunda e-posta gönderilmez. Gerçek sürümde, kayıtlıysa bu adrese parola sıfırlama bağlantısı gönderilir.',
}));
on('POST', '/auth/reset-password', () => {
  throw E.validation('Demo modunda parola sıfırlama bağlantısı yoktur. Demo hesaplarının parolası giriş ekranında yazılıdır.');
});
on('POST', '/auth/change-password', async (c) => {
  const { user, session } = requireUser(c);
  assertNotStudentOnly(user);
  const input = parse(changePasswordSchema, c.body);
  if ((await hash(input.currentPassword)) !== user.passwordHash) throw E.validation('Mevcut parolanız hatalı.', { currentPassword: ['Mevcut parolanız hatalı.'] });
  user.passwordHash = await hash(input.newPassword);
  c.s.sessions = c.s.sessions.filter((x) => x.userId !== user.id || x.id === session.id);
  audit(c.s, user, 'auth.password_changed', 'user', user.id);
  return { message: 'Parolanız güncellendi. Diğer cihazlardaki oturumlar kapatıldı.' };
});
on('GET', '/auth/sessions', (c) => {
  const { user, session } = requireUser(c, { allowWithoutMfa: true });
  return {
    items: c.s.sessions
      .filter((x) => x.userId === user.id)
      .sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt))
      .map((x) => ({ id: x.id, deviceLabel: x.deviceLabel, ipMasked: '— (demo)', createdAt: x.createdAt, lastSeenAt: x.lastSeenAt, current: x.id === session.id })),
  };
});
on('DELETE', '/auth/sessions/:id', (c, [id]) => {
  const { user } = requireUser(c, { allowWithoutMfa: true });
  const target = c.s.sessions.find((x) => x.id === id && x.userId === user.id);
  if (!target) throw E.notFound();
  c.s.sessions = c.s.sessions.filter((x) => x !== target);
  if (target.id === c.s.currentSessionId) c.s.currentSessionId = null;
  audit(c.s, user, 'auth.session_revoked', 'session', id ?? null);
  return undefined;
});
on('POST', '/auth/sessions/revoke-others', (c) => {
  const { user, session } = requireUser(c, { allowWithoutMfa: true });
  const before = c.s.sessions.length;
  c.s.sessions = c.s.sessions.filter((x) => x.userId !== user.id || x.id === session.id);
  audit(c.s, user, 'auth.sessions_revoked', 'user', user.id);
  return { revoked: before - c.s.sessions.length };
});
on('POST', '/auth/mfa/setup', (c) => {
  const { user } = requireUser(c, { allowWithoutMfa: true });
  if (user.mfaEnabled) throw E.conflict('İki adımlı doğrulama zaten etkin.');
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const secret = Array.from(bytes, (b) => alphabet[b % 32]).join('');
  c.s.pendingMfaSecret[user.id] = secret;
  const label = encodeURIComponent(`Odak (demo):${user.email ?? user.username ?? 'hesap'}`);
  return { secret, otpauthUri: `otpauth://totp/${label}?secret=${secret}&issuer=Odak%20(demo)&algorithm=SHA1&digits=6&period=30` };
});
on('POST', '/auth/mfa/enable', (c) => {
  const { user, session } = requireUser(c, { allowWithoutMfa: true });
  parse(mfaCodeSchema, c.body);
  if (!c.s.pendingMfaSecret[user.id]) throw E.validation('Önce kurulumu başlatın.');
  delete c.s.pendingMfaSecret[user.id];
  user.mfaEnabled = true;
  session.mfaVerified = true;
  audit(c.s, user, 'auth.mfa_enabled', 'user', user.id);
  return { user: toSessionUser(user, session) };
});
on('POST', '/auth/mfa/disable', async (c) => {
  const { user, session } = requireUser(c);
  const input = parse(z.object({ password: z.string().min(1, 'Parolanızı girin.'), code: mfaCodeSchema.shape.code }), c.body);
  if (isStaff(user.roles)) throw E.forbidden('Yönetici hesaplarında iki adımlı doğrulama kapatılamaz.');
  if ((await hash(input.password)) !== user.passwordHash) throw E.validation('Parolanız hatalı.', { password: ['Parolanız hatalı.'] });
  user.mfaEnabled = false;
  session.mfaVerified = false;
  audit(c.s, user, 'auth.mfa_disabled', 'user', user.id);
  return { ok: true };
});

// --- kullanıcı ---
function meBody(u: DemoUser) {
  return {
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName,
    email: u.email,
    emailVerifiedAt: u.emailVerifiedAt,
    phoneE164: u.phoneE164,
    phoneVerifiedAt: null,
    username: u.username,
    mfaEnabled: u.mfaEnabled,
    createdAt: u.createdAt,
    roles: u.roles,
  };
}
on('GET', '/users/me', (c) => meBody(requireUser(c, { allowWithoutMfa: true }).user));
on('PATCH', '/users/me', (c) => {
  const { user } = requireUser(c, { allowWithoutMfa: true });
  assertNotStudentOnly(user);
  const input = parse(
    z.object({ firstName: personNameSchema.optional(), lastName: personNameSchema.optional(), phone: z.union([trMobileSchema, z.null()]).optional() }),
    c.body,
  );
  if (input.firstName) user.firstName = input.firstName;
  if (input.lastName) user.lastName = input.lastName;
  if (input.phone !== undefined) user.phoneE164 = input.phone;
  audit(c.s, user, 'user.profile_updated', 'user', user.id, { fields: Object.keys(input) });
  return meBody(user);
});
on('GET', '/users/me/preferences', (c) => requireUser(c, { allowWithoutMfa: true }).user.prefs);
on('PUT', '/users/me/preferences', (c) => {
  const { user } = requireUser(c, { allowWithoutMfa: true });
  assertNotStudentOnly(user);
  const input = parse(z.object({ notifyEmail: z.boolean(), notifyWhatsapp: z.boolean(), notifySms: z.boolean() }).partial(), c.body);
  user.prefs = { ...user.prefs, ...input };
  return user.prefs;
});
on('GET', '/users/me/consents', (c) => ({ items: requireUser(c, { allowWithoutMfa: true }).user.consents }));
on('POST', '/users/me/consents', (c) => {
  const { user } = requireUser(c, { allowWithoutMfa: true });
  assertNotStudentOnly(user);
  const input = parse(z.object({ type: z.string().min(1).max(60), granted: z.boolean() }), c.body);
  const row = { type: input.type, granted: input.granted, version: 'demo', updatedAt: now() };
  user.consents = [...user.consents.filter((x) => x.type !== input.type), row];
  audit(c.s, user, input.granted ? 'consent.granted' : 'consent.withdrawn', 'consent', null, { type: input.type });
  return { items: user.consents };
});

// --- panel turu ---
on('GET', '/onboarding', (c) => ({ items: requireUser(c, { allowWithoutMfa: true }).user.onboarding }));
on('PUT', '/onboarding/:tourKey', (c, [tourKey]) => {
  const { user } = requireUser(c, { allowWithoutMfa: true });
  const input = parse(onboardingProgressSchema, { ...c.body, tourKey });
  let p = user.onboarding.find((x) => x.tourKey === input.tourKey);
  if (!p) user.onboarding.push((p = { tourKey: input.tourKey, stepIndex: 0, status: 'in_progress', completedSteps: [] }));
  p.stepIndex = input.stepIndex;
  p.status = input.status;
  if (!p.completedSteps.includes(input.stepIndex)) p.completedSteps.push(input.stepIndex);
  return p;
});

// --- katalog ve herkese açık ---
on('GET', '/catalog', () => seedJson.catalog);
on('GET', '/public/home', () => seedJson.home);

type Card = Seed['teacherCards'][number];
function publicCards(s: State): Card[] {
  // Öğretmenin demo içinde yaptığı profil değişiklikleri aramada da görünür.
  const byId = new Map(Object.values(s.teacherProfiles).map((p) => [p.id, p]));
  return seedJson.teacherCards.map((card) => {
    const p = byId.get(card.id);
    if (!p) return card;
    return {
      ...card,
      headline: p.headline,
      experienceYears: p.experienceYears,
      city: p.city,
      offersOnline: p.offersOnline,
      offersInPerson: p.offersInPerson,
      hourlyRateKurus: p.hourlyRateKurus,
      subjects: p.subjects.map((x) => ({ slug: x.slug, name: x.name })),
      examGoals: p.examGoals,
      _gradeLevels: p.gradeLevels,
    };
  });
}
const SORTS: Record<string, (a: Card, b: Card) => number> = {
  onerilen: (a, b) => a._rank - b._rank,
  puan: (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
  fiyat_artan: (a, b) => a.hourlyRateKurus - b.hourlyRateKurus,
  fiyat_azalan: (a, b) => b.hourlyRateKurus - a.hourlyRateKurus,
  deneyim: (a, b) => b.experienceYears - a.experienceYears,
};
on('GET', '/teachers', (c) => {
  const input = parse(teacherSearchSchema, Object.fromEntries(c.query));
  const lc = (v: string | null | undefined) => (v ?? '').toLocaleLowerCase('tr');
  let rows = publicCards(c.s).filter((t) => {
    if (input.subject && !t.subjects.some((x) => x.slug === input.subject)) return false;
    if (input.grade && !t._gradeLevels.includes(input.grade)) return false;
    if (input.exam && !t.examGoals.includes(input.exam)) return false;
    if (input.mode === 'online' && !t.offersOnline) return false;
    if (input.mode === 'yuz_yuze' && !t.offersInPerson) return false;
    if (input.city && lc(t.city) !== lc(input.city)) return false;
    if (input.minPrice !== undefined && t.hourlyRateKurus < input.minPrice) return false;
    if (input.maxPrice !== undefined && t.hourlyRateKurus > input.maxPrice) return false;
    if (input.minExperience !== undefined && t.experienceYears < input.minExperience) return false;
    if (input.verifiedOnly && !(t.badges.identityVerified && t.badges.educationVerified)) return false;
    if (input.q) {
      const q = lc(input.q);
      if (!lc(t.headline).includes(q) && !t.subjects.some((x) => lc(x.name).includes(q)) && !lc(t.displayName).includes(q)) return false;
    }
    return true;
  });
  rows = rows.sort(SORTS[input.sort]);
  const offset = input.cursor ? Number(input.cursor) || 0 : 0;
  const page = rows.slice(offset, offset + input.limit);
  const next = offset + input.limit < rows.length ? String(offset + input.limit) : null;
  return { items: page.map(({ _rank, _gradeLevels, ...card }) => (void _rank, void _gradeLevels, card)), nextCursor: next };
});

// --- öğretmen ---
on('GET', '/teachers/me/profile', (c) => {
  const { user } = requireRole(c, ['teacher']);
  const p = c.s.teacherProfiles[user.id];
  if (!p) throw E.notFound('Öğretmen profili bulunamadı.');
  return p;
});
function recomputeCompleteness(p: TeacherProfile) {
  const checks: [boolean, string][] = [
    [!!p.headline, 'Başlık'],
    [!!p.bio, 'Tanıtım yazısı'],
    [p.hourlyRateKurus > 0, 'Ders ücreti'],
    [p.subjects.length > 0, 'Dersler'],
    [false, 'Profil fotoğrafı'],
    [false, 'Tanıtım videosu'],
  ];
  const missing = checks.filter(([ok]) => !ok).map(([, l]) => l);
  p.completeness = { percent: Math.max(10, Math.round(((checks.length - missing.length) / checks.length) * 100)), missing };
}
on('PUT', '/teachers/me/profile', (c) => {
  const { user } = requireRole(c, ['teacher']);
  const p = c.s.teacherProfiles[user.id];
  if (!p) throw E.notFound('Öğretmen profili bulunamadı.');
  const input = parse(teacherBasicProfileSchema, c.body);
  Object.assign(p, {
    headline: input.headline,
    bio: input.bio,
    experienceYears: input.experienceYears,
    teachingStyle: input.teachingStyle || null,
    city: input.city || null,
    district: input.district || null,
    offersOnline: input.offersOnline,
    offersInPerson: input.offersInPerson,
    hourlyRateKurus: input.hourlyRateKurus,
  });
  recomputeCompleteness(p);
  audit(c.s, user, 'teacher.profile_updated', 'teacher_profile', p.id);
  return p;
});
on('PUT', '/teachers/me/teaching', (c) => {
  const { user } = requireRole(c, ['teacher']);
  const p = c.s.teacherProfiles[user.id];
  if (!p) throw E.notFound('Öğretmen profili bulunamadı.');
  const input = parse(
    z.object({
      subjectIds: z.array(z.string()).min(1, 'En az bir ders seçin.').max(20),
      gradeLevels: z.array(z.string()).max(20),
      examGoals: z.array(z.enum(EXAM_GOALS)).max(10),
    }),
    c.body,
  );
  const all = seedJson.catalog.categories.flatMap((x) => x.subjects);
  p.subjects = all.filter((x) => input.subjectIds.includes(x.id));
  p.gradeLevels = input.gradeLevels.filter((g) => g in GRADE_LEVEL_LABELS) as typeof p.gradeLevels;
  p.examGoals = input.examGoals;
  recomputeCompleteness(p);
  audit(c.s, user, 'teacher.teaching_updated', 'teacher_profile', p.id);
  return p;
});
on('GET', '/teachers/:slug', (c, [slug]) => {
  const d = (seedJson.teacherDetails as Record<string, unknown>)[slug ?? ''];
  if (!d) throw E.notFound();
  return d;
});

// --- veli / öğrenci ---
function studentBody(s: State, st: StudentRow) {
  const login = st.userId ? s.users.find((u) => u.id === st.userId) : null;
  const { parentUserId, userId, ...rest } = st;
  void parentUserId;
  void userId;
  return { ...rest, age: ageOf(st.birthDate), login: login ? { username: login.username, active: login.status === 'active' } : null };
}
function ownStudent(c: Ctx, id: string) {
  const { user } = requireRole(c, ['parent']);
  const st = c.s.students.find((x) => x.id === id && x.parentUserId === user.id);
  if (!st) throw E.notFound(); // başkasının kaydı da 404 (IDOR)
  return { user, st };
}
on('GET', '/parents/me/students', (c) => {
  const { user } = requireRole(c, ['parent']);
  return { items: c.s.students.filter((x) => x.parentUserId === user.id).map((x) => studentBody(c.s, x)) };
});
on('POST', '/parents/me/students', (c) => {
  const { user } = requireRole(c, ['parent']);
  const input = parse(studentProfileSchema, c.body);
  if (c.s.students.filter((x) => x.parentUserId === user.id).length >= 6) throw E.validation('En fazla 6 öğrenci profili oluşturabilirsiniz.');
  const colors = ['indigo', 'emerald', 'amber', 'rose', 'sky', 'violet'];
  const st: StudentRow = {
    id: uuid(),
    firstName: input.firstName,
    lastName: input.lastName ?? null,
    birthDate: input.birthDate,
    age: 0,
    gradeLevel: input.gradeLevel,
    examGoal: input.examGoal,
    schoolType: input.schoolType ?? null,
    notes: input.notes ?? null,
    avatarColor: colors[c.s.students.length % colors.length]!,
    login: null,
    createdAt: now(),
    parentUserId: user.id,
    userId: null,
  } as unknown as StudentRow;
  c.s.students.push(st);
  audit(c.s, user, 'student.created', 'student', st.id);
  return studentBody(c.s, st);
});
on('PATCH', '/parents/me/students/:id', (c, [id]) => {
  const { user, st } = ownStudent(c, id!);
  const input = parse(studentProfileUpdateSchema, c.body);
  Object.assign(st, { ...input, lastName: input.lastName ?? st.lastName, schoolType: input.schoolType ?? st.schoolType, notes: input.notes ?? st.notes });
  audit(c.s, user, 'student.updated', 'student', st.id, { fields: Object.keys(input) });
  return studentBody(c.s, st);
});
on('DELETE', '/parents/me/students/:id', (c, [id]) => {
  const { user, st } = ownStudent(c, id!);
  c.s.students = c.s.students.filter((x) => x !== st);
  if (st.userId) {
    c.s.users = c.s.users.filter((u) => u.id !== st.userId);
    c.s.sessions = c.s.sessions.filter((x) => x.userId !== st.userId);
  }
  audit(c.s, user, 'student.deleted', 'student', st.id);
  return undefined;
});
on('POST', '/parents/me/students/:id/login', async (c, [id]) => {
  const { user, st } = ownStudent(c, id!);
  const input = parse(studentLoginSetupSchema, c.body);
  const existing = st.userId ? c.s.users.find((u) => u.id === st.userId) : null;
  if (existing && existing.status === 'active') throw E.conflict('Bu öğrencinin zaten bir giriş hesabı var.');
  if (c.s.users.some((u) => u.username === input.username && u.id !== existing?.id)) throw E.conflict('Bu kullanıcı adı alınmış. Lütfen başka bir kullanıcı adı deneyin.');
  if (existing) {
    existing.username = input.username;
    existing.passwordHash = await hash(input.password);
    existing.status = 'active';
  } else {
    const su: DemoUser = {
      id: uuid(),
      firstName: st.firstName,
      lastName: st.lastName ?? user.lastName,
      email: null,
      username: input.username,
      phoneE164: null,
      roles: ['student'],
      status: 'active',
      emailVerifiedAt: null,
      mfaEnabled: false,
      createdAt: now(),
      lastLoginAt: null,
      passwordHash: await hash(input.password),
      prefs: { notifyEmail: false, notifyWhatsapp: false, notifySms: false },
      consents: [],
      onboarding: [],
      failedLogins: 0,
    };
    c.s.users.push(su);
    st.userId = su.id;
  }
  audit(c.s, user, 'student.login_created', 'student', st.id);
  return studentBody(c.s, st);
});
on('PUT', '/parents/me/students/:id/login/password', async (c, [id]) => {
  const { user, st } = ownStudent(c, id!);
  const input = parse(z.object({ password: passwordSchema }), c.body);
  const su = st.userId ? c.s.users.find((u) => u.id === st.userId) : null;
  if (!su) throw E.validation('Bu öğrencinin giriş hesabı yok.');
  su.passwordHash = await hash(input.password);
  su.failedLogins = 0;
  c.s.sessions = c.s.sessions.filter((x) => x.userId !== su.id);
  audit(c.s, user, 'student.login_password_reset', 'student', st.id);
  return studentBody(c.s, st);
});
on('POST', '/parents/me/students/:id/login/disable', (c, [id]) => {
  const { user, st } = ownStudent(c, id!);
  const su = st.userId ? c.s.users.find((u) => u.id === st.userId) : null;
  if (!su) throw E.validation('Bu öğrencinin giriş hesabı yok.');
  su.status = 'suspended';
  c.s.sessions = c.s.sessions.filter((x) => x.userId !== su.id);
  audit(c.s, user, 'student.login_disabled', 'student', st.id);
  return studentBody(c.s, st);
});
on('GET', '/students/me', (c) => {
  const { user } = requireRole(c, ['student']);
  const st = c.s.students.find((x) => x.userId === user.id);
  if (!st) throw E.notFound('Öğrenci profili bulunamadı.');
  return {
    id: st.id,
    firstName: st.firstName,
    gradeLevel: st.gradeLevel,
    gradeLevelName: GRADE_LEVEL_LABELS[st.gradeLevel as keyof typeof GRADE_LEVEL_LABELS] ?? st.gradeLevel,
    examGoal: st.examGoal,
    avatarColor: st.avatarColor,
  };
});

// --- yönetim ---
const STAFF: Role[] = ['super_admin', 'admin', 'support'];
on('GET', '/admin/stats', (c) => {
  requireRole(c, STAFF);
  const u = c.s.users;
  return {
    users: {
      total: u.length,
      teachers: u.filter((x) => x.roles.includes('teacher')).length,
      parents: u.filter((x) => x.roles.includes('parent')).length,
      students: u.filter((x) => x.roles.includes('student')).length,
      publishedTeachers: Object.values(c.s.teacherProfiles).filter((p) => p.isPublished).length,
    },
    verification: { pending: lessonStats(c.s as never).pendingApprovals },
    bookings: lessonStats(c.s as never).bookings,
    integrations: { zoom: 'not_configured', whatsapp: 'not_configured', payment: 'not_configured' },
  };
});
on('GET', '/admin/users', (c) => {
  requireRole(c, STAFF);
  const q = (c.query.get('q') ?? '').toLocaleLowerCase('tr');
  const role = c.query.get('role');
  const status = c.query.get('status');
  const limit = Math.min(Number(c.query.get('limit')) || 20, 50);
  const offset = Number(c.query.get('cursor')) || 0;
  const rows = c.s.users
    .filter((u) => (!role || u.roles.includes(role as Role)) && (!status || u.status === status))
    .filter((u) => !q || [u.firstName, u.lastName, u.email, u.username].some((v) => (v ?? '').toLocaleLowerCase('tr').includes(q)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const page = rows.slice(offset, offset + limit).map((u) => ({
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName,
    email: u.email,
    username: u.username,
    phoneE164: u.phoneE164,
    status: u.status,
    emailVerifiedAt: u.emailVerifiedAt,
    mfaEnabled: u.mfaEnabled,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
    roles: u.roles,
  }));
  return { items: page, nextCursor: offset + limit < rows.length ? String(offset + limit) : null };
});
on('PATCH', '/admin/users/:id/status', (c, [id]) => {
  const { user } = requireRole(c, ['super_admin', 'admin']);
  const input = parse(
    z.object({ status: z.enum(['active', 'suspended']), reason: z.string().trim().min(5, 'Gerekçe en az 5 karakter olmalı.').max(500) }),
    c.body,
  );
  const target = c.s.users.find((u) => u.id === id);
  if (!target) throw E.notFound();
  if (target.id === user.id) throw E.forbidden('Kendi hesabınızın durumunu değiştiremezsiniz.');
  if (target.roles.includes('super_admin')) throw E.forbidden('Süper yönetici hesabı askıya alınamaz.');
  const from = target.status;
  target.status = input.status;
  if (input.status === 'suspended') c.s.sessions = c.s.sessions.filter((x) => x.userId !== target.id);
  audit(c.s, user, 'user.status_changed', 'user', target.id, { from, to: input.status, reason: input.reason });
  return { id: target.id, status: target.status };
});
on('GET', '/admin/audit-logs', (c) => {
  const { user } = requireRole(c, STAFF);
  const action = c.query.get('action');
  const limit = Math.min(Number(c.query.get('limit')) || 30, 100);
  const offset = Number(c.query.get('cursor')) || 0;
  if (!offset) audit(c.s, user, 'admin.audit_viewed', 'audit_log', null);
  const names = new Map(c.s.users.map((u) => [u.id, `${u.firstName} ${u.lastName}`]));
  const rows = c.s.audit.filter((r) => !action || r.action.includes(action));
  return {
    items: rows.slice(offset, offset + limit).map((r) => ({ ...r, actorName: r.actorUserId ? (names.get(r.actorUserId) ?? 'Silinmiş kullanıcı') : 'Sistem' })),
    nextCursor: offset + limit < rows.length ? String(offset + limit) : null,
  };
});

registerLessonRoutes({
  on: on as never,
  E,
  parse,
  requireUser: requireUser as never,
  requireRole: requireRole as never,
  audit: audit as never,
});

// ───────────────────────── giriş noktası ─────────────────────────

/** lib/api.ts tarafından çağrılır; gerçek `fetch` yerine aynı biçimde bir Response döner. */
export async function demoFetch(method: string, pathWithQuery: string, body: unknown): Promise<Response> {
  await new Promise((r) => setTimeout(r, 120 + Math.random() * 180)); // gerçekçi gecikme
  const s = await load();
  const url = new URL(pathWithQuery, 'http://demo.local');
  const ctx: Ctx = { s, method, path: url.pathname, query: url.searchParams, body: (body ?? {}) as Record<string, unknown> };
  const requestId = uuid();
  try {
    for (const [m, re, h] of routes) {
      if (m !== method) continue;
      const match = re.exec(url.pathname);
      if (!match) continue;
      const result = await h(ctx, match.slice(1).map(decodeURIComponent));
      save(s);
      if (result === undefined) return new Response(null, { status: 204 });
      return Response.json(result, { status: method === 'POST' && /\/(register|students)$/.test(url.pathname) ? 201 : 200 });
    }
    throw new HttpErr(404, 'NOT_FOUND', 'Bu özellik demo sürümünde henüz yok.');
  } catch (err) {
    save(s);
    if (err instanceof HttpErr)
      return Response.json(
        { statusCode: err.status, code: err.code, message: err.message, ...(err.fieldErrors ? { fieldErrors: err.fieldErrors } : {}), requestId },
        { status: err.status },
      );
    console.error('[demo]', err);
    return Response.json({ statusCode: 500, code: 'INTERNAL_ERROR', message: 'Beklenmeyen bir hata oluştu.', requestId }, { status: 500 });
  }
}

/** Sunucu tarafı (SSR) herkese açık veriler: demo başlangıç verisinden okunur. */
export function demoServerGet(path: string): unknown | null {
  const url = new URL(path, 'http://demo.local');
  if (url.pathname === '/catalog') return seedJson.catalog;
  if (url.pathname === '/public/home') return seedJson.home;
  if (url.pathname === '/teachers') {
    const limit = Number(url.searchParams.get('limit')) || 12;
    return { items: seedJson.teacherCards.slice(0, limit).map(({ _rank, _gradeLevels, ...card }) => (void _rank, void _gradeLevels, card)), nextCursor: null };
  }
  const m = /^\/teachers\/([^/]+)$/.exec(url.pathname);
  if (m?.[1]) return (seedJson.teacherDetails as Record<string, unknown>)[decodeURIComponent(m[1])] ?? null;
  return null;
}
