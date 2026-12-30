'use client';
import { DemoOnly } from '@/components/demo/demo-only';
import { HomeworkList, useProgress } from '@/components/demo/progress-view';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';

export default function HomeworkPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Öğrenci paneli" title="Ödevlerim" description="Öğretmenlerinin verdiği ödevler. Bitirdiğinde işaretle; velin de görür." />
      <DemoOnly phase={7} title="Ödevlerim">
        <Homework />
      </DemoOnly>
    </div>
  );
}

function Homework() {
  const q = useProgress();
  return (
    <Card>
      <CardContent className="p-5">{q.isLoading || !q.data ? <Skeleton className="h-40" /> : <HomeworkList p={q.data} canToggle />}</CardContent>
    </Card>
  );
}
