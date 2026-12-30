/**
 * DEMO MODU — ders alanı (rezervasyon, ders odası, özet, ödev, ödeme, kazanç, onay) için sahte API uçları.
 * Gerçek API'de bu uçlar henüz yoktur (Faz 2–7); yalnızca demo sürümünde, /demo/* yolları altında çalışır.
 * Ödeme, Zoom ve yapay zekâ ÇAĞRILMAZ: hepsi tarayıcıda üretilen örnek kayıtlardır ve ekranlarda öyle etiketlenir.
 */
import { applyBps, calculateCommission, GRADE_LEVEL_LABELS, type BookingStatus, type Role } from '@odak/shared';
import { z } from 'zod';
import type { Application, Availability, Booking, ChatMessage, Homework, Payment, TeacherDocument } from './lesson-types';
import seedJson from './seed.json';

/* Sunucu modülünden enjekte edilen yardımcılar (döngüsel içe aktarmayı önlemek için). */
interface MinUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  roles: Role[];
  status: string;
}
interface MinProfile {
  id: string;
  slug: string;
  displayName: string;
  headline: string;
  hourlyRateKurus: number;
  isPublished: boolean;
  subjects: { id: string; slug: string; name: string }[];
  verification: { step: string; status: string; note: string | null }[];
  badges: { identityVerified: boolean; educationVerified: boolean; experienceReviewed: boolean };
  stats: { ratingAvg: number; ratingCount: number; completedLessons: number; profileViews: number };
}
interface MinStudent {
  id: string;
  firstName: string;
  lastName: string | null;
  gradeLevel: string;
  parentUserId: string;
  userId: string | null;
}
export interface LessonState {
  bookings: Booking[];
  payments: Payment[];
  availability: Record<string, Availability>;
  documents: Record<string, TeacherDocument[]>;
  applications: Application[];
  chat: Record<string, ChatMessage[]>;
}
interface HostState {
  users: MinUser[];
  teacherProfiles: Record<string, MinProfile>;
  students: MinStudent[];
  lessons?: LessonState;
}
type Ctx = { s: HostState; query: URLSearchParams; body: Record<string, unknown> };
type Handler = (c: Ctx, params: string[]) => Promise<unknown> | unknown;
interface Helpers {
  on: (method: string, pattern: string, h: Handler) => void;
  E: {
    validation: (m?: string, f?: Record<string, string[]>) => Error;
    forbidden: (m?: string) => Error;
    notFound: (m?: string) => Error;
    conflict: (m: string) => Error;
  };
  parse: <S extends z.ZodType>(schema: S, value: unknown) => z.infer<S>;
  requireUser: (c: Ctx) => { user: MinUser };
  requireRole: (c: Ctx, roles: Role[]) => { user: MinUser };
  audit: (s: HostState, actor: MinUser | null, action: string, entityType: string, entityId: string | null, metadata?: Record<string, unknown>) => void;
}

const uuid = () => crypto.randomUUID();
const iso = (d: Date) => d.toISOString();
const STAFF: Role[] = ['super_admin', 'admin', 'support'];
const PROVIDER_FEE_BPS = 290; // örnek ödeme kuruluşu kesintisi; gerçek oran sağlayıcı sözleşmesine göre değişir

const ELIF = '01a24ee2-1872-74dd-b084-58cb2c9cc1ba';
const MEHMET = '01a24ee2-18b5-77e5-b2a9-1536c4048e45';
const ECE = '01a24ee2-1867-720e-b4a9-8bc058b0cb3d';
const KEREM = '01a24ee2-186d-7057-8b25-5ab10e7f5870';
const DENIZ = '01a24ee2-1858-757b-a924-4407e53e0818';

/** Europe/Istanbul (UTC+3, yaz saati yok) yerel saatinden UTC Date. */
function istanbul(dayOffset: number, hour: number, minute = 0, base = new Date()): Date {
  const local = new Date(base.getTime() + 3 * 3600_000);
  const d = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + dayOffset, hour - 3, minute);
  return new Date(d);
}
function istanbulParts(d: Date) {
  const local = new Date(d.getTime() + 3 * 3600_000);
  return { weekday: ((local.getUTCDay() + 6) % 7) + 1, hour: local.getUTCHours(), minute: local.getUTCMinutes() };
}

const DEFAULT_AVAILABILITY: Availability = { '1': [[16, 21]], '2': [[16, 21]], '3': [[16, 21]], '4': [[16, 21]], '5': [[16, 20]], '6': [[10, 17]], '7': [] };

function teacherName(s: HostState, teacherUserId: string) {
  const u = s.users.find((x) => x.id === teacherUserId);
  return u ? `${u.firstName} ${u.lastName}` : 'Öğretmen';
}
function gradeName(code: string) {
  return GRADE_LEVEL_LABELS[code as keyof typeof GRADE_LEVEL_LABELS] ?? code;
}

