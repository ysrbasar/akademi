'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CalendarCheck, CheckCircle2, CreditCard, Lock } from 'lucide-react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { DemoNote, DemoOnly } from '@/components/demo/demo-only';
import { money, when, type BookingView } from '@/components/demo/lessons';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Field } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { applyApiError } from '@/hooks/use-form-errors';
import { api } from '@/lib/api';
import type { Student } from '@/lib/types';
import { cn } from '@/lib/utils';

interface Slots {
  teacher: { slug: string; displayName: string; hourlyRateKurus: number; subjects: { slug: string; name: string }[] };
  days: { date: string; slots: string[] }[];
}

const dayFmt = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', weekday: 'short', day: 'numeric', month: 'short' });
const hourFmt = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' });

export default function BookPage() {
  return (
    <DemoOnly phase={4} title="Online rezervasyon">
      <Book />
    </DemoOnly>
  );
}

function Book() {
  const { slug } = useParams<{ slug: string }>();
  const trial = useSearchParams().get('tanisma') === '1';
  const qc = useQueryClient();
  const [duration, setDuration] = useState(trial ? 20 : 60);
  const [studentId, setStudentId] = useState('');
  const [subjectSlug, setSubjectSlug] = useState('');
  const [topic, setTopic] = useState('');
  const [dayIdx, setDayIdx] = useState(0);
  const [slot, setSlot] = useState<string | null>(null);
  const [booking, setBooking] = useState<BookingView | null>(null);

  const students = useQuery({ queryKey: ['students'], queryFn: () => api.get<{ items: Student[] }>('/parents/me/students') });
  const slots = useQuery({ queryKey: ['demo-slots', slug, duration], queryFn: () => api.get<Slots>(`/demo/teachers/${slug}/slots?duration=${duration}`) });
  const t = slots.data?.teacher;
  const price = trial ? 0 : t ? Math.round((t.hourlyRateKurus * duration) / 60) : 0;
  const day = slots.data?.days[dayIdx];
  const subject = subjectSlug || t?.subjects[0]?.slug || '';

  const create = useMutation({
    mutationFn: () => api.post<BookingView>('/demo/bookings', { teacherSlug: slug, studentId, subjectSlug: subject, startAt: slot, durationMin: duration, isTrial: trial, topic: topic || undefined }),
    onSuccess: (b) => {
      setBooking(b);
      void qc.invalidateQueries({ queryKey: ['demo-slots'] });
    },
    onError: (e) => applyApiError(e),
  });
  const payM = useMutation({
    mutationFn: () => api.post<BookingView>(`/demo/bookings/${booking!.id}/pay`),
    onSuccess: (b) => {
      setBooking(b);
      void qc.invalidateQueries({ queryKey: ['demo-bookings'] });
    },
    onError: (e) => applyApiError(e),
  });

  const studentOptions = students.data?.items ?? [];
  const ready = !!studentId && !!slot && !!subject;
  const done = booking && (booking.status === 'confirmed' || booking.status === 'draft');

  const summary = useMemo(
    () =>
      t && slot ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          <dt className="text-muted">Öğretmen</dt>
          <dd className="font-medium">{t.displayName}</dd>
          <dt className="text-muted">Ders</dt>
          <dd className="font-medium">{t.subjects.find((s) => s.slug === subject)?.name}</dd>
          <dt className="text-muted">Zaman</dt>
          <dd className="font-medium">{when(slot)}</dd>
          <dt className="text-muted">Süre</dt>
          <dd className="font-medium">{duration} dk</dd>
          <dt className="text-muted">Tutar</dt>
          <dd className="font-bold text-ink-900">{trial ? 'Ücretsiz' : money(price)}</dd>
        </dl>
      ) : null,
    [t, slot, subject, duration, trial, price],
  );

  if (done && booking)
    return (
      <Card className="mx-auto max-w-xl">
        <CardContent className="p-8 text-center">
          <CheckCircle2 className="mx-auto size-14 text-success-600" aria-hidden />
          <h1 className="mt-4 text-2xl font-extrabold">{booking.status === 'draft' ? 'Tanışma dersi talebiniz iletildi' : 'Dersiniz planlandı'}</h1>
          <p className="mt-2 text-muted">
            {booking.status === 'draft'
              ? `${booking.teacherName} talebinizi onayladığında size bildirim gelecek.`
              : `${booking.studentName} için ${when(booking.startAt)} tarihli ders onaylandı. Ders saatinden 15 dakika önce "Derse katıl" düğmesi açılır.`}
          </p>
          <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
            <Button asChild variant="outline"><Link href="/panel/veli/dersler">Derslerim</Link></Button>
            <Button asChild><Link href={`/ders/${booking.id}`}>Ders ayrıntısı</Link></Button>
          </div>
        </CardContent>
      </Card>
    );

  return (
    <div className="space-y-6">
      <Link href={`/ogretmen/${slug}`} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
        <ArrowLeft className="size-4" /> Öğretmen profiline dön
      </Link>
      <PageHeader eyebrow={trial ? 'Ücretsiz tanışma dersi' : 'Ders al'} title={t ? `${t.displayName} ile ders planla` : 'Ders planla'} description="Öğrenciyi ve uygun saati seçin. Saatler İstanbul saatine göre gösterilir." />

      {booking?.status === 'pending_payment' ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <Card>
            <CardHeader><CardTitle><CreditCard className="mr-2 inline size-5" /> Ödeme</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <DemoNote>Gerçek ödeme alınmaz ve kart bilgisi istenmez. Gerçek sürümde bu adımda ödeme kuruluşunun güvenli sayfası açılır; kart bilgileriniz Odak’ta saklanmaz.</DemoNote>
              <div className="rounded-xl border border-dashed border-ink-300 p-5 text-center text-sm text-muted">
                <Lock className="mx-auto mb-2 size-6 text-ink-400" aria-hidden />
                Ödeme kuruluşunun 3D Secure sayfası burada açılır.
              </div>
              <Button size="lg" className="w-full" loading={payM.isPending} onClick={() => payM.mutate()}>
                {money(booking.priceKurus)} öde (demo)
              </Button>
              <p className="text-xs text-muted">Dersten 24 saat öncesine kadar ücretsiz iptal edebilirsiniz; ödeme tamamen iade edilir.</p>
            </CardContent>
          </Card>
          <Card><CardHeader><CardTitle>Özet</CardTitle></CardHeader><CardContent>{summary}</CardContent></Card>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-6">
            <Card>
              <CardHeader><CardTitle>1. Öğrenci ve ders</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {students.isLoading ? (
                  <Skeleton className="h-11" />
                ) : studentOptions.length === 0 ? (
                  <Alert tone="info" action={<Button asChild size="sm"><Link href="/panel/veli/ogrenciler">Öğrenci ekle</Link></Button>}>Ders planlamak için önce bir öğrenci profili ekleyin.</Alert>
                ) : (
                  <Field label="Öğrenci" htmlFor="b-student">
                    <Select id="b-student" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
                      <option value="">Seçin</option>
                      {studentOptions.map((s) => (
                        <option key={s.id} value={s.id}>{s.firstName} {s.lastName ?? ''}</option>
                      ))}
                    </Select>
                  </Field>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Ders" htmlFor="b-subject">
                    <Select id="b-subject" value={subject} onChange={(e) => setSubjectSlug(e.target.value)}>
                      {t?.subjects.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
                    </Select>
                  </Field>
                  <Field label="Süre" htmlFor="b-duration">
                    <Select id="b-duration" value={duration} disabled={trial} onChange={(e) => { setDuration(Number(e.target.value)); setSlot(null); }}>
                      {trial ? <option value={20}>20 dk (tanışma)</option> : [40, 60, 90].map((d) => <option key={d} value={d}>{d} dk</option>)}
                    </Select>
                  </Field>
                </div>
                <Field label="Çalışmak istediğiniz konu" htmlFor="b-topic" optional>
                  <Input id="b-topic" value={topic} maxLength={200} placeholder="Ör. Üslü ifadeler, yeni nesil sorular" onChange={(e) => setTopic(e.target.value)} />
                </Field>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>2. Tarih ve saat</CardTitle></CardHeader>
              <CardContent>
                {slots.isLoading ? (
                  <Skeleton className="h-24" />
                ) : (
                  <>
                    <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2" role="tablist" aria-label="Gün seçin">
                      {slots.data?.days.map((d, i) => (
                        <button
                          key={d.date}
                          role="tab"
                          aria-selected={i === dayIdx}
                          onClick={() => { setDayIdx(i); setSlot(null); }}
                          className={cn('shrink-0 rounded-lg border px-3 py-2 text-sm', i === dayIdx ? 'border-brand-500 bg-brand-50 font-semibold text-brand-700' : 'border-border hover:border-ink-300', d.slots.length === 0 && 'opacity-50')}
                        >
                          {dayFmt.format(new Date(d.date))}
                          <span className="block text-xs text-muted">{d.slots.length ? `${d.slots.length} saat` : 'Dolu'}</span>
                        </button>
                      ))}
                    </div>
                    {day && day.slots.length === 0 ? (
                      <EmptyState compact icon={CalendarCheck} title="Bu gün uygun saat yok" description="Başka bir gün seçin." />
                    ) : (
                      <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                        {day?.slots.map((s) => (
                          <button key={s} onClick={() => setSlot(s)} aria-pressed={slot === s} className={cn('rounded-lg border py-2 text-sm font-semibold', slot === s ? 'border-brand-600 bg-brand-600 text-white' : 'border-border hover:border-brand-400')}>
                            {hourFmt.format(new Date(s))}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          </div>
          <Card className="h-fit lg:sticky lg:top-6">
            <CardHeader><CardTitle>3. Onay</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {summary ?? <p className="text-sm text-muted">Öğrenciyi ve saati seçtiğinizde özet burada görünür.</p>}
              <Button size="lg" className="w-full" disabled={!ready} loading={create.isPending} onClick={() => create.mutate()}>
                {trial ? 'Tanışma dersi talep et' : 'Ödemeye geç'}
              </Button>
              {!ready && <p className="text-xs text-muted">Devam etmek için öğrenci ve saat seçin.</p>}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
