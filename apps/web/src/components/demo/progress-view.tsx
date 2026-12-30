'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, CheckCircle2, Clock, GraduationCap, NotebookPen } from 'lucide-react';
import Link from 'next/link';
import { when } from '@/components/demo/lessons';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { EmptyState } from '@/components/ui/empty-state';
import { StatCard } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { applyApiError } from '@/hooks/use-form-errors';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

export interface Progress {
  studentId: string;
  completedLessons: number;
  totalMinutes: number;
  homeworkDone: number;
  homeworkTotal: number;
  topics: { topic: string; subject: string; at: string }[];
  summaries: { bookingId: string; startAt: string; teacherName: string; subject: string; topics: string[]; notes: string; aiAssisted: boolean }[];
  homework: { id: string; title: string; dueAt: string; done: boolean; bookingId: string; subject: string }[];
}

export function useProgress(studentId?: string) {
  return useQuery({
    queryKey: ['demo-progress', studentId ?? 'me'],
    queryFn: () => api.get<Progress>(`/demo/progress${studentId ? `?studentId=${studentId}` : ''}`),
    enabled: studentId !== '',
  });
}

export function HomeworkList({ p, canToggle }: { p: Progress; canToggle: boolean }) {
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: (v: { bookingId: string; id: string; done: boolean }) => api.post(`/demo/bookings/${v.bookingId}/homework/${v.id}`, { done: v.done }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['demo-progress'] }),
    onError: (e) => applyApiError(e),
  });
  if (!p.homework.length) return <EmptyState compact icon={BookOpen} title="Ödev yok" description="Öğretmen ders özetine ödev eklediğinde burada görünür." />;
  return (
    <ul className="space-y-2">
      {p.homework.map((h) => {
        const late = !h.done && new Date(h.dueAt).getTime() < Date.now();
        return (
          <li key={h.id} className="flex items-start gap-3 rounded-lg border border-ink-100 p-3">
            <Checkbox id={`hw-${h.id}`} checked={h.done} disabled={!canToggle} onCheckedChange={(v) => m.mutate({ bookingId: h.bookingId, id: h.id, done: v === true })} />
            <label htmlFor={`hw-${h.id}`} className="flex-1 text-sm">
              <span className={cn('font-medium', h.done && 'text-muted line-through')}>{h.title}</span>
              <span className="block text-xs text-muted">{h.subject} · Son teslim: {when(h.dueAt)}</span>
            </label>
            {h.done ? <Badge tone="success">Tamamlandı</Badge> : late ? <Badge tone="danger">Gecikti</Badge> : <Badge tone="warning">Bekliyor</Badge>}
          </li>
        );
      })}
    </ul>
  );
}

export function ProgressView({ studentId, canToggle }: { studentId?: string; canToggle: boolean }) {
  const q = useProgress(studentId);
  if (q.isLoading) return <Skeleton className="h-64" />;
  const p = q.data;
  if (!p) return null;
  const pct = p.homeworkTotal ? Math.round((p.homeworkDone / p.homeworkTotal) * 100) : 0;
  const uniqueTopics = [...new Map(p.topics.map((t) => [t.topic, t])).values()];
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Tamamlanan ders" value={p.completedLessons} icon={<GraduationCap />} />
        <StatCard label="Toplam ders süresi" value={`${Math.round(p.totalMinutes / 60)} saat ${p.totalMinutes % 60} dk`} icon={<Clock />} />
        <StatCard label="Ödev tamamlama" value={`%${pct}`} hint={`${p.homeworkDone} / ${p.homeworkTotal} ödev`} icon={<CheckCircle2 />} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader><CardTitle><NotebookPen className="mr-2 inline size-5" />Öğretmen onaylı ders özetleri</CardTitle></CardHeader>
          <CardContent>
            {p.summaries.length === 0 ? (
              <EmptyState compact icon={NotebookPen} title="Henüz özet yok" description="Öğretmen her dersten sonra özeti onayladığında burada görünür." />
            ) : (
              <ol className="relative space-y-6 border-l border-ink-200 pl-5">
                {p.summaries.map((s) => (
                  <li key={s.bookingId} className="relative">
                    <span className="absolute -left-[27px] top-1 size-3 rounded-full border-2 border-white bg-brand-500" />
                    <p className="text-xs text-muted">{when(s.startAt)} · {s.teacherName}</p>
                    <p className="mt-0.5 font-semibold">{s.subject}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">{s.topics.map((t) => <Badge key={t} tone="brand">{t}</Badge>)}{s.aiAssisted && <Badge tone="accent">Yapay zekâ destekli · öğretmen onaylı</Badge>}</div>
                    <p className="mt-2 text-sm text-ink-800">{s.notes}</p>
                    <Link href={`/ders/${s.bookingId}`} className="mt-1 inline-block text-sm font-semibold text-brand-700 hover:underline">Ders ayrıntısı</Link>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>İşlenen konular</CardTitle></CardHeader>
            <CardContent>
              {uniqueTopics.length ? (
                <ul className="space-y-2 text-sm">
                  {uniqueTopics.map((t) => (
                    <li key={t.topic} className="flex items-center gap-2"><CheckCircle2 className="size-4 shrink-0 text-success-600" />{t.topic}<span className="ml-auto text-xs text-muted">{t.subject}</span></li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">Henüz konu yok.</p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Ödevler</CardTitle></CardHeader>
            <CardContent><HomeworkList p={p} canToggle={canToggle} /></CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