function makeBooking(
  s: HostState,
  o: { teacher: string; student: string; subjectSlug: string; start: Date; durationMin?: number; isTrial?: boolean; status: BookingStatus; topic?: string; parent?: string; parentName?: string; studentName?: string; studentGrade?: string },
): Booking {
  const p = s.teacherProfiles[o.teacher]!;
  const st = s.students.find((x) => x.id === o.student);
  const parentUser = s.users.find((u) => u.id === (o.parent ?? st?.parentUserId));
  const subject = p.subjects.find((x) => x.slug === o.subjectSlug) ?? p.subjects[0]!;
  const durationMin = o.durationMin ?? 60;
  return {
    id: uuid(),
    teacherUserId: o.teacher,
    teacherProfileId: p.id,
    teacherName: teacherName(s, o.teacher),
    teacherSlug: p.slug,
    studentId: o.student,
    studentName: o.studentName ?? (st ? `${st.firstName} ${(st.lastName ?? '')[0] ?? ''}.`.replace(' .', '') : 'Öğrenci'),
    studentGrade: o.studentGrade ?? gradeName(st?.gradeLevel ?? ''),
    parentUserId: o.parent ?? st?.parentUserId ?? '',
    parentName: o.parentName ?? (parentUser ? `${parentUser.firstName} ${parentUser.lastName}` : ''),
    subject: { slug: subject.slug, name: subject.name },
    startAt: iso(o.start),
    durationMin,
    isTrial: !!o.isTrial,
    status: o.status,
    priceKurus: o.isTrial ? 0 : Math.round((p.hourlyRateKurus * durationMin) / 60),
    topic: o.topic ?? null,
    createdAt: iso(new Date(o.start.getTime() - 5 * 86400_000)),
    cancelReason: null,
    summary: null,
    review: null,
    paymentId: null,
  };
}

function lessonNumberFor(L: LessonState, b: Booking) {
  return L.payments.filter((p) => p.status === 'paid' && p.teacherUserId === b.teacherUserId && L.bookings.find((x) => x.id === p.bookingId)?.studentId === b.studentId).length + 1;
}
function pay(L: LessonState, b: Booking, at: Date) {
  const lessonNumber = lessonNumberFor(L, b);
  const providerFee = applyBps(b.priceKurus, PROVIDER_FEE_BPS);
  const c = calculateCommission({ grossAmount: b.priceKurus, lessonNumber, teacherReferred: false, providerFee });
  const payment: Payment = {
    id: uuid(),
    bookingId: b.id,
    parentUserId: b.parentUserId,
    teacherUserId: b.teacherUserId,
    description: `${b.subject.name} · ${b.durationMin} dk · ${b.studentName}`,
    amountKurus: b.priceKurus,
    platformCommissionKurus: c.platformCommission,
    providerFeeKurus: c.providerFee,
    teacherNetKurus: c.teacherNet,
    rateBps: c.rateBps,
    lessonNumber,
    status: 'paid',
    createdAt: iso(at),
    refundedAt: null,
  };
  L.payments.push(payment);
  b.paymentId = payment.id;
  return payment;
}
const hw = (title: string, due: Date, done: boolean): Homework => ({ id: uuid(), title, dueAt: iso(due), done });

