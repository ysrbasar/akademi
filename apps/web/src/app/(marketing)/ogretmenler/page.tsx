import type { Metadata } from 'next';
import { Suspense } from 'react';
import { TeacherSearch } from '@/components/teachers/teacher-search';
import { CardSkeleton } from '@/components/ui/skeleton';
import { serverGet } from '@/lib/api';
import type { Catalog } from '@/lib/types';

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }): Promise<Metadata> {
  const sp = await searchParams;
  const catalog = await serverGet<Catalog>('/catalog', 300);
  const subject = catalog?.categories.flatMap((c) => c.subjects).find((s) => s.slug === sp.subject);
  const title = subject ? `${subject.name} özel ders öğretmenleri` : 'Özel ders öğretmenleri';
  return {
    title,
    description: subject ? `Doğrulanmış ${subject.name.toLocaleLowerCase('tr-TR')} öğretmenlerini karşılaştırın. Ücret, deneyim ve gerçek değerlendirmelere göre seçin, tanışma dersiyle başlayın.` : 'Online LGS, YKS ve okul dersleri için doğrulanmış özel ders öğretmenlerini karşılaştırın.',
    alternates: { canonical: subject ? `/ogretmenler?subject=${subject.slug}` : '/ogretmenler' },
  };
}

export default async function TeachersPage() {
  const catalog = await serverGet<Catalog>('/catalog', 300);
  return (
    <div className="container-page py-8 sm:py-12">
      <Suspense fallback={<div className="grid gap-5 md:grid-cols-2"><CardSkeleton /><CardSkeleton /></div>}>
        <TeacherSearch catalog={catalog} />
      </Suspense>
    </div>
  );
}
