'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { DemoOnly } from '@/components/demo/demo-only';
import { LessonList, useBookings } from '@/components/demo/lessons';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { applyApiError } from '@/hooks/use-form-errors';
import { api } from '@/lib/api';
import type { Availability } from '@/lib/demo/lesson-types';

const DAYS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const HOURS = Array.from({ length: 25 }, (_, i) => i);
const hh = (h: number) => `${String(h).padStart(2, '0')}:00`;

export default function CalendarPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Öğretmen paneli" title="Takvim ve müsaitlik" description="Haftalık ders verebileceğiniz saatleri belirleyin. Veliler yalnızca bu saatlerdeki boş zamanları görür; dolu saatler otomatik kapanır." />
      <DemoOnly phase={4} title="Takvim">
        <Calendar />
      </DemoOnly>
    </div>
  );
}

function Calendar() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['demo-availability'], queryFn: () => api.get<{ availability: Availability }>('/demo/teacher/availability') });
  const [av, setAv] = useState<Availability | null>(null);
  useEffect(() => {
    if (q.data && !av) setAv(q.data.availability);
  }, [q.data, av]);
  const save = useMutation({
    mutationFn: () => api.put<{ availability: Availability }>('/demo/teacher/availability', { availability: av }),
    onSuccess: (d) => { qc.setQueryData(['demo-availability'], d); toast.success('Müsaitlik saatleriniz kaydedildi.'); },
    onError: (e) => applyApiError(e),
  });
  const up = useBookings({ status: 'upcoming' });
  if (!av) return <Skeleton className="h-96" />;
  const setDay = (d: string, ranges: [number, number][]) => setAv({ ...av, [d]: ranges });

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <div><CardTitle>Haftalık müsaitlik</CardTitle><CardDescription>Saatler İstanbul saatidir.</CardDescription></div>
          <Button loading={save.isPending} onClick={() => save.mutate()}>Kaydet</Button>
        </CardHeader>
        <CardContent className="divide-y divide-ink-100">
          {DAYS.map((name, i) => {
            const d = String(i + 1);
            const ranges = av[d] ?? [];
            return (
              <div key={d} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start">
                <p className="w-28 shrink-0 pt-2 font-semibold">{name}</p>
                <div className="flex-1 space-y-2">
                  {ranges.length === 0 && <p className="pt-2 text-sm text-muted">Kapalı</p>}
                  {ranges.map(([from, to], ri) => (
                    <div key={ri} className="flex items-center gap-2">
                      <Select aria-label={`${name} başlangıç`} className="w-28" value={from} onChange={(e) => setDay(d, ranges.map((r, x) => (x === ri ? [Number(e.target.value), r[1]] : r)))}>
                        {HOURS.slice(0, 24).map((h) => <option key={h} value={h}>{hh(h)}</option>)}
                      </Select>
                      <span className="text-muted">–</span>
                      <Select aria-label={`${name} bitiş`} className="w-28" value={to} onChange={(e) => setDay(d, ranges.map((r, x) => (x === ri ? [r[0], Number(e.target.value)] : r)))}>
                        {HOURS.slice(1).map((h) => <option key={h} value={h}>{hh(h)}</option>)}
                      </Select>
                      <Button size="icon" variant="ghost" aria-label="Aralığı sil" onClick={() => setDay(d, ranges.filter((_, x) => x !== ri))}><Trash2 /></Button>
                    </div>
                  ))}
                </div>
                <Button size="sm" variant="outline" onClick={() => setDay(d, [...ranges, [16, 20]])}><Plus /> Aralık ekle</Button>
              </div>
            );
          })}
        </CardContent>
      </Card>
      <Card className="h-fit overflow-hidden">
        <CardHeader className="pb-4 sm:pb-4"><CardTitle>Yaklaşan dersleriniz</CardTitle></CardHeader>
        <div className="border-t border-ink-100"><LessonList items={up.data?.items} isLoading={up.isLoading} perspective="teacher" empty={{ title: 'Yaklaşan ders yok', description: 'Veliler müsait saatlerinizden ders aldığında burada görünür.' }} /></div>
      </Card>
    </div>
  );
}
