'use client';
import { useState } from 'react';
import { DemoOnly } from '@/components/demo/demo-only';
import { LessonList, useBookings } from '@/components/demo/lessons';
import { Card } from '@/components/ui/card';
import { Select } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';

export default function AdminBookingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Yönetim" title="Rezervasyonlar" description="Platformdaki tüm dersler. Uyuşmazlık ve iade incelemeleri buradan başlar." />
      <DemoOnly phase={4} title="Rezervasyonlar">
        <AllBookings />
      </DemoOnly>
    </div>
  );
}

function AllBookings() {
  const [status, setStatus] = useState('');
  const q = useBookings({ status: status || undefined });
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-ink-100 p-4">
        <p className="text-sm text-muted">{q.data?.items.length ?? 0} ders</p>
        <Select aria-label="Durum" className="w-56" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Tüm durumlar</option>
          <option value="upcoming">Yaklaşan</option>
          <option value="draft">Onay bekleyen</option>
          <option value="completed">Tamamlanan</option>
          <option value="cancelled">İptal edilen</option>
        </Select>
      </div>
      <LessonList items={q.data?.items} isLoading={q.isLoading} perspective="staff" empty={{ title: 'Ders bulunamadı', description: 'Filtreyi değiştirmeyi deneyin.' }} />
    </Card>
  );
}
