'use client';
import { useQuery } from '@tanstack/react-query';
import { Users } from 'lucide-react';
import { DemoOnly } from '@/components/demo/demo-only';
import { shortWhen } from '@/components/demo/lessons';
import { Avatar } from '@/components/ui/avatar';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { initials } from '@/lib/utils';

interface Row { studentId: string; studentName: string; studentGrade: string; subject: string; completed: number; upcoming: number; lastSummary: string | null; nextAt: string | null }

export default function TeacherStudentsPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Öğretmen paneli" title="Öğrencilerim" description="Ders verdiğiniz öğrenciler. Gizlilik gereği yalnızca ad ve soyadın baş harfi, sınıf seviyesi gösterilir; veli iletişim bilgileri paylaşılmaz." />
      <DemoOnly phase={4} title="Öğrencilerim">
        <Students />
      </DemoOnly>
    </div>
  );
}

function Students() {
  const q = useQuery({ queryKey: ['demo-teacher-students'], queryFn: () => api.get<{ items: Row[] }>('/demo/teacher/students') });
  if (q.isLoading) return <Skeleton className="h-48" />;
  if (!q.data?.items.length) return <Card><EmptyState icon={Users} title="Henüz öğrenciniz yok" description="İlk dersiniz planlandığında öğrenciniz burada görünür." /></Card>;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {q.data.items.map((s) => (
        <Card key={s.studentId}>
          <CardContent className="space-y-3 p-5">
            <div className="flex items-center gap-3">
              <Avatar color="emerald" text={initials(...(s.studentName.split(' ') as [string, string]))} />
              <div><p className="font-bold">{s.studentName}</p><p className="text-sm text-muted">{s.studentGrade} · {s.subject}</p></div>
            </div>
            <div className="flex gap-4 text-sm"><span><strong>{s.completed}</strong> tamamlanan</span><span><strong>{s.upcoming}</strong> yaklaşan</span>{s.nextAt && <span className="text-muted">Sıradaki: {shortWhen(s.nextAt)}</span>}</div>
            {s.lastSummary && <p className="rounded-lg bg-ink-50 p-3 text-sm text-ink-700"><span className="font-semibold">Son özet:</span> {s.lastSummary}</p>}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
