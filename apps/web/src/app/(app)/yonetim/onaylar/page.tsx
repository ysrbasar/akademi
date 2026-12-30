'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardCheck, FileText } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { DemoNote, DemoOnly } from '@/components/demo/demo-only';
import { when } from '@/components/demo/lessons';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { applyApiError } from '@/hooks/use-form-errors';
import { api } from '@/lib/api';
import type { Application } from '@/lib/demo/lesson-types';

export default function ApprovalsPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Yönetim" title="Öğretmen onayları" description="Yeni öğretmen başvuruları ve yüklenen belgeler. Her karar gerekçesiyle denetim kaydına yazılır." />
      <DemoOnly phase={2} title="Öğretmen onayları">
        <Approvals />
      </DemoOnly>
    </div>
  );
}

function Approvals() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['demo-approvals'], queryFn: () => api.get<{ items: Application[] }>('/demo/admin/approvals') });
  const [reject, setReject] = useState<Application | null>(null);
  const [reason, setReason] = useState('');
  const decide = useMutation({
    mutationFn: (v: { id: string; decision: 'approved' | 'rejected'; reason?: string }) => api.post(`/demo/admin/approvals/${v.id}`, { decision: v.decision, reason: v.reason }),
    onSuccess: (_, v) => { toast.success(v.decision === 'approved' ? 'Başvuru onaylandı.' : 'Başvuru reddedildi; öğretmene gerekçe iletilir.'); setReject(null); setReason(''); void qc.invalidateQueries({ queryKey: ['demo-approvals'] }); },
    onError: (e) => applyApiError(e),
  });
  if (q.isLoading) return <Skeleton className="h-64" />;
  const items = q.data?.items ?? [];
  return (
    <div className="space-y-4">
      <DemoNote>Başvurular ve belgeler örnek kayıtlardır; belge dosyaları açılamaz.</DemoNote>
      {items.length === 0 && <Card><EmptyState icon={ClipboardCheck} title="Bekleyen başvuru yok" description="Yeni öğretmen başvuruları burada listelenir." /></Card>}
      {items.map((a) => (
        <Card key={a.teacherUserId}>
          <CardContent className="space-y-4 p-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div><p className="text-lg font-bold">{a.name}</p><p className="text-sm text-muted">{a.email} · Başvuru: {when(a.appliedAt)}</p><p className="mt-1 text-sm">{a.headline}</p></div>
              <StatusBadge status={a.status} />
            </div>
            <div className="flex flex-wrap gap-1.5">{a.subjects.map((s) => <Badge key={s} tone="brand">{s}</Badge>)}</div>
            <ul className="space-y-2">
              {a.documents.map((d) => (
                <li key={d.id} className="flex items-center gap-3 rounded-lg border border-ink-100 p-3 text-sm">
                  <FileText className="size-5 text-ink-400" />
                  <span className="flex-1">{d.fileName}</span>
                  <StatusBadge status={d.status} />
                </li>
              ))}
            </ul>
            {a.decisionReason && <p className="text-sm text-muted">Gerekçe: {a.decisionReason}</p>}
            {a.status === 'in_review' && (
              <div className="flex flex-wrap gap-2">
                <Button loading={decide.isPending && decide.variables?.id === a.teacherUserId} onClick={() => decide.mutate({ id: a.teacherUserId, decision: 'approved' })}>Onayla</Button>
                <Button variant="outline" onClick={() => setReject(a)}>Reddet</Button>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
      <Dialog open={!!reject} onOpenChange={(o) => !o && setReject(null)}>
        <DialogContent title="Başvuruyu reddet" description={reject ? `${reject.name} · Gerekçe öğretmene iletilir ve denetim kaydına yazılır.` : undefined}>
          <Field label="Gerekçe" htmlFor="rej-reason"><Textarea id="rej-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ör. Diploma belgesi okunmuyor; lütfen daha net bir kopya yükleyin." /></Field>
          <div className="mt-4 flex justify-end gap-2"><Button variant="outline" onClick={() => setReject(null)}>Vazgeç</Button><Button variant="danger" loading={decide.isPending} onClick={() => reject && decide.mutate({ id: reject.teacherUserId, decision: 'rejected', reason })}>Reddet</Button></div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
