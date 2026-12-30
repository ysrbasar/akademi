'use client';
import { useState } from 'react';
import { DemoOnly } from '@/components/demo/demo-only';
import { LessonList, useBookings } from '@/components/demo/lessons';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { cn } from '@/lib/utils';

const TABS = [
  { key: 'draft', label: 'Talepler' },
  { key: 'upcoming', label: 'Yaklaşan' },
  { key: 'completed', label: 'Tamamlanan' },
  { key: 'cancelled', label: 'İptal' },
] as const;

export default function TeacherBookingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Öğretmen paneli" title="Rezervasyonlar" description="Tanışma dersi talepleri onayınızı bekler. Ücretli dersler ödeme alındığında otomatik onaylanır." />
      <DemoOnly phase={4} title="Rezervasyonlar">
        <Bookings />
      </DemoOnly>
    </div>
  );
}

function Bookings() {
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('draft');
  const q = useBookings({ status: tab });
  const drafts = useBookings({ status: 'draft' });
  return (
    <Card className="overflow-hidden">
      <div className="flex gap-1 overflow-x-auto border-b border-ink-100 p-4" role="tablist">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)} className={cn('shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold', tab === t.key ? 'bg-brand-50 text-brand-700' : 'text-ink-600 hover:bg-ink-50')}>
            {t.label}
            {t.key === 'draft' && !!drafts.data?.items.length && <span className="ml-1.5 rounded-full bg-warning-500 px-1.5 text-xs text-white">{drafts.data.items.length}</span>}
          </button>
        ))}
      </div>
      <LessonList items={q.data?.items} isLoading={q.isLoading} perspective="teacher" empty={{ title: 'Bu listede ders yok', description: tab === 'draft' ? 'Yeni tanışma dersi talebi geldiğinde burada görünür.' : 'Dersleriniz burada listelenir.' }} />
    </Card>
  );
}
