'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { NotebookPen, Plus, Sparkles, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { DemoNote, DemoOnly } from '@/components/demo/demo-only';
import { shortWhen, useBookings, type BookingView } from '@/components/demo/lessons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { applyApiError } from '@/hooks/use-form-errors';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

export default function SummariesPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Öğretmen paneli" title="Ders özetleri" description="Her dersten sonra işlenen konuları, değerlendirmenizi ve ödevleri yazın. Özet siz onaylamadan veliye ve öğrenciye gösterilmez." />
      <DemoOnly phase={7} title="Ders özetleri">
        <Suspense fallback={<Skeleton className="h-96" />}>
          <Summaries />
        </Suspense>
      </DemoOnly>
    </div>
  );
}

function Summaries() {
  const params = useSearchParams();
  const router = useRouter();
  const q = useBookings({ status: 'completed' });
  const selectedId = params.get('ders') ?? undefined;
  const items = q.data?.items ?? [];
  const selected = items.find((b) => b.id === selectedId);
  const needs = items.filter((b) => b.summary?.status !== 'approved');
  if (q.isLoading) return <Skeleton className="h-96" />;
  if (!items.length) return <Card><EmptyState icon={NotebookPen} title="Tamamlanmış ders yok" description="Bir dersi bitirdiğinizde özetini burada yazarsınız." /></Card>;
  return (
    <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
      <Card className="h-fit overflow-hidden">
        <CardHeader className="pb-3 sm:pb-3"><CardTitle>Dersler</CardTitle>{needs.length > 0 && <Badge tone="warning">{needs.length} özet bekliyor</Badge>}</CardHeader>
        <ul className="divide-y divide-ink-100 border-t border-ink-100">
          {items.map((b) => (
            <li key={b.id}>
              <button onClick={() => router.replace(`/panel/ogretmen/ozetler?ders=${b.id}`, { scroll: false })} className={cn('flex w-full items-center gap-3 px-4 py-3 text-left text-sm hover:bg-ink-50', b.id === selectedId && 'bg-brand-50')}>
                <span className="min-w-0 flex-1"><span className="block font-semibold">{b.studentName} · {b.subject.name}</span><span className="block text-muted">{shortWhen(b.startAt)}</span></span>
                {b.summary?.status === 'approved' ? <Badge tone="success">Onaylı</Badge> : <Badge tone="warning">Taslak</Badge>}
              </button>
            </li>
          ))}
        </ul>
      </Card>
      {selected ? <Editor key={selected.id} b={selected} /> : <Card><EmptyState icon={NotebookPen} title="Bir ders seçin" description="Soldaki listeden özetini yazmak veya düzenlemek istediğiniz dersi seçin." /></Card>}
    </div>
  );
}

