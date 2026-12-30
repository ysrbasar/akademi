'use client';
import { DemoOnly } from '@/components/demo/demo-only';
import { LessonList, useBookings } from '@/components/demo/lessons';
import { NextLessonCard } from '@/components/demo/next-lesson';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';

export default function StudentSchedulePage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Öğrenci paneli" title="Ders programım" description="Yaklaşan derslerin ve geçmiş derslerin. Ders saati gelince “Derse katıl” düğmesine bas." />
      <DemoOnly phase={4} title="Ders programım">
        <Schedule />
      </DemoOnly>
    </div>
  );
}

function Schedule() {
  const up = useBookings({ status: 'upcoming' });
  const past = useBookings({ status: 'completed' });
  return (
    <div className="space-y-6">
      <NextLessonCard perspective="student" />
      <Card className="overflow-hidden">
        <CardHeader className="pb-4 sm:pb-4"><CardTitle>Yaklaşan dersler</CardTitle></CardHeader>
        <div className="border-t border-ink-100"><LessonList items={up.data?.items} isLoading={up.isLoading} perspective="student" empty={{ title: 'Planlanmış ders yok', description: 'Velin ders planladığında burada görünür.' }} /></div>
      </Card>
      <Card className="overflow-hidden">
        <CardHeader className="pb-4 sm:pb-4"><CardTitle>Geçmiş dersler</CardTitle></CardHeader>
        <div className="border-t border-ink-100"><LessonList items={past.data?.items} isLoading={past.isLoading} perspective="student" empty={{ title: 'Henüz ders yok', description: 'Tamamladığın dersler burada listelenir.' }} /></div>
      </Card>
    </div>
  );
}
