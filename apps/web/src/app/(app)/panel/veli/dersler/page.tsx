'use client';
import { Search } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { DemoOnly } from '@/components/demo/demo-only';
import { LessonList, useBookings } from '@/components/demo/lessons';
import { useStudents } from '@/components/panel/student-dialogs';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Select } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { cn } from '@/lib/utils';

const TABS = [
  { key: 'upcoming', label: 'Yaklaşan' },
  { key: 'completed', label: 'Tamamlanan' },
  { key: 'cancelled', label: 'İptal edilen' },
] as const;

export default function ParentLessonsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Veli paneli"
        title="Derslerim"
        description="Planlanan, tamamlanan ve iptal edilen tüm dersler. Ders saatinden 15 dakika önce “Derse katıl” düğmesi açılır."
        actions={<Button asChild><Link href="/ogretmenler"><Search /> Yeni ders al</Link></Button>}
      />
      <DemoOnly phase={4} title="Derslerim">
        <Lessons />
      </DemoOnly>
    </div>
  );
}

function Lessons() {
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('upcoming');
  const [studentId, setStudentId] = useState('');
  const students = useStudents();
  const q = useBookings({ status: tab, studentId: studentId || undefined });
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-ink-100 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1" role="tablist">
          {TABS.map((t) => (
            <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)} className={cn('rounded-lg px-3 py-1.5 text-sm font-semibold', tab === t.key ? 'bg-brand-50 text-brand-700' : 'text-ink-600 hover:bg-ink-50')}>
              {t.label}
            </button>
          ))}
        </div>
        <Select aria-label="Öğrenci" className="sm:w-56" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
          <option value="">Tüm öğrenciler</option>
          {students.data?.items.map((s) => <option key={s.id} value={s.id}>{s.firstName}</option>)}
        </Select>
      </div>
      <LessonList
        items={q.data?.items}
        isLoading={q.isLoading}
        perspective="parent"
        empty={{ title: 'Bu listede ders yok', description: 'Öğretmen profilinden saat seçerek ders planlayabilirsiniz.', action: <Button asChild size="sm"><Link href="/ogretmenler">Öğretmen bul</Link></Button> }}
      />
    </Card>
  );
}
