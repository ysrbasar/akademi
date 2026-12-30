'use client';
import { DemoOnly } from '@/components/demo/demo-only';
import { ProgressView } from '@/components/demo/progress-view';
import { PageHeader } from '@/components/ui/page-header';

export default function StudentProgressPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Öğrenci paneli" title="Gelişimim" description="Tamamladığın dersler, işlediğin konular ve ödevlerin." />
      <DemoOnly phase={7} title="Gelişimim">
        <ProgressView canToggle />
      </DemoOnly>
    </div>
  );
}
