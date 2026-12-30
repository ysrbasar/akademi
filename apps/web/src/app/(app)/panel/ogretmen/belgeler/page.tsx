'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, FileUp, ShieldCheck, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { DemoNote, DemoOnly } from '@/components/demo/demo-only';
import { when } from '@/components/demo/lessons';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { applyApiError } from '@/hooks/use-form-errors';
import { api } from '@/lib/api';
import type { TeacherDocument } from '@/lib/demo/lesson-types';

const KINDS = { identity: 'Kimlik', diploma: 'Diploma', certificate: 'Sertifika / ek belge' } as const;

export default function DocumentsPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Öğretmen paneli" title="Belgelerim" description="Kimlik ve diploma belgeleriniz şifreli, herkese kapalı bir alanda saklanır; yalnızca yetkili doğrulama ekibi görür. Onaylanan belgeler profilinizde rozet olarak görünür." />
      <DemoOnly phase={2} title="Belgelerim">
        <Documents />
      </DemoOnly>
    </div>
  );
}

function Documents() {
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<keyof typeof KINDS>('certificate');
  const q = useQuery({ queryKey: ['demo-docs'], queryFn: () => api.get<{ items: TeacherDocument[] }>('/demo/teacher/documents') });
  const upload = useMutation({
    mutationFn: (f: File) => api.post('/demo/teacher/documents', { kind, fileName: f.name, sizeBytes: f.size, mime: f.type }),
    onSuccess: () => { toast.success('Belge yüklendi; doğrulama ekibi inceleyecek.'); void qc.invalidateQueries({ queryKey: ['demo-docs'] }); void qc.invalidateQueries({ queryKey: ['teacher-profile'] }); },
    onError: (e) => applyApiError(e),
  });
  const del = useMutation({ mutationFn: (id: string) => api.delete(`/demo/teacher/documents/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ['demo-docs'] }), onError: (e) => applyApiError(e) });
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <Card className="h-fit">
        <CardHeader><CardTitle><FileUp className="mr-2 inline size-5" />Belge yükle</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <DemoNote>Dosyanın içeriği hiçbir yere gönderilmez ve saklanmaz; yalnızca adı ve boyutu listeye eklenir.</DemoNote>
          <Field label="Belge türü" htmlFor="doc-kind">
            <Select id="doc-kind" value={kind} onChange={(e) => setKind(e.target.value as keyof typeof KINDS)}>
              {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          <input ref={input} type="file" accept="application/pdf,image/jpeg,image/png" className="sr-only" aria-label="Dosya seç" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = ''; }} />
          <Button className="w-full" loading={upload.isPending} onClick={() => input.current?.click()}><FileUp /> Dosya seç (PDF, JPG, PNG · en fazla 10 MB)</Button>
          <p className="flex gap-2 text-xs text-muted"><ShieldCheck className="size-4 shrink-0" /> Gerçek sürümde dosyalar şifrelenerek özel depolama alanına yüklenir ve kısa süreli bağlantılarla yalnızca yetkili ekip açabilir.</p>
        </CardContent>
      </Card>
      <Card className="overflow-hidden">
        <CardHeader className="pb-4 sm:pb-4"><CardTitle>Yüklenen belgeler</CardTitle></CardHeader>
        {q.isLoading ? (
          <Skeleton className="m-5 h-24" />
        ) : !q.data?.items.length ? (
          <CardContent><EmptyState compact icon={FileText} title="Henüz belge yok" description="Kimlik ve diploma belgenizi yükleyerek doğrulama sürecini başlatın." /></CardContent>
        ) : (
          <ul className="divide-y divide-ink-100 border-t border-ink-100">
            {q.data.items.map((d) => (
              <li key={d.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                <FileText className="size-5 shrink-0 text-ink-400" />
                <div className="min-w-0 flex-1"><p className="truncate font-medium">{d.fileName}</p><p className="text-xs text-muted">{KINDS[d.kind]} · {(d.sizeBytes / 1024 / 1024).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} MB · {when(d.uploadedAt)}</p></div>
                <StatusBadge status={d.status} />
                {d.status !== 'approved' && <Button size="icon" variant="ghost" aria-label="Belgeyi sil" onClick={() => del.mutate(d.id)}><Trash2 /></Button>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
