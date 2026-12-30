'use client';
import { Clock } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { PhaseBadge } from '@/components/ui/coming-soon';
import { EmptyState } from '@/components/ui/empty-state';
import { DEMO_MODE } from '@/lib/api';

/**
 * Henüz gerçek API'si olmayan bölümler yalnızca demo sürümünde örnek verilerle açılır.
 * Normal sürümde sahte veri göstermek yerine bölümün hangi fazda açılacağını söyler.
 */
export function DemoOnly({ phase, title, children }: { phase: number; title: string; children: React.ReactNode }) {
  if (DEMO_MODE) return <>{children}</>;
  return (
    <Card>
      <EmptyState icon={Clock} title={`${title} henüz açılmadı`} description={`Bu bölüm geliştirme planının ${phase}. fazında açılacak.`} action={<PhaseBadge phase={phase} />} />
    </Card>
  );
}

/** Demo ekranlarında, gerçek entegrasyon olmadığını açıkça söyleyen küçük not. */
export function DemoNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
      <strong>Demo:</strong> {children}
    </p>
  );
}