function seedLessons(s: HostState): LessonState {
  const L: LessonState = { bookings: [], payments: [], availability: {}, documents: {}, applications: [], chat: {} };
  for (const id of Object.keys(s.teacherProfiles)) L.availability[id] = structuredClone(DEFAULT_AVAILABILITY);

  // Ece × Elif (LGS Matematik): 4 tamamlanmış, 1 birazdan, 1 gelecek hafta
  const eceTopics: [number, string, string[], string, Homework[]][] = [
    [-21, 'Tanışma ve seviye belirleme', ['Seviye tespiti', 'Çarpanlar ve katlar'], 'Ece çarpanlara ayırmada hızlı; EBOB–EKOK problemlerinde soru kökünü okumayı atlıyor. Haftalık 20 soruluk tekrar planı yaptık.', []],
    [-14, 'Çarpanlar ve katlar', ['EBOB–EKOK', 'Problem çözme stratejisi'], 'Problem kökünü altını çizerek okuma alışkanlığı başladı. 15 sorudan 12 doğru.', []],
    [-7, 'Üslü ifadeler 1', ['Üslü ifadelerde çarpma ve bölme', 'Negatif üs'], 'Negatif üs kavramı oturdu; işlem önceliğinde hâlâ dikkat hatası var.', []],
    [-3, 'Üslü ifadeler 2', ['Bilimsel gösterim', 'LGS tipi yeni nesil sorular'], 'Yeni nesil sorularda tabloyu okumakta zorlanıyor; bir sonraki ders bununla başlayacağız.', []],
  ];
  eceTopics.forEach(([day, topic, topics, notes], i) => {
    const b = makeBooking(s, { teacher: ELIF, student: ECE, subjectSlug: 'lgs-matematik', start: istanbul(day, 18), isTrial: i === 0, durationMin: i === 0 ? 20 : 60, status: 'completed', topic });
    if (!b.isTrial) pay(L, b, new Date(new Date(b.startAt).getTime() - 2 * 86400_000));
    b.summary = {
      topics,
      notes,
      homework:
        i === 0
          ? []
          : [hw(`${topics[0]} — çalışma kâğıdı (20 soru)`, istanbul(day + 5, 21), i < 3), hw('Yanlış soruların çözümünü deftere yaz', istanbul(day + 5, 21), i < 2)],
      status: 'approved',
      approvedAt: iso(istanbul(day, 20)),
      aiAssisted: i === 3,
    };
    if (i === 2) b.review = { rating: 5, comment: 'Ece derslerden sonra konuyu bize anlatabiliyor, çok memnunuz.' };
    L.bookings.push(b);
  });
  const now = new Date();
  const soon = new Date(Math.ceil((now.getTime() + 10 * 60_000) / (5 * 60_000)) * 5 * 60_000);
  const next = makeBooking(s, { teacher: ELIF, student: ECE, subjectSlug: 'lgs-matematik', start: soon, status: 'confirmed', topic: 'Yeni nesil sorularda tablo ve grafik okuma' });
  pay(L, next, istanbul(-1, 20));
  L.bookings.push(next);
  const nextWeek = makeBooking(s, { teacher: ELIF, student: ECE, subjectSlug: 'lgs-matematik', start: istanbul(7, 18), status: 'confirmed', topic: 'Kareköklü ifadeler' });
  pay(L, nextWeek, istanbul(-1, 20));
  L.bookings.push(nextWeek);
  L.chat[next.id] = [
    { id: uuid(), userId: ELIF, name: 'Elif Aydın', text: 'Merhaba Ece, bugün geçen haftaki tablo sorularından başlayacağız. Defterini yanında bulundur.', at: iso(new Date(now.getTime() - 3600_000)) },
  ];

  // Kerem × Mehmet (AYT Fizik)
  [
    [-10, 'Vektörler ve kuvvet', ['Vektörlerin bileşenleri', 'Newton’un hareket yasaları']],
    [-4, 'Tork ve denge', ['Tork', 'Denge koşulları', 'Ağırlık merkezi']],
  ].forEach(([day, topic, topics]) => {
    const b = makeBooking(s, { teacher: MEHMET, student: KEREM, subjectSlug: 'ayt-fizik', start: istanbul(day as number, 20), durationMin: 90, status: 'completed', topic: topic as string });
    pay(L, b, istanbul((day as number) - 2, 12));
    b.summary = {
      topics: topics as string[],
      notes: 'Kerem formülleri biliyor, problemlerde şekil çizmeyi atlıyor. Her soruya serbest cisim diyagramıyla başlamasını istedim.',
      homework: [hw('AYT çıkmış sorular — 25 soru', istanbul((day as number) + 4, 21), day === -10)],
      status: 'approved',
      approvedAt: iso(istanbul(day as number, 22)),
      aiAssisted: false,
    };
    L.bookings.push(b);
  });
  const kNext = makeBooking(s, { teacher: MEHMET, student: KEREM, subjectSlug: 'ayt-fizik', start: istanbul(2, 20), durationMin: 90, status: 'confirmed', topic: 'Basit harmonik hareket' });
  pay(L, kNext, istanbul(-1, 12));
  L.bookings.push(kNext);

  // Elif'e başka bir veliden tanışma dersi talebi (öğretmen onayı bekliyor)
  L.bookings.push(
    makeBooking(s, {
      teacher: ELIF,
      student: 'demo-mert',
      subjectSlug: 'lgs-matematik',
      start: istanbul(1, 17),
      durationMin: 20,
      isTrial: true,
      status: 'draft',
      topic: 'Tanışma dersi',
      parent: 'demo-aylin',
      parentName: 'Aylin Kara',
      studentName: 'Mert K.',
      studentGrade: '7. sınıf',
    }),
  );
  // Geçmişte iptal edilmiş ve iade edilmiş bir ders (ödemeler geçmişinde görünür)
  const cancelled = makeBooking(s, { teacher: ELIF, student: ECE, subjectSlug: 'lgs-matematik', start: istanbul(-9, 18), status: 'cancelled', topic: 'Çarpanlar ve katlar tekrar' });
  const cp = pay(L, cancelled, istanbul(-12, 10));
  cp.status = 'refunded';
  cp.refundedAt = iso(istanbul(-11, 9));
  cancelled.cancelReason = 'Okul gezisi nedeniyle veli tarafından 48 saat önce iptal edildi.';
  L.bookings.push(cancelled);

  // Elif'in yüklediği belgeler
  L.documents[ELIF] = [
    { id: uuid(), kind: 'identity', fileName: 'kimlik-on-yuz.jpg', sizeBytes: 812_000, status: 'approved', note: null, uploadedAt: iso(istanbul(-30, 10)) },
    { id: uuid(), kind: 'diploma', fileName: 'bogazici-diploma.pdf', sizeBytes: 1_430_000, status: 'approved', note: null, uploadedAt: iso(istanbul(-30, 10)) },
  ];

  // Yönetici onay kuyruğu: iki yeni öğretmen başvurusu
  L.applications = [
    {
      teacherUserId: 'demo-basvuru-1',
      name: 'Gökhan Yılmaz',
      email: 'gokhan.yilmaz@demo.odak.local',
      headline: 'TYT–AYT Kimya, 6 yıllık dershane deneyimi',
      subjects: ['TYT Kimya', 'AYT Kimya'],
      appliedAt: iso(istanbul(-2, 14)),
      documents: [
        { id: uuid(), kind: 'identity', fileName: 'kimlik.jpg', sizeBytes: 640_000, status: 'in_review', note: null, uploadedAt: iso(istanbul(-2, 14)) },
        { id: uuid(), kind: 'diploma', fileName: 'ege-kimya-diploma.pdf', sizeBytes: 1_210_000, status: 'in_review', note: null, uploadedAt: iso(istanbul(-2, 14)) },
      ],
      status: 'in_review',
      decisionReason: null,
    },
    {
      teacherUserId: 'demo-basvuru-2',
      name: 'Nazlı Er',
      email: 'nazli.er@demo.odak.local',
      headline: 'İlkokul matematik ve okuma-yazma desteği',
      subjects: ['Matematik', 'Türkçe'],
      appliedAt: iso(istanbul(-1, 9)),
      documents: [{ id: uuid(), kind: 'identity', fileName: 'kimlik-on-arka.pdf', sizeBytes: 920_000, status: 'in_review', note: null, uploadedAt: iso(istanbul(-1, 9)) }],
      status: 'in_review',
      decisionReason: null,
    },
  ];
  void DENIZ;
  return L;
}

