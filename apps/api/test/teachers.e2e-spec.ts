import type { INestApplication } from '@nestjs/common';
import type { PrismaService } from '../src/infrastructure/database/prisma.service';
import { bootApp, newClient, registerParent, registerTeacher, resetData } from './helpers';

let app: INestApplication;
let prisma: PrismaService;

beforeAll(async () => {
  ({ app, prisma } = await bootApp());
  await resetData(prisma);
});
afterAll(async () => app.close());

const PROFILE = {
  headline: 'LGS matematikte deneyimli öğretmen',
  bio: 'On yıldır ortaokul öğrencileriyle çalışıyorum. Eksik konuları tanışma dersinde belirleyip kişisel bir çalışma planı hazırlıyorum.',
  experienceYears: 10,
  city: 'İstanbul',
  offersOnline: true,
  offersInPerson: false,
  hourlyRateKurus: 80000,
};

describe('Öğretmen profili', () => {
  it('kayıtta profil + 6 doğrulama adımı oluşur; profil yayında değildir', async () => {
    const { client } = await registerTeacher(app);
    const me = await client.get('/api/teachers/me/profile').expect(200);
    expect(me.body.isPublished).toBe(false);
    expect(me.body.verification.map((v: { step: string }) => v.step)).toEqual(['email', 'phone', 'identity', 'education', 'additional', 'admin_approval']);
    expect(me.body.slug).toMatch(/^mehmet-ozturk-[0-9a-f]{6}$/);
  });

  it('profil ve ders bilgisi güncellenir; tamamlanma ve sıralama puanı hesaplanır', async () => {
    const { client } = await registerTeacher(app);
    const before = await client.get('/api/teachers/me/profile').expect(200);
    const catalog = await client.get('/api/catalog').expect(200);
    const lgs = catalog.body.categories.flatMap((c: { subjects: { id: string; slug: string }[] }) => c.subjects).find((s: { slug: string }) => s.slug === 'lgs-matematik');
    await client.put('/api/teachers/me/profile', PROFILE).expect(200);
    const after = await client.put('/api/teachers/me/teaching', { subjectIds: [lgs.id], gradeLevels: ['ortaokul_8'], examGoals: ['lgs'] }).expect(200);
    expect(after.body.completeness.percent).toBeGreaterThan(before.body.completeness.percent);
    expect(after.body.subjects[0].slug).toBe('lgs-matematik');
    const db = await prisma.teacherProfile.findUniqueOrThrow({ where: { id: after.body.id } });
    expect(db.rankingScore).toBeGreaterThan(0);
  });

  it('en az bir ders şekli seçilmeli; minimum ücret uygulanır', async () => {
    const { client } = await registerTeacher(app);
    await client.put('/api/teachers/me/profile', { ...PROFILE, offersOnline: false, offersInPerson: false }).expect(400);
    await client.put('/api/teachers/me/profile', { ...PROFILE, hourlyRateKurus: 500 }).expect(400);
  });

  it('veli öğretmen profil uç noktasına yazamaz', async () => {
    const { client } = await registerParent(app);
    await client.put('/api/teachers/me/profile', PROFILE).expect(403);
  });
});

describe('Herkese açık arama', () => {
  beforeAll(async () => {
    // 5 yayında öğretmen hazırla (yönetici onayı Faz 2'de; burada doğrudan DB'den yayınlanır).
    for (let i = 0; i < 5; i++) {
      const { client } = await registerTeacher(app);
      const me = await client.put('/api/teachers/me/profile', { ...PROFILE, hourlyRateKurus: 60000 + i * 10000, experienceYears: i + 1, city: i % 2 ? 'Ankara' : 'İstanbul' }).expect(200);
      await prisma.teacherProfile.update({ where: { id: me.body.id }, data: { isPublished: true, rankingScore: 100 + i, identityVerified: i >= 3, educationVerified: i >= 3 } });
    }
    await registerTeacher(app); // yayında olmayan
  });

  it('yalnızca yayındaki öğretmenler listelenir ve kişisel veri dönmez', async () => {
    const c = await newClient(app);
    const res = await c.get('/api/teachers?limit=30').expect(200);
    expect(res.body.items).toHaveLength(5);
    const item = res.body.items[0];
    expect(item.displayName).toMatch(/^Mehmet Ö\.$/);
    expect(JSON.stringify(res.body)).not.toMatch(/@test\.odak\.local|phone|passwordHash|userId/);
  });

  it('filtreler birlikte çalışır', async () => {
    const c = await newClient(app);
    const res = await c.get('/api/teachers?city=ankara&maxPrice=80000').expect(200);
    expect(res.body.items.every((t: { city: string; hourlyRateKurus: number }) => t.city === 'Ankara' && t.hourlyRateKurus <= 80000)).toBe(true);
    const verified = await c.get('/api/teachers?verifiedOnly=true').expect(200);
    expect(verified.body.items).toHaveLength(2);
  });

  it('cursor sayfalama tekrar ve atlama olmadan tüm sonuçları döner', async () => {
    const c = await newClient(app);
    for (const sort of ['onerilen', 'fiyat_artan', 'fiyat_azalan', 'deneyim']) {
      const seen: string[] = [];
      let cursor: string | null = null;
      do {
        const res: { body: { items: { id: string }[]; nextCursor: string | null } } = await c.get(`/api/teachers?limit=2&sort=${sort}${cursor ? `&cursor=${cursor}` : ''}`).expect(200);
        seen.push(...res.body.items.map((t) => t.id));
        cursor = res.body.nextCursor;
      } while (cursor);
      expect(seen).toHaveLength(5);
      expect(new Set(seen).size).toBe(5);
    }
  });

  it('fiyata göre artan sıralama doğru', async () => {
    const c = await newClient(app);
    const res = await c.get('/api/teachers?sort=fiyat_artan').expect(200);
    const prices = res.body.items.map((t: { hourlyRateKurus: number }) => t.hourlyRateKurus);
    expect(prices).toEqual([...prices].sort((a: number, b: number) => a - b));
  });

  it('geçersiz cursor ve yayında olmayan profil reddedilir', async () => {
    const c = await newClient(app);
    await c.get('/api/teachers?cursor=bozuk').expect(400);
    const hidden = await prisma.teacherProfile.findFirstOrThrow({ where: { isPublished: false } });
    await c.get(`/api/teachers/${hidden.slug}`).expect(404);
  });

  it('profil detayı görüntülenme sayısını artırır', async () => {
    const c = await newClient(app);
    const t = await prisma.teacherProfile.findFirstOrThrow({ where: { isPublished: true } });
    const res = await c.get(`/api/teachers/${t.slug}`).expect(200);
    expect(res.body.bio).toBe(PROFILE.bio);
    const after = await prisma.teacherProfile.findUniqueOrThrow({ where: { id: t.id } });
    expect(after.profileViewCount).toBe(t.profileViewCount + 1);
  });

  it('ana sayfa verisi öne çıkan öğretmenleri ve katalog bilgisini döner', async () => {
    const c = await newClient(app);
    const home = await c.get('/api/public/home').expect(200);
    expect(home.body.featuredTeachers.length).toBeGreaterThan(0);
    expect(home.body.stats.publishedTeachers).toBe(5);
    const catalog = await c.get('/api/catalog').expect(200);
    expect(catalog.body.gradeLevels).toHaveLength(15);
    expect(catalog.body.examGoals.map((e: { code: string }) => e.code)).toContain('lgs');
  });
});
