import type { LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { PhaseBadge } from '@/components/ui/coming-soon';

/**
 * Henüz geliştirilmemiş bir panel bölümü. Sahte veri göstermez; bölümün ne işe yarayacağını
 * ve hangi fazda açılacağını söyler. `tour` panel turunun hedef aldığı alanı işaretler.
 */
export function PendingWidget({ icon: Icon, title, description, phase, tour, className }: { icon: LucideIcon; title: string; description: string; phase: number; tour?: string; className?: string }) {
  return (
    <Card data-tour={tour} className={className}>
      <div className="flex items-start gap-4 p-5">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-ink-100 text-ink-500">
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-bold text-ink-900">{title}</h2>
            <PhaseBadge phase={phase} />
          </div>
          <p className="mt-1 text-sm text-muted">{description}</p>
        </div>
      </div>
    </Card>
  );
}
