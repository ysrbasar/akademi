import { BadgeCheck, CalendarClock, Clock, GraduationCap, MapPin, MonitorPlay, Star, Users } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BookingCta } from '@/components/teachers/booking-cta';
import { Rating, VerificationBadges } from '@/components/teachers/teacher-card';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { serverGet } from '@/lib/api';
import { EXAM_LABELS, formatTl, SITE } from '@/lib/site';
import type { TeacherDetail } from '@/lib/types';

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  if (!/^[a-z0-9-]{3,80}$/.test(slug)) return null;
  return serverGet<TeacherDetail>(`/teachers/${slug}`, 120);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await load((await params).slug);
  if (!t) return { title: 'Öğretmen bulunamadı', robots: { index: false } };
  const subjects = t.subjects.map((s) => s.name).join(', ');
  return {
    title: `${t.displayName} — ${subjects} özel ders`,
    description: `${t.headline ?? ''} ${t.experienceYears} yıl deneyim. ${t.offersOnline ? 'Online' : ''} özel ders, ${formatTl(t.hourlyRateKurus)}/saat.`.trim(),
    alternates: { canonical: `/ogretmen/${t.slug}` },
    openGraph: { title: `${t.displayName} | ${SITE.name}`, type: 'profile' },
  };
}

const DATE = new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' });

