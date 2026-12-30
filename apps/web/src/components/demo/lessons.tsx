'use client';
import { formatKurus, formatTrDateTime } from '@odak/shared';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Video } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { BOOKING_LABELS, BOOKING_TONES, type Booking } from '@/lib/demo/lesson-types';

export type BookingView = Booking & {
  viewerRole: 'teacher' | 'parent' | 'student' | 'staff';
  payment: { amountKurus: number; status: 'paid' | 'refunded' } | null;
  teacherEarning: { netKurus: number } | null;
};

export const money = (k: number) => formatKurus(k);
export const when = (d: string) => formatTrDateTime(d, { weekday: 'long' });
export const shortWhen = (d: string) => formatTrDateTime(d, { year: undefined, weekday: 'short' });

export function useBookings(params: Record<string, string | undefined> = {}) {
  const sp = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => !!e[1]));
  return useQuery({
    queryKey: ['demo-bookings', sp.toString()],
    queryFn: () => api.get<{ items: BookingView[] }>(`/demo/bookings${sp.size ? `?${sp}` : ''}`),
  });
}

/** Derse katılım penceresi: başlangıçtan 15 dk önce açılır, bitişten 10 dk sonra kapanır. */
export function joinState(b: Booking, now = Date.now()) {
  const start = new Date(b.startAt).getTime();
  const end = start + b.durationMin * 60_000;
  if (b.status !== 'confirmed') return 'closed' as const;
  if (now < start - 15 * 60_000) return 'early' as const;
  if (now > end + 10 * 60_000) return 'late' as const;
  return 'open' as const;
}

export function StatusBadge({ b }: { b: Booking }) {
  return <Badge tone={BOOKING_TONES[b.status] ?? 'neutral'}>{b.isTrial && b.status === 'draft' ? 'Tanışma · onay bekliyor' : (BOOKING_LABELS[b.status] ?? b.status)}</Badge>;
}

export function LessonRow({ b, perspective }: { b: BookingView; perspective: 'teacher' | 'parent' | 'student' | 'staff' }) {
  const join = joinState(b);
  const other = perspective === 'teacher' ? `${b.studentName} · ${b.studentGrade}` : perspective === 'staff' ? `${b.teacherName} → ${b.studentName}` : b.teacherName;
  return (
    <li className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
          <CalendarDays className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="font-semibold text-ink-900">
            {b.subject.name}
            {b.isTrial && <span className="ml-2 text-xs font-medium text-accent-600">Tanışma dersi</span>}
          </p>
          <p className="text-sm text-muted">
            {shortWhen(b.startAt)} · {b.durationMin} dk · {other}
          </p>
          {b.topic && <p className="mt-0.5 truncate text-sm text-ink-700">Konu: {b.topic}</p>}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {perspective === 'parent' && b.payment && <span className="text-sm text-muted">{money(b.payment.amountKurus)}</span>}
        <StatusBadge b={b} />
        {b.status === 'confirmed' && (
          <Button asChild size="sm" variant={join === 'open' ? 'primary' : 'outline'}>
            <Link href={`/ders/${b.id}`}>
              <Video /> {join === 'open' ? 'Derse katıl' : 'Ders odası'}
            </Link>
          </Button>
        )}
        {b.status !== 'confirmed' && (
          <Button asChild size="sm" variant="ghost">
            <Link href={`/ders/${b.id}`}>Ayrıntı</Link>
          </Button>
        )}
      </div>
    </li>
  );
}

export function LessonList({ items, perspective, isLoading, empty }: { items?: BookingView[]; perspective: 'teacher' | 'parent' | 'student' | 'staff'; isLoading?: boolean; empty: { title: string; description: string; action?: React.ReactNode } }) {
  if (isLoading)
    return (
      <div className="space-y-3 p-5">
        <Skeleton className="h-14" />
        <Skeleton className="h-14" />
      </div>
    );
  if (!items?.length) return <EmptyState compact icon={CalendarDays} title={empty.title} description={empty.description} action={empty.action} />;
  return (
    <ul className="divide-y divide-ink-100">
      {items.map((b) => (
        <LessonRow key={b.id} b={b} perspective={perspective} />
      ))}
    </ul>
  );
}