export function lessonsOf(s: HostState): LessonState {
  return (s.lessons ??= seedLessons(s));
}

/* ───────────────────────── erişim ───────────────────────── */

function canSee(s: HostState, user: MinUser, b: Booking): boolean {
  if (user.roles.some((r) => STAFF.includes(r))) return true;
  if (user.roles.includes('teacher') && b.teacherUserId === user.id) return true;
  if (user.roles.includes('parent') && b.parentUserId === user.id) return true;
  if (user.roles.includes('student')) return s.students.find((x) => x.id === b.studentId)?.userId === user.id;
  return false;
}
function role(s: HostState, user: MinUser, b: Booking): 'teacher' | 'parent' | 'student' | 'staff' {
  if (user.roles.includes('teacher') && b.teacherUserId === user.id) return 'teacher';
  if (user.roles.includes('parent') && b.parentUserId === user.id) return 'parent';
  if (user.roles.includes('student') && s.students.find((x) => x.id === b.studentId)?.userId === user.id) return 'student';
  return 'staff';
}
function view(s: HostState, user: MinUser, b: Booking) {
  const r = role(s, user, b);
  const L = lessonsOf(s);
  const payment = b.paymentId ? L.payments.find((p) => p.id === b.paymentId) : null;
  // Öğretmen, veli onayına gönderilmemiş özeti görür; veli ve öğrenci yalnızca onaylı özeti görür.
  const summary = b.summary && (r === 'teacher' || r === 'staff' || b.summary.status === 'approved') ? b.summary : null;
  return {
    ...b,
    summary,
    viewerRole: r,
    payment: payment && (r === 'parent' || r === 'staff') ? { amountKurus: payment.amountKurus, status: payment.status } : null,
    teacherEarning: payment && (r === 'teacher' || r === 'staff') ? { netKurus: payment.teacherNetKurus } : null,
  };
}

/* ───────────────────────── uçlar ───────────────────────── */

