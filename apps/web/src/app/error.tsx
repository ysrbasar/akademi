'use client';
import { TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="grid min-h-[60dvh] place-items-center p-6">
      <EmptyState icon={TriangleAlert} title="Bir şeyler ters gitti" description="Sayfa yüklenirken beklenmeyen bir hata oluştu. Tekrar deneyebilir veya biraz sonra yeniden gelebilirsiniz." action={<Button onClick={reset}>Tekrar dene</Button>} />
    </div>
  );
}