function Editor({ b }: { b: BookingView }) {
  const qc = useQueryClient();
  const s = b.summary;
  const [topics, setTopics] = useState((s?.topics ?? []).join(', '));
  const [notes, setNotes] = useState(s?.notes ?? '');
  const [hw, setHw] = useState<{ title: string; dueAt: string }[]>((s?.homework ?? []).map((h) => ({ title: h.title, dueAt: h.dueAt.slice(0, 10) })));
  const [ai, setAi] = useState(s?.aiAssisted ?? false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  useEffect(() => setErrors({}), [b.id]);
  const refresh = () => qc.invalidateQueries({ queryKey: ['demo-bookings'] });
  const body = () => ({
    topics: topics.split(',').map((t) => t.trim()).filter(Boolean),
    notes,
    homework: hw.filter((h) => h.title.trim()).map((h) => ({ title: h.title, dueAt: new Date(`${h.dueAt}T21:00:00+03:00`).toISOString() })),
    aiAssisted: ai,
  });
  const onErr = (e: unknown) => {
    const fe = (e as { fieldErrors?: Record<string, string[]> }).fieldErrors;
    if (fe) setErrors(fe);
    applyApiError(e);
  };
  const save = useMutation({ mutationFn: () => api.put(`/demo/bookings/${b.id}/summary`, body()), onSuccess: () => { toast.success('Taslak kaydedildi. Veliye henüz gönderilmedi.'); void refresh(); }, onError: onErr });
  const approve = useMutation({
    mutationFn: async () => { await api.put(`/demo/bookings/${b.id}/summary`, body()); return api.post(`/demo/bookings/${b.id}/summary/approve`); },
    onSuccess: () => { toast.success('Özet onaylandı; veli ve öğrenci artık görebilir.'); void refresh(); },
    onError: onErr,
  });
  const draft = useMutation({
    mutationFn: () => api.post<{ topics: string[]; notes: string; homework: { title: string; dueAt: string }[] }>(`/demo/bookings/${b.id}/summary/draft`),
    onSuccess: (d) => { setTopics(d.topics.join(', ')); setNotes(d.notes); setHw(d.homework.map((h) => ({ title: h.title, dueAt: h.dueAt.slice(0, 10) }))); setAi(true); toast.message('Taslak oluşturuldu. Kontrol edip düzenleyin.'); },
    onError: (e) => applyApiError(e),
  });
  const err = (k: string) => errors[k]?.[0];
  return (
    <Card>
      <CardHeader>
        <div><CardTitle>{b.studentName} · {b.subject.name}</CardTitle><p className="mt-1 text-sm text-muted">{shortWhen(b.startAt)} · {b.topic ?? 'Konu belirtilmedi'}</p></div>
        {s?.status === 'approved' ? <Badge tone="success">Onaylı · paylaşıldı</Badge> : <Badge tone="warning">Taslak</Badge>}
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex flex-col gap-2 rounded-xl border border-accent-100 bg-accent-50 p-4 sm:flex-row sm:items-center">
          <Sparkles className="size-5 shrink-0 text-accent-600" />
          <p className="flex-1 text-sm">Yapay zekâ ders konusundan bir özet taslağı hazırlayabilir. Taslak, siz düzenleyip onaylamadan kimseyle paylaşılmaz.</p>
          <Button variant="outline" size="sm" loading={draft.isPending} onClick={() => draft.mutate()}>Taslak oluştur</Button>
        </div>
        <DemoNote>Yapay zekâ çağrılmaz; taslak, dersin konusundan hazırlanan örnek bir metindir.</DemoNote>
        <Field label="İşlenen konular" htmlFor="s-topics" hint="Virgülle ayırın." error={err('topics')}>
          <Input id="s-topics" value={topics} onChange={(e) => setTopics(e.target.value)} placeholder="Ör. Üslü ifadeler, Bilimsel gösterim" />
        </Field>
        <Field label="Veliye değerlendirme" htmlFor="s-notes" error={err('notes')}>
          <Textarea id="s-notes" rows={5} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Öğrencinin güçlü yanları, zorlandığı noktalar ve bir sonraki ders planı." />
        </Field>
        <div>
          <div className="mb-2 flex items-center justify-between"><p className="text-sm font-semibold">Ödevler</p><Button size="sm" variant="outline" onClick={() => setHw([...hw, { title: '', dueAt: new Date(Date.now() + 5 * 86400_000).toISOString().slice(0, 10) }])}><Plus /> Ödev ekle</Button></div>
          {hw.length === 0 && <p className="text-sm text-muted">Ödev yok.</p>}
          <div className="space-y-2">
            {hw.map((h, i) => (
              <div key={i} className="flex gap-2">
                <Input aria-label="Ödev" value={h.title} onChange={(e) => setHw(hw.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} placeholder="Ödev açıklaması" />
                <Input aria-label="Son teslim" type="date" className="w-44" value={h.dueAt} onChange={(e) => setHw(hw.map((x, j) => (j === i ? { ...x, dueAt: e.target.value } : x)))} />
                <Button size="icon" variant="ghost" aria-label="Ödevi sil" onClick={() => setHw(hw.filter((_, j) => j !== i))}><Trash2 /></Button>
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-2 border-t border-ink-100 pt-4 sm:flex-row sm:justify-end">
          <Button asChild variant="ghost"><Link href={`/ders/${b.id}`}>Ders ayrıntısı</Link></Button>
          <Button variant="outline" loading={save.isPending} onClick={() => save.mutate()}>Taslağı kaydet</Button>
          <Button loading={approve.isPending} onClick={() => approve.mutate()}>Onayla ve veliye gönder</Button>
        </div>
      </CardContent>
    </Card>
  );
}