export default async function TeacherProfilePage({ params }: Props) {
  const t = await load((await params).slug);
  if (!t) notFound();

  // Kişisel iletişim bilgisi içermeyen yapılandırılmış veri.
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: t.displayName,
    jobTitle: 'Özel ders öğretmeni',
    description: t.headline,
    knowsAbout: t.subjects.map((s) => s.name),
    url: `${SITE.url}/ogretmen/${t.slug}`,
    ...(t.ratingCount > 0 && t.rating ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: t.rating, reviewCount: t.ratingCount, bestRating: 5 } } : {}),
  };

  return (
    <div className="container-page py-8 sm:py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <nav aria-label="Konum" className="text-sm text-muted">
        <Link href="/ogretmenler" className="hover:text-brand-700">Öğretmenler</Link>
        {t.subjects[0] && (
          <>
            {' / '}
            <Link href={`/ogretmenler?subject=${t.subjects[0].slug}`} className="hover:text-brand-700">{t.subjects[0].name}</Link>
          </>
        )}
        {' / '}
        <span className="text-ink-700">{t.displayName}</span>
      </nav>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card>
            <CardContent className="flex flex-col gap-5 sm:flex-row">
              <Avatar text={t.initials} size="xl" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-extrabold">{t.displayName}</h1>
                  {t.badges.platformTeacher && <Badge tone="brand"><BadgeCheck aria-hidden /> Platform öğretmeni</Badge>}
                </div>
                <p className="mt-1 text-[15px] text-ink-600">{t.headline}</p>
                <Rating value={t.rating} count={t.ratingCount} className="mt-2" />
                <div className="mt-4"><VerificationBadges badges={t.badges} /></div>
                <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-600">
                  <li className="flex items-center gap-1.5"><Users className="size-4 text-ink-400" aria-hidden />{t.experienceYears} yıl deneyim</li>
                  <li className="flex items-center gap-1.5"><MonitorPlay className="size-4 text-ink-400" aria-hidden />{[t.offersOnline && 'Online', t.offersInPerson && 'Yüz yüze'].filter(Boolean).join(' · ')}</li>
                  {t.city && <li className="flex items-center gap-1.5"><MapPin className="size-4 text-ink-400" aria-hidden />{t.city}</li>}
                  <li className="flex items-center gap-1.5"><CalendarClock className="size-4 text-ink-400" aria-hidden />{t.completedLessonCount} tamamlanan ders</li>
                </ul>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Hakkında</CardTitle></CardHeader>
            <CardContent className="space-y-5">
              <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink-700">{t.bio}</p>
              {t.teachingStyle && (
                <div>
                  <h3 className="text-sm font-bold">Ders anlatım yöntemi</h3>
                  <p className="mt-1.5 whitespace-pre-line text-[15px] leading-relaxed text-ink-700">{t.teachingStyle}</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Verdiği dersler ve seviyeler</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">{t.subjects.map((s) => <Badge key={s.slug} tone="brand" className="px-3 py-1 text-sm">{s.name}</Badge>)}</div>
              <div className="flex flex-wrap gap-2">{t.examGoals.map((e) => <Badge key={e} tone="accent">{EXAM_LABELS[e] ?? e}</Badge>)}</div>
              <div className="flex flex-wrap gap-2">{t.gradeLevels.map((g) => <Badge key={g.code}>{g.name}</Badge>)}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Eğitim</CardTitle></CardHeader>
            <CardContent>
              {t.educations.length === 0 ? (
                <p className="text-sm text-muted">Eğitim bilgisi henüz eklenmedi.</p>
              ) : (
                <ul className="space-y-4">
                  {t.educations.map((e, i) => (
                    <li key={i} className="flex gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600"><GraduationCap className="size-5" aria-hidden /></span>
                      <div>
                        <p className="font-semibold">{e.institution}</p>
                        <p className="text-sm text-muted">{[e.department, e.degree, e.endYear && `${e.endYear} mezunu`].filter(Boolean).join(' · ')}</p>
                        {e.isVerified ? <Badge tone="success" className="mt-1.5"><BadgeCheck aria-hidden /> Belge ile doğrulandı</Badge> : <Badge className="mt-1.5">Öğretmen beyanı</Badge>}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Değerlendirmeler</CardTitle>
              <Rating value={t.rating} count={t.ratingCount} />
            </CardHeader>
            <CardContent>
              {t.reviews.length === 0 ? (
                <EmptyState compact icon={Star} title="Henüz değerlendirme yok" description="Değerlendirmeler yalnızca tamamlanmış derslerden sonra yazılabilir." />
              ) : (
                <ul className="divide-y divide-ink-100">
                  {t.reviews.map((r) => (
                    <li key={r.id} className="py-4 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between">
                        <div className="flex gap-0.5" aria-label={`5 üzerinden ${r.rating}`}>
                          {Array.from({ length: 5 }).map((_, i) => <Star key={i} className={`size-4 ${i < r.rating ? 'fill-accent-400 text-accent-400' : 'text-ink-200'}`} aria-hidden />)}
                        </div>
                        <span className="text-xs text-muted">{DATE.format(new Date(r.createdAt))}</span>
                      </div>
                      {r.comment && <p className="mt-2 text-[15px] text-ink-700">{r.comment}</p>}
                      <p className="mt-1 text-xs text-muted">{r.studentGrade} öğrencisi · Tamamlanmış ders</p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Card>
            <CardContent>
              <p className="text-3xl font-extrabold">{formatTl(t.hourlyRateKurus)}<span className="text-base font-medium text-muted"> / saat</span></p>
              {t.freeTrial && <p className="mt-1 text-sm font-semibold text-success-700">30 dakikalık tanışma dersi ücretsiz</p>}
              <ul className="mt-5 space-y-2 text-sm text-ink-600">
                <li className="flex items-center gap-2"><Clock className="size-4 text-ink-400" aria-hidden />Ders süreleri: {t.lessonDurations.join(', ')} dk</li>
                <li className="flex items-center gap-2"><MonitorPlay className="size-4 text-ink-400" aria-hidden />Online dersler Zoom üzerinden</li>
              </ul>
              <BookingCta teacherName={t.displayName} slug={t.slug} freeTrial={t.freeTrial} />
              <p className="mt-4 text-xs leading-relaxed text-muted">Ödeme bilgileriniz Odak sunucularında saklanmaz. İptal ve iade koşulları rezervasyondan önce gösterilir.</p>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
