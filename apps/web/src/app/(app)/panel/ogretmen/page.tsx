'use client';
import { CalendarDays, CheckCircle2, Circle, ClipboardCheck, Eye, FileUp, Pencil, Star, Wallet } from 'lucide-react';
import Link from 'next/link';
import { NextLessonCard } from '@/components/demo/next-lesson';
import { PendingWidget } from '@/components/panel/pending-widget';
import { useOwnTeacherProfile, VERIFICATION_LABELS, VERIFICATION_STATUS } from '@/components/panel/teacher-types';
import { VerifyEmailBanner } from '@/components/panel/verify-email-banner';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PhaseBadge } from '@/components/ui/coming-soon';
import { PageHeader, StatCard } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { useSession } from '@/hooks/use-session';
import { greeting } from '@/lib/utils';

export default function TeacherDashboard() {
  const { user } = useSession();
  const { data: p, isLoading, isError, refetch } = useOwnTeacherProfile();

  return (
    <div className="space-y-6">
      <VerifyEmailBanner />
      <PageHeader
        eyebrow="Öğretmen paneli"
        title={`${greeting()}, ${user?.firstName ?? ''}`}
        description="Profilinizi tamamlayın, doğrulama adımlarını takip edin. Takvim ve rezervasyonlar sonraki fazlarda açılacak."
        actions={
          <>
            {p?.isPublished && (
              <Button asChild variant="outline">
                <Link href={`/ogretmen/${p.slug}`}><Eye /> Profilimi gör</Link>
              </Button>
            )}
            <Button asChild>
              <Link href="/panel/ogretmen/profil"><Pencil /> Profili düzenle</Link>
            </Button>
          </>
        }
      />

      {isError && <Alert tone="danger" title="Profil bilgileri yüklenemedi" action={<Button size="sm" variant="outline" onClick={() => void refetch()}>Tekrar dene</Button>} />}

      {isLoading || !p ? (
        !isError && (
          <div className="grid gap-4 sm:grid-cols-3">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
        )
      ) : (
        <>
          {!p.isPublished && (
            <Alert tone="info" title="Profiliniz henüz yayında değil">
              Profiliniz, doğrulama adımları tamamlanıp ekibimiz tarafından onaylandığında öğretmen aramalarında görünür. Bu sırada profil bilgilerinizi eksiksiz doldurabilirsiniz.
            </Alert>
          )}
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Değerlendirme" icon={<Star />} value={p.stats.ratingAvg ? p.stats.ratingAvg.toFixed(1) : '—'} hint={p.stats.ratingCount ? `${p.stats.ratingCount} veli değerlendirmesi` : 'Henüz değerlendirme yok'} />
            <StatCard label="Tamamlanan ders" icon={<CheckCircle2 />} value={p.stats.completedLessons} />
            <StatCard label="Profil görüntülenme" icon={<Eye />} value={p.stats.profileViews} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card data-tour="profile">
              <CardHeader>
                <div>
                  <CardTitle>Profil tamamlanma</CardTitle>
                  <CardDescription>Eksiksiz profiller aramalarda daha üst sıralarda yer alır.</CardDescription>
                </div>
                <span className="text-2xl font-extrabold text-brand-700">%{p.completeness.percent}</span>
              </CardHeader>
              <CardContent>
                <div className="h-2.5 overflow-hidden rounded-full bg-ink-100" role="progressbar" aria-valuenow={p.completeness.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Profil tamamlanma oranı">
                  <div className="h-full rounded-full bg-brand-500 transition-[width]" style={{ width: `${p.completeness.percent}%` }} />
                </div>
                {p.completeness.missing.length > 0 ? (
                  <>
                    <p className="mt-5 text-sm font-semibold text-ink-800">Eksik alanlar</p>
                    <ul className="mt-2 space-y-2">
                      {p.completeness.missing.map((m) => (
                        <li key={m} className="flex items-center gap-2 text-sm text-ink-700">
                          <Circle className="size-4 text-ink-300" aria-hidden />
                          {m}
                          {(m === 'Profil fotoğrafı' || m === 'Tanıtım videosu') && <PhaseBadge phase={2} />}
                        </li>
                      ))}
                    </ul>
                    <Button asChild variant="secondary" className="mt-5">
                      <Link href="/panel/ogretmen/profil">Eksikleri tamamla</Link>
                    </Button>
                  </>
                ) : (
                  <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-success-700"><CheckCircle2 className="size-4" /> Profiliniz eksiksiz.</p>
                )}
              </CardContent>
            </Card>

            <Card data-tour="verification">
              <CardHeader>
                <div>
                  <CardTitle>Doğrulama adımları</CardTitle>
                  <CardDescription>Onaylanan adımlar profilinizde rozet olarak görünür.</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <ol className="space-y-3">
                  {p.verification.map((v) => {
                    const meta = VERIFICATION_LABELS[v.step] ?? { title: v.step, desc: '' };
                    const st = VERIFICATION_STATUS[v.status] ?? { label: v.status, tone: 'neutral' as const };
                    return (
                      <li key={v.step} className="flex items-start gap-3">
                        {v.status === 'approved' ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success-600" aria-hidden /> : <Circle className="mt-0.5 size-5 shrink-0 text-ink-300" aria-hidden />}
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-ink-900">{meta.title}</p>
                          <p className="text-[13px] text-muted">{v.note ?? meta.desc}</p>
                        </div>
                        {v.status !== 'approved' && meta.phase ? <PhaseBadge phase={meta.phase} /> : <Badge tone={st.tone}>{st.label}</Badge>}
                      </li>
                    );
                  })}
                </ol>
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <PendingWidget tour="documents" demoHref="/panel/ogretmen/belgeler" icon={FileUp} phase={2} title="Belgelerim" description="Kimlik ve diploma belgeleri şifreli, herkese kapalı alana yüklenecek; yalnızca yetkili ekip görür." />
        <PendingWidget tour="calendar" demoHref="/panel/ogretmen/takvim" icon={CalendarDays} phase={4} title="Takvim ve müsaitlik" description="Haftalık müsaitlik, izin günleri ve çakışma kontrolü." />
        <PendingWidget tour="requests" demoHref="/panel/ogretmen/rezervasyonlar" icon={ClipboardCheck} phase={4} title="Rezervasyon talepleri" description="Tanışma dersi ve ders talepleri, onay ve iptal işlemleri." />
        <PendingWidget tour="earnings" demoHref="/panel/ogretmen/kazanclar" icon={Wallet} phase={6} title="Kazançlarım" description="Brüt ücret, komisyon, ödeme kuruluşu kesintisi ve net kazanç ayrı kalemlerle." />
        <div data-tour="lessons" className="md:col-span-2">
          <PendingWidget demo={<NextLessonCard perspective="teacher" />} icon={CalendarDays} phase={4} title="Derslerim ve ders sonrası özetler" description="Zoom bağlantıları, ders sonrası özet ve ödev girişi (özetler 7. fazda yapay zekâ destekli, öğretmen onaylı)." />
        </div>
      </div>
    </div>
  );
}
