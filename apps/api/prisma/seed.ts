/**
 * Seed verisi.
 *  - Referans veriler (sınıf seviyeleri, kategoriler, dersler, komisyon kuralları, şablon anahtarları,
 *    sistem ayarları, özellik bayrakları) her ortamda idempotent olarak yüklenir.
 *  - Süper yönetici yalnızca SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD verilirse oluşturulur.
 *  - Demo veriler (öğretmen, veli, öğrenci, geçmiş ders ve yorumlar) yalnızca SEED_DEMO=true ve
 *    üretim dışı ortamda yüklenir. Tüm demo hesapları @demo.odak.local alan adını kullanır.
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { randomBytes } from 'node:crypto';
import { DEFAULT_COMMISSION_TIERS, DEFAULT_TEACHER_REFERRED_RATE_BPS, GRADE_LEVEL_CODES, GRADE_LEVEL_LABELS } from '@odak/shared';
import { PrismaClient, type ExamGoal } from '../src/generated/prisma/client';
import { hashPassword } from '../src/infrastructure/security/password';
import { profileCompleteness, rankingScore, slugify } from '../src/modules/teachers/ranking';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const STAGE: Record<string, string> = { ilkokul: 'İlkokul', ortaokul: 'Ortaokul', lise: 'Lise' };

const CATALOG: { slug: string; name: string; subjects: [string, string][] }[] = [
  { slug: 'sinav-hazirlik', name: 'Sınav Hazırlık', subjects: [['lgs-matematik', 'LGS Matematik'], ['lgs-fen-bilimleri', 'LGS Fen Bilimleri'], ['lgs-turkce', 'LGS Türkçe'], ['tyt-matematik', 'TYT Matematik'], ['ayt-matematik', 'AYT Matematik'], ['ayt-fizik', 'AYT Fizik'], ['ayt-kimya', 'AYT Kimya'], ['ayt-biyoloji', 'AYT Biyoloji'], ['tyt-turkce', 'TYT Türkçe'], ['ayt-edebiyat', 'AYT Edebiyat']] },
  { slug: 'fen-ve-matematik', name: 'Fen ve Matematik', subjects: [['matematik', 'Matematik'], ['geometri', 'Geometri'], ['fizik', 'Fizik'], ['kimya', 'Kimya'], ['biyoloji', 'Biyoloji'], ['fen-bilimleri', 'Fen Bilimleri']] },
  { slug: 'dil-ve-edebiyat', name: 'Dil ve Edebiyat', subjects: [['turkce', 'Türkçe'], ['edebiyat', 'Türk Dili ve Edebiyatı'], ['ingilizce', 'İngilizce'], ['almanca', 'Almanca']] },
  { slug: 'sosyal-bilimler', name: 'Sosyal Bilimler', subjects: [['tarih', 'Tarih'], ['cografya', 'Coğrafya'], ['felsefe', 'Felsefe'], ['sosyal-bilgiler', 'Sosyal Bilgiler']] },
  { slug: 'ilkokul-destek', name: 'İlkokul Destek', subjects: [['ilkokul-matematik', 'İlkokul Matematik'], ['okuma-yazma', 'Okuma Yazma']] },
  { slug: 'yazilim-ve-teknoloji', name: 'Yazılım ve Teknoloji', subjects: [['kodlama', 'Kodlama (Scratch / Python)']] },
];

const WHATSAPP_TEMPLATES: { key: string; category: 'utility' | 'marketing'; body: string; vars: string[] }[] = [
  { key: 'parent_welcome', category: 'utility', body: 'Merhaba {{1}}, Odak’a hoş geldiniz! Öğrenci profilinizi oluşturarak öğretmen aramaya başlayabilirsiniz.', vars: ['ad'] },
  { key: 'booking_confirmed', category: 'utility', body: '{{1}} ile {{2}} tarihli dersiniz onaylandı. Ders bağlantısı panelinizde.', vars: ['ogretmen', 'tarih'] },
  { key: 'payment_confirmed', category: 'utility', body: '{{1}} tutarındaki ödemeniz alındı. Teşekkür ederiz.', vars: ['tutar'] },
  { key: 'lesson_reminder', category: 'utility', body: 'Hatırlatma: {{1}} dersi {{2}} başlayacak.', vars: ['ders', 'zaman'] },
  { key: 'lesson_rescheduled', category: 'utility', body: '{{1}} dersinizin saati {{2}} olarak güncellendi.', vars: ['ders', 'tarih'] },
  { key: 'lesson_cancelled', category: 'utility', body: '{{1}} tarihli dersiniz iptal edildi. Ayrıntılar panelinizde.', vars: ['tarih'] },
  { key: 'lesson_summary_ready', category: 'utility', body: '{{1}} için ders özeti hazır. Gelişim karnesini panelinizden inceleyebilirsiniz.', vars: ['ogrenci'] },
  { key: 'homework_assigned', category: 'utility', body: '{{1}} için yeni ödev: {{2}}', vars: ['ogrenci', 'baslik'] },
  { key: 'support_update', category: 'utility', body: 'Destek talebiniz güncellendi: {{1}}', vars: ['durum'] },
  { key: 'teacher_new_booking', category: 'utility', body: 'Yeni rezervasyon: {{1}} – {{2}}', vars: ['ogrenci', 'tarih'] },
  { key: 'teacher_payout', category: 'utility', body: '{{1}} tutarındaki hakedişiniz işleme alındı.', vars: ['tutar'] },
  { key: 'teacher_verification_result', category: 'utility', body: 'Profil doğrulama sonucunuz: {{1}}', vars: ['sonuc'] },
];

async function seedReference() {
  for (const [i, code] of GRADE_LEVEL_CODES.entries()) {
    const stageKey = code.split('_')[0]!;
    await prisma.gradeLevel.upsert({
      where: { code },
      update: { name: GRADE_LEVEL_LABELS[code], sortOrder: i },
      create: { code, name: GRADE_LEVEL_LABELS[code], stage: STAGE[stageKey] ?? (code === 'mezun' ? 'Lise' : code === 'universite' ? 'Üniversite' : 'Yetişkin'), sortOrder: i },
    });
  }
  for (const [ci, cat] of CATALOG.entries()) {
    const category = await prisma.category.upsert({ where: { slug: cat.slug }, update: { name: cat.name, sortOrder: ci }, create: { slug: cat.slug, name: cat.name, sortOrder: ci } });
    for (const [si, [slug, name]] of cat.subjects.entries()) {
      await prisma.subject.upsert({
        where: { slug },
        update: { name, categoryId: category.id, sortOrder: ci * 100 + si },
        create: { slug, name, categoryId: category.id, sortOrder: ci * 100 + si, seoTitle: `${name} Özel Ders | Odak`, seoDescription: `Doğrulanmış öğretmenlerle online ${name.toLocaleLowerCase('tr-TR')} özel dersi. Öğretmenleri karşılaştırın, tanışma dersiyle başlayın.` },
      });
    }
  }
  if ((await prisma.commissionRule.count({ where: { teacherId: null, validTo: null } })) === 0) {
    await prisma.commissionRule.createMany({
      data: [
        ...DEFAULT_COMMISSION_TIERS.map((t) => ({ type: 'tiered' as const, minLesson: t.minLesson, maxLesson: t.maxLesson, rateBps: t.rateBps })),
        { type: 'teacher_referred' as const, minLesson: 1, maxLesson: null, rateBps: DEFAULT_TEACHER_REFERRED_RATE_BPS },
      ],
    });
  }
  for (const t of WHATSAPP_TEMPLATES) {
    // Meta onayı alınana kadar şablonlar pasif tutulur.
    await prisma.whatsAppTemplate.upsert({
      where: { key: t.key },
      update: { bodyPreview: t.body, variables: t.vars },
      create: { key: t.key, metaName: t.key, category: t.category, bodyPreview: t.body, variables: t.vars, isActive: false },
    });
  }
  const settings: [string, unknown, string][] = [
    ['reminders.offsets_minutes', [1440, 60, 15], 'Ders hatırlatma zamanları (dakika önce)'],
    ['booking.trial_duration_minutes', 30, 'Tanışma dersi süresi'],
    ['booking.cancellation_free_hours', 24, 'Ücretsiz iptal için dersten önce en az kaç saat'],
    ['booking.pending_payment_ttl_minutes', 15, 'Ödeme bekleyen rezervasyonun slotu tutma süresi'],
  ];
  for (const [key, value, description] of settings) {
    await prisma.systemSetting.upsert({ where: { key }, update: { description }, create: { key, value: value as never, description } });
  }
  const flags: [string, boolean, string][] = [
    ['ai_lesson_summaries', false, 'AI destekli ders özeti taslağı (izin ve öğretmen onayı gerekir)'],
    ['lesson_recording', false, 'Zoom ders kaydı — hukuki değerlendirme ve açık rıza olmadan açılmamalı'],
    ['whatsapp_notifications', false, 'WhatsApp Business Cloud API bildirimleri'],
    ['in_person_lessons', false, 'Yüz yüze ders rezervasyonu'],
  ];
  for (const [key, enabled, description] of flags) {
    await prisma.featureFlag.upsert({ where: { key }, update: { description }, create: { key, enabled, description } });
  }
}

async function seedAdmin() {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password) {
    console.log('ℹ  SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD verilmedi; süper yönetici oluşturulmadı.');
    return;
  }
  if (password.length < 12) throw new Error('SEED_ADMIN_PASSWORD en az 12 karakter olmalı.');
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return;
  await prisma.user.create({
    data: {
      email,
      emailVerifiedAt: new Date(),
      passwordHash: await hashPassword(password),
      passwordChangedAt: new Date(),
      firstName: 'Platform',
      lastName: 'Yöneticisi',
      roles: { create: [{ role: 'super_admin' }] },
      preferences: { create: {} },
    },
  });
  console.log(`✔ Süper yönetici oluşturuldu: ${email} (ilk girişte iki adımlı doğrulama kurulumu zorunludur)`);
}

interface DemoTeacher {
  first: string;
  last: string;
  headline: string;
  bio: string;
  style: string;
  years: number;
  edu: [string, string, string, number];
  city: string;
  rate: number;
  subjects: string[];
  grades: string[];
  exams: ExamGoal[];
  identity: boolean;
  education: boolean;
  experience: boolean;
  ratings: number[];
}

const DEMO_TEACHERS: DemoTeacher[] = [
  { first: 'Elif', last: 'Aydın', headline: 'LGS matematikte konu eksiklerini kalıcı olarak kapatan öğretmen', bio: 'Sekiz yıldır ortaokul öğrencileriyle çalışıyorum. Önce öğrencinin eksiklerini tanışma dersinde birlikte belirliyor, ardından haftalık küçük hedeflerle ilerliyoruz. Velilere her ders sonrası kısa ve anlaşılır bir özet paylaşıyorum.', style: 'Soru çözümünden önce kavramı görselleştiriyor, her ders sonunda 10 dakikalık tekrar yapıyoruz.', years: 8, edu: ['Boğaziçi Üniversitesi', 'İlköğretim Matematik Öğretmenliği', 'Lisans', 2017], city: 'İstanbul', rate: 75000, subjects: ['lgs-matematik', 'matematik'], grades: ['ortaokul_6', 'ortaokul_7', 'ortaokul_8'], exams: ['lgs', 'okul_destek'], identity: true, education: true, experience: true, ratings: [5, 5, 4, 5, 5, 5] },
  { first: 'Mehmet', last: 'Kaya', headline: 'AYT fizikte problem çözme stratejileri', bio: 'Fizik mühendisliği mezunuyum, on iki yıldır lise ve mezun öğrencilere YKS fiziği anlatıyorum. Formül ezberi yerine olayın mantığını kurmayı ve sınavda zaman yönetimini önemsiyorum. Her öğrenciye deneme analizi yapıyorum.', style: 'Konu anlatımı → çözümlü örnek → öğrencinin tek başına çözdüğü sorular → hata analizi.', years: 12, edu: ['Orta Doğu Teknik Üniversitesi', 'Fizik Mühendisliği', 'Lisans', 2013], city: 'Ankara', rate: 90000, subjects: ['ayt-fizik', 'fizik'], grades: ['lise_11', 'lise_12', 'mezun'], exams: ['yks_ayt'], identity: true, education: true, experience: true, ratings: [5, 4, 5, 5] },
  { first: 'Zeynep', last: 'Demir', headline: 'İngilizce konuşma ve YDT hazırlık', bio: 'İngiliz Dili ve Edebiyatı mezunuyum; dil okullarında ve özel derslerde altı yıl deneyimim var. Konuşma pratiği ile dilbilgisini dengeli ilerletiyor, YDT öğrencileriyle düzenli kelime ve okuma çalışmaları yapıyorum.', style: 'Derslerin yarısı konuşma pratiği; öğrencinin ilgi alanına göre seçilmiş metinlerle çalışıyoruz.', years: 6, edu: ['Hacettepe Üniversitesi', 'İngiliz Dili ve Edebiyatı', 'Lisans', 2019], city: 'İzmir', rate: 65000, subjects: ['ingilizce'], grades: ['ortaokul_7', 'ortaokul_8', 'lise_9', 'lise_10', 'lise_11', 'lise_12', 'yetiskin'], exams: ['yks_ydt', 'yabanci_dil'], identity: true, education: true, experience: false, ratings: [5, 5, 4] },
  { first: 'Burak', last: 'Şahin', headline: 'TYT–AYT matematik: temelden ileri seviyeye', bio: 'Matematik öğretmeniyim ve dokuz yıldır YKS hazırlık öğrencileriyle çalışıyorum. Öğrencinin seviyesine göre kişisel çalışma programı hazırlıyor, her hafta küçük denemelerle ilerlemeyi ölçüyorum.', style: 'Kişisel çalışma programı, haftalık mini deneme ve düzenli veli bilgilendirmesi.', years: 9, edu: ['Marmara Üniversitesi', 'Matematik Öğretmenliği', 'Lisans', 2016], city: 'İstanbul', rate: 85000, subjects: ['tyt-matematik', 'ayt-matematik', 'geometri'], grades: ['lise_10', 'lise_11', 'lise_12', 'mezun'], exams: ['yks_tyt', 'yks_ayt'], identity: true, education: true, experience: true, ratings: [5, 4, 4, 5, 4] },
  { first: 'Ayşe', last: 'Yıldız', headline: 'LGS Fen Bilimleri: deney mantığıyla öğrenme', bio: 'Fen bilimleri öğretmeniyim. Beş yıldır ortaokul öğrencilerine LGS hazırlığı yaptırıyorum. Günlük hayattan örneklerle konuyu somutlaştırıyor, yeni nesil sorulara özel strateji çalışıyoruz.', style: 'Her konuda kısa bir günlük hayat örneği, ardından yeni nesil soru çözümü.', years: 5, edu: ['Ege Üniversitesi', 'Fen Bilgisi Öğretmenliği', 'Lisans', 2020], city: 'İzmir', rate: 60000, subjects: ['lgs-fen-bilimleri', 'fen-bilimleri'], grades: ['ortaokul_5', 'ortaokul_6', 'ortaokul_7', 'ortaokul_8'], exams: ['lgs'], identity: true, education: false, experience: false, ratings: [5, 4] },
  { first: 'Can', last: 'Öztürk', headline: 'Çocuklar için Scratch ve Python ile kodlama', bio: 'Bilgisayar mühendisiyim; dört yıldır 9–15 yaş arası öğrencilere kodlama öğretiyorum. Oyun ve küçük projelerle algoritmik düşünmeyi geliştiriyoruz. Her ay öğrencinin yaptığı projeyi veliyle paylaşıyoruz.', style: 'Proje tabanlı: her ders sonunda çalışan küçük bir program.', years: 4, edu: ['İstanbul Teknik Üniversitesi', 'Bilgisayar Mühendisliği', 'Lisans', 2021], city: 'İstanbul', rate: 70000, subjects: ['kodlama'], grades: ['ilkokul_4', 'ortaokul_5', 'ortaokul_6', 'ortaokul_7', 'ortaokul_8', 'lise_9'], exams: ['diger'], identity: true, education: true, experience: false, ratings: [] },
  { first: 'Selin', last: 'Arslan', headline: 'TYT Türkçe ve paragraf hızlandırma', bio: 'Türk Dili ve Edebiyatı öğretmeniyim. Yedi yıldır paragraf ve dil bilgisi konularında öğrencilerin hız ve doğruluğunu artırmaya odaklanıyorum. Okuma alışkanlığı kazandırmak için kişisel kitap listeleri hazırlıyorum.', style: 'Süre tutarak paragraf çalışması, hata türü analizi ve okuma planı.', years: 7, edu: ['Ankara Üniversitesi', 'Türk Dili ve Edebiyatı Öğretmenliği', 'Lisans', 2018], city: 'Ankara', rate: 60000, subjects: ['tyt-turkce', 'ayt-edebiyat', 'turkce'], grades: ['lise_9', 'lise_10', 'lise_11', 'lise_12', 'mezun'], exams: ['yks_tyt', 'yks_ayt', 'okul_destek'], identity: true, education: true, experience: true, ratings: [4, 5, 5] },
  { first: 'Emre', last: 'Koç', headline: 'AYT Kimya: konu anlatımı ve soru bankası çözümü', bio: 'Kimya öğretmeniyim ve üç yıldır lise öğrencileriyle birebir çalışıyorum. Organik kimya ve mol hesaplamaları gibi zorlanılan konularda adım adım ilerliyoruz.', style: 'Konu özeti, adım adım çözüm, ardından ödev olarak seçilmiş sorular.', years: 3, edu: ['Gazi Üniversitesi', 'Kimya Öğretmenliği', 'Lisans', 2022], city: 'Bursa', rate: 55000, subjects: ['ayt-kimya', 'kimya'], grades: ['lise_10', 'lise_11', 'lise_12'], exams: ['yks_ayt', 'okul_destek'], identity: false, education: false, experience: false, ratings: [] },
];

async function seedDemo() {
  if (process.env.SEED_DEMO !== 'true') return;
  if (process.env.NODE_ENV === 'production') throw new Error('Üretim ortamında demo verisi yüklenemez.');
  if (await prisma.user.findUnique({ where: { email: 'veli@demo.odak.local' } })) {
    console.log('ℹ  Demo verisi zaten yüklü.');
    return;
  }
  const demoPassword = process.env.SEED_DEMO_PASSWORD ?? 'Demo-Parola-2026';
  const passwordHash = await hashPassword(demoPassword);
  const subjects = new Map((await prisma.subject.findMany()).map((s) => [s.slug, s.id]));

  const parent = await prisma.user.create({
    data: {
      email: 'veli@demo.odak.local', emailVerifiedAt: new Date(), passwordHash, firstName: 'Deniz', lastName: 'Çelik',
      roles: { create: [{ role: 'parent' }] }, preferences: { create: {} }, parentProfile: { create: { city: 'İstanbul' } },
      consents: { create: [{ type: 'terms_of_use', granted: true, version: 'demo', source: 'seed' }, { type: 'kvkk_notice_ack', granted: true, version: 'demo', source: 'seed' }] },
    },
  });
  const studentUser = await prisma.user.create({
    data: { username: 'ece.demo', passwordHash, firstName: 'Ece', lastName: 'Çelik', roles: { create: [{ role: 'student', grantedById: parent.id }] }, preferences: { create: { notifyEmail: false } } },
  });
  const student = await prisma.studentProfile.create({
    data: {
      userId: studentUser.id, firstName: 'Ece', lastName: 'Çelik', birthDate: new Date('2012-04-18T00:00:00Z'), gradeLevelCode: 'ortaokul_8', examGoal: 'lgs', schoolType: 'devlet',
      createdByUserId: parent.id, guardians: { create: { parentUserId: parent.id } },
    },
  });
  await prisma.studentProfile.create({
    data: { firstName: 'Kerem', lastName: 'Çelik', birthDate: new Date('2008-09-02T00:00:00Z'), gradeLevelCode: 'lise_12', examGoal: 'yks_ayt', createdByUserId: parent.id, guardians: { create: { parentUserId: parent.id } } },
  });

  let dayOffset = 60;
  for (const t of DEMO_TEACHERS) {
    const email = `${slugify(t.first)}.${slugify(t.last)}@demo.odak.local`;
    const user = await prisma.user.create({
      data: { email, emailVerifiedAt: new Date(), passwordHash, firstName: t.first, lastName: t.last, roles: { create: [{ role: 'teacher' }] }, preferences: { create: {} } },
    });
    const profile = await prisma.teacherProfile.create({
      data: {
        userId: user.id,
        slug: `${slugify(`${t.first} ${t.last}`)}-${randomBytes(2).toString('hex')}`,
        headline: t.headline, bio: t.bio, teachingStyle: t.style, experienceYears: t.years,
        educationSummary: `${t.edu[0]} · ${t.edu[1]}`, city: t.city, offersOnline: true, offersInPerson: false,
        hourlyRateKurus: t.rate, trialPricePolicy: 'free', lessonDurations: [40, 60, 90],
        isPublished: true, publishedAt: new Date(),
        identityVerified: t.identity, educationVerified: t.education, experienceReviewed: t.experience,
        educations: { create: { institution: t.edu[0], department: t.edu[1], degree: t.edu[2], endYear: t.edu[3], isVerified: t.education } },
        subjects: { create: t.subjects.map((s) => ({ subjectId: subjects.get(s)! })) },
        gradeLevels: { create: t.grades.map((g) => ({ gradeLevelCode: g })) },
        examGoals: { create: t.exams.map((e) => ({ examGoal: e })) },
        verifications: {
          create: [
            { step: 'email', status: 'approved' },
            { step: 'phone', status: 'not_started' },
            { step: 'identity', status: t.identity ? 'approved' : 'not_started' },
            { step: 'education', status: t.education ? 'approved' : 'not_started' },
            { step: 'additional', status: 'not_started' },
            { step: 'admin_approval', status: 'approved' },
          ],
        },
      },
    });
    // Geçmiş tamamlanmış dersler + yorumlar (demo). Yorumlar yalnızca tamamlanmış derse bağlanabilir.
    for (const [i, rating] of t.ratings.entries()) {
      const starts = new Date(Date.now() - (dayOffset + i * 3) * 86_400_000);
      starts.setUTCHours(15, 0, 0, 0);
      const booking = await prisma.booking.create({
        data: {
          teacherId: profile.id, studentId: student.id, bookedByUserId: parent.id, lessonType: i === 0 ? 'trial' : 'regular', status: 'completed',
          startsAt: starts, endsAt: new Date(starts.getTime() + 60 * 60_000), priceKurus: i === 0 ? 0 : t.rate, idempotencyKey: `demo-${profile.id}-${i}`,
          statusHistory: { create: [{ toStatus: 'confirmed' }, { fromStatus: 'confirmed', toStatus: 'completed' }] },
        },
      });
      await prisma.review.create({
        data: {
          bookingId: booking.id, teacherId: profile.id, studentId: student.id, authorUserId: parent.id, rating, status: 'published',
          comment: rating === 5 ? 'Çok sabırlı ve anlaşılır anlatıyor, ders sonrası özetler çok faydalı.' : 'Dersler verimli geçiyor, düzenli ödev takibi yapıyor.',
        },
      });
    }
    dayOffset += 20;
    const avg = t.ratings.length ? Math.round((t.ratings.reduce((a, b) => a + b, 0) / t.ratings.length) * 100) : 0;
    const completeness = profileCompleteness({ headline: t.headline, bio: t.bio, photoKey: null, introVideoUrl: null, hourlyRateKurus: t.rate, subjectCount: t.subjects.length, gradeCount: t.grades.length, teachingStyle: t.style });
    await prisma.teacherProfile.update({
      where: { id: profile.id },
      data: {
        ratingAvgX100: avg, ratingCount: t.ratings.length, completedLessonCount: t.ratings.length,
        rankingScore: rankingScore({ identityVerified: t.identity, educationVerified: t.education, experienceReviewed: t.experience, ratingAvgX100: avg, ratingCount: t.ratings.length, completedLessonCount: t.ratings.length, experienceYears: t.years, completeness: completeness.ratio }),
      },
    });
    if (t.ratings.length) {
      await prisma.teacherStudentRelation.create({ data: { teacherId: profile.id, studentId: student.id, paidLessonCount: t.ratings.length - 1, firstLessonAt: new Date(Date.now() - dayOffset * 86_400_000) } });
    }
  }
  console.log(`✔ Demo verisi yüklendi. Ortak demo parolası: ${demoPassword}`);
  console.log('   Veli: veli@demo.odak.local · Öğrenci: ece.demo · Öğretmen: elif.aydin@demo.odak.local');
}

async function main() {
  await seedReference();
  console.log('✔ Referans veriler yüklendi.');
  await seedAdmin();
  await seedDemo();
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