export function registerLessonRoutes(h: Helpers) {
  const { on, E, parse, requireUser, requireRole, audit } = h;
  const get = (c: Ctx, id: string) => {
    const { user } = requireUser(c);
    const b = lessonsOf(c.s).bookings.find((x) => x.id === id);
    if (!b || !canSee(c.s, user, b)) throw E.notFound('Ders bulunamadı.');
    return { user, b, L: lessonsOf(c.s) };
  };

  // Müsait saatler (herkese açık)
  on('GET', '/demo/teachers/:slug/slots', (c, [slug]) => {
    const entry = Object.entries(c.s.teacherProfiles).find(([, p]) => p.slug === slug);
    if (!entry) throw E.notFound();
    const [teacherId, p] = entry;
    const L = lessonsOf(c.s);
    const duration = Number(c.query.get('duration')) || 60;
    const av = L.availability[teacherId] ?? DEFAULT_AVAILABILITY;
    const busy = L.bookings.filter((b) => b.teacherUserId === teacherId && ['draft', 'pending_payment', 'confirmed'].includes(b.status));
    const days: { date: string; slots: string[] }[] = [];
    const now = Date.now();
    for (let d = 0; d < 14; d++) {
      const slots: string[] = [];
      const { weekday } = istanbulParts(istanbul(d, 12));
      for (const [from, to] of av[String(weekday)] ?? []) {
        for (let hh = from; hh * 60 + duration <= to * 60; hh++) {
          const start = istanbul(d, hh);
          if (start.getTime() < now + 3 * 3600_000) continue; // en geç 3 saat önceden
          const end = start.getTime() + duration * 60_000;
          const clash = busy.some((b) => {
            const bs = new Date(b.startAt).getTime();
            return bs < end && start.getTime() < bs + b.durationMin * 60_000;
          });
          if (!clash) slots.push(iso(start));
        }
      }
      days.push({ date: iso(istanbul(d, 12)), slots });
    }
    return { teacher: { slug: p.slug, displayName: p.displayName, hourlyRateKurus: p.hourlyRateKurus, subjects: p.subjects }, days };
  });

  on('POST', '/demo/bookings', (c) => {
    const { user } = requireRole(c, ['parent']);
    const input = parse(
      z.object({
        teacherSlug: z.string(),
        studentId: z.string({ error: 'Öğrenci seçin.' }).min(1, 'Öğrenci seçin.'),
        subjectSlug: z.string().min(1, 'Ders seçin.'),
        startAt: z.string().min(1, 'Saat seçin.'),
        durationMin: z.union([z.literal(20), z.literal(40), z.literal(60), z.literal(90)]),
        isTrial: z.boolean(),
        topic: z.string().trim().max(200).optional(),
      }),
      c.body,
    );
    const L = lessonsOf(c.s);
    const entry = Object.entries(c.s.teacherProfiles).find(([, p]) => p.slug === input.teacherSlug);
    if (!entry) throw E.notFound('Öğretmen bulunamadı.');
    const st = c.s.students.find((x) => x.id === input.studentId && x.parentUserId === user.id);
    if (!st) throw E.validation('Öğrenci seçin.', { studentId: ['Öğrenci seçin.'] });
    if (input.isTrial && L.bookings.some((b) => b.isTrial && b.teacherUserId === entry[0] && b.studentId === st.id && b.status !== 'cancelled'))
      throw E.conflict('Bu öğretmenle bu öğrenci için daha önce tanışma dersi alınmış.');
    const start = new Date(input.startAt);
    const end = start.getTime() + input.durationMin * 60_000;
    const clash = L.bookings.some(
      (b) => b.teacherUserId === entry[0] && ['draft', 'pending_payment', 'confirmed'].includes(b.status) && new Date(b.startAt).getTime() < end && start.getTime() < new Date(b.startAt).getTime() + b.durationMin * 60_000,
    );
    if (clash) throw E.conflict('Bu saat az önce doldu. Lütfen başka bir saat seçin.');
    const b = makeBooking(c.s, {
      teacher: entry[0],
      student: st.id,
      subjectSlug: input.subjectSlug,
      start,
      durationMin: input.isTrial ? 20 : input.durationMin,
      isTrial: input.isTrial,
      status: input.isTrial ? 'draft' : 'pending_payment',
      topic: input.topic || (input.isTrial ? 'Tanışma dersi' : undefined),
    });
    b.createdAt = new Date().toISOString();
    L.bookings.push(b);
    audit(c.s, user, 'booking.created', 'booking', b.id, { trial: b.isTrial });
    return view(c.s, user, b);
  });

  on('POST', '/demo/bookings/:id/pay', (c, [id]) => {
    const { user, b, L } = get(c, id!);
    if (role(c.s, user, b) !== 'parent') throw E.forbidden();
    if (b.status !== 'pending_payment') throw E.conflict('Bu ders için ödeme beklenmiyor.');
    pay(L, b, new Date());
    b.status = 'confirmed';
    audit(c.s, user, 'payment.succeeded', 'booking', b.id, { saglayici: 'demo', tutarKurus: b.priceKurus });
    return view(c.s, user, b);
  });

  on('GET', '/demo/bookings', (c) => {
    const { user } = requireUser(c);
    const L = lessonsOf(c.s);
    const status = c.query.get('status');
    const studentId = c.query.get('studentId');
    const rows = L.bookings
      .filter((b) => canSee(c.s, user, b))
      .filter((b) => !studentId || b.studentId === studentId)
      .filter((b) => !status || (status === 'upcoming' ? ['draft', 'pending_payment', 'confirmed'].includes(b.status) : b.status === status))
      .sort((a, b) => (status === 'upcoming' ? a.startAt.localeCompare(b.startAt) : b.startAt.localeCompare(a.startAt)));
    return { items: rows.map((b) => view(c.s, user, b)) };
  });
  on('GET', '/demo/bookings/:id', (c, [id]) => {
    const { user, b } = get(c, id!);
    return view(c.s, user, b);
  });

  on('POST', '/demo/bookings/:id/cancel', (c, [id]) => {
    const { user, b, L } = get(c, id!);
    const r = role(c.s, user, b);
    if (r === 'student') throw E.forbidden('Dersi yalnızca velin iptal edebilir.');
    const input = parse(z.object({ reason: z.string().trim().min(5, 'İptal nedenini yazın (en az 5 karakter).').max(300) }), c.body);
    if (!['draft', 'pending_payment', 'confirmed'].includes(b.status)) throw E.conflict('Bu ders iptal edilemez.');
    const hoursLeft = (new Date(b.startAt).getTime() - Date.now()) / 3600_000;
    if (r === 'parent' && b.status === 'confirmed' && hoursLeft < 24)
      throw E.conflict('Derse 24 saatten az kaldığı için veli tarafından iptal edilemez. Öğretmenle iletişime geçin.');
    b.status = 'cancelled';
    b.cancelReason = input.reason;
    const p = b.paymentId ? L.payments.find((x) => x.id === b.paymentId) : null;
    if (p && p.status === 'paid') {
      p.status = 'refunded';
      p.refundedAt = new Date().toISOString();
    }
    audit(c.s, user, 'booking.cancelled', 'booking', b.id, { by: r, refund: !!p });
    return view(c.s, user, b);
  });
  on('POST', '/demo/bookings/:id/approve', (c, [id]) => {
    const { user, b } = get(c, id!);
    if (role(c.s, user, b) !== 'teacher') throw E.forbidden();
    if (b.status !== 'draft') throw E.conflict('Bu talep zaten yanıtlanmış.');
    b.status = 'confirmed';
    audit(c.s, user, 'booking.approved', 'booking', b.id);
    return view(c.s, user, b);
  });
  on('POST', '/demo/bookings/:id/decline', (c, [id]) => {
    const { user, b } = get(c, id!);
    if (role(c.s, user, b) !== 'teacher') throw E.forbidden();
    const input = parse(z.object({ reason: z.string().trim().min(5, 'Veliye iletilecek kısa bir açıklama yazın.').max(300) }), c.body);
    if (b.status !== 'draft') throw E.conflict('Bu talep zaten yanıtlanmış.');
    b.status = 'cancelled';
    b.cancelReason = `Öğretmen uygun değil: ${input.reason}`;
    audit(c.s, user, 'booking.declined', 'booking', b.id);
    return view(c.s, user, b);
  });
  on('POST', '/demo/bookings/:id/complete', (c, [id]) => {
    const { user, b } = get(c, id!);
    if (role(c.s, user, b) !== 'teacher') throw E.forbidden('Dersi yalnızca öğretmen bitirebilir.');
    if (b.status !== 'confirmed') throw E.conflict('Bu ders tamamlanamaz.');
    b.status = 'completed';
    b.summary ??= { topics: [], notes: '', homework: [], status: 'draft', approvedAt: null, aiAssisted: false };
    const p = c.s.teacherProfiles[b.teacherUserId];
    if (p) p.stats.completedLessons += 1;
    audit(c.s, user, 'booking.completed', 'booking', b.id);
    return view(c.s, user, b);
  });

  const summaryBody = z.object({
    topics: z.array(z.string().trim().min(2).max(80)).min(1, 'En az bir işlenen konu yazın.').max(10),
    notes: z.string().trim().min(20, 'Veliye kısa bir değerlendirme yazın (en az 20 karakter).').max(2000),
    homework: z.array(z.object({ title: z.string().trim().min(3).max(160), dueAt: z.string() })).max(10),
    aiAssisted: z.boolean().optional(),
  });
  on('PUT', '/demo/bookings/:id/summary', (c, [id]) => {
    const { user, b } = get(c, id!);
    if (role(c.s, user, b) !== 'teacher') throw E.forbidden();
    if (b.status !== 'completed') throw E.conflict('Özet yalnızca tamamlanan dersler için yazılır.');
    const input = parse(summaryBody, c.body);
    const prev = b.summary;
    b.summary = {
      topics: input.topics,
      notes: input.notes,
      homework: input.homework.map((x) => ({ id: uuid(), title: x.title, dueAt: x.dueAt, done: prev?.homework.find((p) => p.title === x.title)?.done ?? false })),
      status: 'draft',
      approvedAt: null,
      aiAssisted: input.aiAssisted ?? prev?.aiAssisted ?? false,
    };
    audit(c.s, user, 'lesson_summary.saved', 'booking', b.id);
    return view(c.s, user, b);
  });
  on('POST', '/demo/bookings/:id/summary/approve', (c, [id]) => {
    const { user, b } = get(c, id!);
    if (role(c.s, user, b) !== 'teacher') throw E.forbidden();
    if (!b.summary || b.summary.topics.length === 0 || b.summary.notes.length < 20) throw E.validation('Önce özeti doldurup kaydedin.');
    b.summary.status = 'approved';
    b.summary.approvedAt = new Date().toISOString();
    audit(c.s, user, 'lesson_summary.approved', 'booking', b.id, { aiAssisted: b.summary.aiAssisted });
    return view(c.s, user, b);
  });
  on('POST', '/demo/bookings/:id/summary/draft', (c, [id]) => {
    // Demo: yapay zekâ çağrılmaz; dersin konusundan şablon bir taslak üretilir ve öğretmen onayı olmadan paylaşılmaz.
    const { user, b } = get(c, id!);
    if (role(c.s, user, b) !== 'teacher') throw E.forbidden();
    const topic = b.topic ?? b.subject.name;
    return {
      topics: [topic, `${b.subject.name} — soru çözümü`],
      notes: `${b.studentName.split(' ')[0]} bugün "${topic}" konusunda çalıştı. Temel kavramları doğru açıkladı; süre baskısı altında işlem hatası yaptığı sorular oldu. Bir sonraki derste bu soru tiplerinden başlayacağız.`,
      homework: [{ title: `${topic} — 15 soruluk çalışma kâğıdı`, dueAt: new Date(Date.now() + 5 * 86400_000).toISOString() }],
      aiAssisted: true,
    };
  });
  on('POST', '/demo/bookings/:id/review', (c, [id]) => {
    const { user, b } = get(c, id!);
    if (role(c.s, user, b) !== 'parent') throw E.forbidden('Değerlendirmeyi veli yapar.');
    if (b.status !== 'completed') throw E.conflict('Yalnızca tamamlanan dersler değerlendirilebilir.');
    const input = parse(z.object({ rating: z.number().int().min(1).max(5), comment: z.string().trim().min(10, 'En az 10 karakter yazın.').max(600) }), c.body);
    b.review = input;
    audit(c.s, user, 'review.created', 'booking', b.id, { rating: input.rating });
    return view(c.s, user, b);
  });
  on('POST', '/demo/bookings/:id/homework/:hwId', (c, [id, hwId]) => {
    const { user, b } = get(c, id!);
    const r = role(c.s, user, b);
    if (r !== 'student' && r !== 'parent') throw E.forbidden();
    const item = b.summary?.homework.find((x) => x.id === hwId);
    if (!item) throw E.notFound();
    item.done = parse(z.object({ done: z.boolean() }), c.body).done;
    return view(c.s, user, b);
  });

  on('GET', '/demo/bookings/:id/chat', (c, [id]) => {
    const { b, L } = get(c, id!);
    return { items: L.chat[b.id] ?? [] };
  });
  on('POST', '/demo/bookings/:id/chat', (c, [id]) => {
    const { user, b, L } = get(c, id!);
    const input = parse(z.object({ text: z.string().trim().min(1).max(500) }), c.body);
    const msg: ChatMessage = { id: uuid(), userId: user.id, name: `${user.firstName} ${user.lastName}`, text: input.text, at: new Date().toISOString() };
    (L.chat[b.id] ??= []).push(msg);
    return msg;
  });

  /* öğretmen */
  on('GET', '/demo/teacher/availability', (c) => {
    const { user } = requireRole(c, ['teacher']);
    return { availability: lessonsOf(c.s).availability[user.id] ?? DEFAULT_AVAILABILITY };
  });
  on('PUT', '/demo/teacher/availability', (c) => {
    const { user } = requireRole(c, ['teacher']);
    const range = z.tuple([z.number().int().min(0).max(23), z.number().int().min(1).max(24)]).refine(([a, b]) => b > a, 'Bitiş saati başlangıçtan sonra olmalı.');
    const input = parse(z.object({ availability: z.record(z.enum(['1', '2', '3', '4', '5', '6', '7']), z.array(range).max(4)) }), c.body);
    lessonsOf(c.s).availability[user.id] = input.availability as Availability;
    audit(c.s, user, 'teacher.availability_updated', 'teacher_profile', null);
    return { availability: input.availability };
  });
  on('GET', '/demo/teacher/earnings', (c) => {
    const { user } = requireRole(c, ['teacher']);
    const L = lessonsOf(c.s);
    const rows = L.payments
      .filter((p) => p.teacherUserId === user.id)
      .map((p) => {
        const b = L.bookings.find((x) => x.id === p.bookingId)!;
        const earned = b.status === 'completed' && p.status === 'paid';
        return { ...p, startAt: b.startAt, studentName: b.studentName, bookingStatus: b.status, payoutStatus: p.status === 'refunded' ? 'refunded' : earned ? 'available' : 'pending' };
      })
      .sort((a, b) => b.startAt.localeCompare(a.startAt));
    const sum = (f: (r: (typeof rows)[number]) => boolean, k: 'amountKurus' | 'teacherNetKurus' | 'platformCommissionKurus' | 'providerFeeKurus') =>
      rows.filter(f).reduce((a, r) => a + r[k], 0);
    const earned = (r: (typeof rows)[number]) => r.payoutStatus === 'available';
    return {
      items: rows,
      totals: {
        grossKurus: sum(earned, 'amountKurus'),
        commissionKurus: sum(earned, 'platformCommissionKurus'),
        providerFeeKurus: sum(earned, 'providerFeeKurus'),
        netKurus: sum(earned, 'teacherNetKurus'),
        pendingNetKurus: sum((r) => r.payoutStatus === 'pending', 'teacherNetKurus'),
      },
    };
  });
  on('GET', '/demo/teacher/students', (c) => {
    const { user } = requireRole(c, ['teacher']);
    const L = lessonsOf(c.s);
    const map = new Map<string, { studentId: string; studentName: string; studentGrade: string; subject: string; completed: number; upcoming: number; lastSummary: string | null; nextAt: string | null }>();
    for (const b of L.bookings.filter((x) => x.teacherUserId === user.id && x.status !== 'cancelled')) {
      const row = map.get(b.studentId) ?? { studentId: b.studentId, studentName: b.studentName, studentGrade: b.studentGrade, subject: b.subject.name, completed: 0, upcoming: 0, lastSummary: null, nextAt: null };
      if (b.status === 'completed') {
        row.completed++;
        if (b.summary?.status === 'approved') row.lastSummary = b.summary.notes;
      } else {
        row.upcoming++;
        if (!row.nextAt || b.startAt < row.nextAt) row.nextAt = b.startAt;
      }
      map.set(b.studentId, row);
    }
    return { items: [...map.values()] };
  });
  on('GET', '/demo/teacher/documents', (c) => {
    const { user } = requireRole(c, ['teacher']);
    return { items: lessonsOf(c.s).documents[user.id] ?? [] };
  });
  on('POST', '/demo/teacher/documents', (c) => {
    const { user } = requireRole(c, ['teacher']);
    const input = parse(
      z.object({
        kind: z.enum(['identity', 'diploma', 'certificate']),
        fileName: z.string().min(1).max(200),
        sizeBytes: z.number().int().min(1).max(10 * 1024 * 1024, 'Dosya en fazla 10 MB olabilir.'),
        mime: z.enum(['application/pdf', 'image/jpeg', 'image/png'], { error: 'Yalnızca PDF, JPG veya PNG yükleyebilirsiniz.' }),
      }),
      c.body,
    );
    const doc: TeacherDocument = { id: uuid(), kind: input.kind, fileName: input.fileName, sizeBytes: input.sizeBytes, status: 'in_review', note: null, uploadedAt: new Date().toISOString() };
    ((lessonsOf(c.s).documents[user.id] ??= [])).push(doc);
    const p = c.s.teacherProfiles[user.id];
    const step = p?.verification.find((v) => v.step === (input.kind === 'identity' ? 'identity' : input.kind === 'diploma' ? 'education' : 'additional'));
    if (step && step.status !== 'approved') step.status = 'in_review';
    audit(c.s, user, 'teacher.document_uploaded', 'teacher_document', doc.id, { kind: input.kind });
    return doc;
  });
  on('DELETE', '/demo/teacher/documents/:id', (c, [id]) => {
    const { user } = requireRole(c, ['teacher']);
    const L = lessonsOf(c.s);
    const list = L.documents[user.id] ?? [];
    const doc = list.find((d) => d.id === id);
    if (!doc) throw E.notFound();
    if (doc.status === 'approved') throw E.conflict('Onaylanmış belge silinemez.');
    L.documents[user.id] = list.filter((d) => d !== doc);
    return undefined;
  });

  /* veli / öğrenci */
  on('GET', '/demo/parent/payments', (c) => {
    const { user } = requireRole(c, ['parent']);
    const L = lessonsOf(c.s);
    const items = L.payments
      .filter((p) => p.parentUserId === user.id)
      .map((p) => {
        const b = L.bookings.find((x) => x.id === p.bookingId)!;
        return { id: p.id, bookingId: b.id, description: p.description, teacherName: b.teacherName, startAt: b.startAt, amountKurus: p.amountKurus, status: p.status, createdAt: p.createdAt, refundedAt: p.refundedAt };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const paid = items.filter((x) => x.status === 'paid').reduce((a, x) => a + x.amountKurus, 0);
    const refunded = items.filter((x) => x.status === 'refunded').reduce((a, x) => a + x.amountKurus, 0);
    return { items, totals: { paidKurus: paid, refundedKurus: refunded } };
  });
  on('GET', '/demo/progress', (c) => {
    const { user } = requireUser(c);
    let studentId = c.query.get('studentId');
    if (user.roles.includes('student')) studentId = c.s.students.find((x) => x.userId === user.id)?.id ?? null;
    else if (!user.roles.includes('parent') || !c.s.students.some((x) => x.id === studentId && x.parentUserId === user.id)) throw E.notFound();
    const L = lessonsOf(c.s);
    const lessons = L.bookings.filter((b) => b.studentId === studentId && b.status === 'completed').sort((a, b) => a.startAt.localeCompare(b.startAt));
    const homework = lessons.flatMap((b) => (b.summary?.status === 'approved' ? b.summary.homework.map((x) => ({ ...x, bookingId: b.id, subject: b.subject.name })) : []));
    const topics = lessons.flatMap((b) => (b.summary?.status === 'approved' ? b.summary.topics.map((t) => ({ topic: t, subject: b.subject.name, at: b.startAt })) : []));
    return {
      studentId,
      completedLessons: lessons.length,
      totalMinutes: lessons.reduce((a, b) => a + b.durationMin, 0),
      homeworkDone: homework.filter((x) => x.done).length,
      homeworkTotal: homework.length,
      topics,
      summaries: lessons
        .filter((b) => b.summary?.status === 'approved')
        .reverse()
        .map((b) => ({ bookingId: b.id, startAt: b.startAt, teacherName: b.teacherName, subject: b.subject.name, topics: b.summary!.topics, notes: b.summary!.notes, aiAssisted: b.summary!.aiAssisted })),
      homework: homework.sort((a, b) => b.dueAt.localeCompare(a.dueAt)),
    };
  });

  /* yönetim */
  on('GET', '/demo/admin/approvals', (c) => {
    requireRole(c, STAFF);
    return { items: lessonsOf(c.s).applications };
  });
  on('POST', '/demo/admin/approvals/:id', (c, [id]) => {
    const { user } = requireRole(c, ['super_admin', 'admin']);
    const input = parse(
      z.object({ decision: z.enum(['approved', 'rejected']), reason: z.string().trim().max(500).optional() }).refine((v) => v.decision === 'approved' || (v.reason?.length ?? 0) >= 10, {
        message: 'Ret gerekçesini öğretmene iletilecek şekilde yazın (en az 10 karakter).',
        path: ['reason'],
      }),
      c.body,
    );
    const app = lessonsOf(c.s).applications.find((a) => a.teacherUserId === id);
    if (!app) throw E.notFound();
    if (app.status !== 'in_review') throw E.conflict('Bu başvuru zaten sonuçlandırıldı.');
    app.status = input.decision;
    app.decisionReason = input.reason ?? null;
    for (const d of app.documents) d.status = input.decision;
    audit(c.s, user, `teacher.application_${input.decision}`, 'teacher_profile', id!, { reason: input.reason ?? null });
    return app;
  });
  on('GET', '/demo/admin/finance', (c) => {
    requireRole(c, STAFF);
    const L = lessonsOf(c.s);
    const paid = L.payments.filter((p) => p.status === 'paid');
    const sum = (k: 'amountKurus' | 'platformCommissionKurus' | 'providerFeeKurus' | 'teacherNetKurus', rows = paid) => rows.reduce((a, p) => a + p[k], 0);
    const byTeacher = new Map<string, { teacherName: string; lessons: number; grossKurus: number; netKurus: number }>();
    for (const p of paid) {
      const b = L.bookings.find((x) => x.id === p.bookingId)!;
      const r = byTeacher.get(p.teacherUserId) ?? { teacherName: b.teacherName, lessons: 0, grossKurus: 0, netKurus: 0 };
      r.lessons++;
      r.grossKurus += p.amountKurus;
      r.netKurus += p.teacherNetKurus;
      byTeacher.set(p.teacherUserId, r);
    }
    return {
      totals: {
        grossKurus: sum('amountKurus'),
        commissionKurus: sum('platformCommissionKurus'),
        providerFeeKurus: sum('providerFeeKurus'),
        teacherNetKurus: sum('teacherNetKurus'),
        refundedKurus: L.payments.filter((p) => p.status === 'refunded').reduce((a, p) => a + p.amountKurus, 0),
      },
      byTeacher: [...byTeacher.values()].sort((a, b) => b.grossKurus - a.grossKurus),
      payments: [...L.payments].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    };
  });
}

export function lessonStats(s: HostState) {
  const L = lessonsOf(s);
  const now = Date.now();
  const inDays = (d: number) => L.bookings.filter((b) => b.status !== 'cancelled' && Math.abs(new Date(b.startAt).getTime() - now) <= d * 86400_000).length;
  const total = L.bookings.length;
  const cancelled = L.bookings.filter((b) => b.status === 'cancelled').length;
  return {
    bookings: { day: inDays(1), week: inDays(7), month: inDays(30), completed: L.bookings.filter((b) => b.status === 'completed').length, cancellationRate: total ? Math.round((cancelled / total) * 100) : 0 },
    pendingApprovals: L.applications.filter((a) => a.status === 'in_review').length,
  };
}
