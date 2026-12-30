'use client';
import { CalendarDays, Video } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { joinState, useBookings, when } from '@/components/demo/lessons';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

/** Sıradaki onaylı ders; ders saati yaklaşınca büyük "Derse katıl" düğmesi. */
export function NextLessonCard({ perspective }: { perspective: 'student' | 'parent' | 'teacher' }) {
  const q = useBookings({ status: 'upcoming' });
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);
  if (q.isLoading) return <Skeleton className="h-28" />;
  const b = q.data?.items.find((x) => x.status === 'confirmed');
  if (!b)
    return (
      <Card>
        <CardContent className="flex items-center gap-4 p-5 text-sm text-muted">
          <CalendarDays className="size-6 text-ink-400" /> Planlanmış ders yok.
        </CardContent>
      </Card>
    );
  const open = joinState(b, now) === 'open';
  const mins = Math.round((new Date(b.startAt).getTime() - now) / 60_000);
  return (
    <Card className="@container border-brand-200 bg-brand-50/40" data-tour="next-lesson">
      <CardContent className="flex flex-col gap-4 p-5 @lg:flex-row @lg:items-center">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-600 text-white"><Video className="size-6" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">{open ? 'Dersin başlıyor' : 'Sıradaki ders'}</p>
          <p className="text-lg font-bold">{b.subject.name}{b.topic ? ` · ${b.topic}` : ''}</p>
          <p className="text-sm text-muted">
            {when(b.startAt)} · {perspective === 'teacher' ? b.studentName : b.teacherName}
            {mins > 0 && mins < 120 ? ` · ${mins} dk sonra` : ''}
          </p>
        </div>
        <Button asChild size="lg" className="w-full @lg:w-auto" variant={open ? 'primary' : 'outline'}>
          <Link href={`/ders/${b.id}`}><Video /> {open ? 'Derse katıl' : 'Ders odası'}</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
