'use client';
import type { LucideIcon } from 'lucide-react';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { PhaseBadge } from '@/components/ui/coming-soon';
import { DEMO_MODE } from '@/lib/api';

/**
 * Henüz geliştirilmemiş bir panel bölümü. Sahte veri göstermez; bölümün ne işe yarayacağını
 * ve hangi fazda açılacağını söyler. `tour` panel turunun hedef aldığı alanı işaretler.
 * Demo sürümünde (yalnızca orada) `demo` içeriği ya da `demoHref` bağlantısı gösterilir.
 */
export function PendingWidget({
  icon: Icon,
  title,
  description,
  phase,
  tour,
  className,
  demoHref,
  demo,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  phase: number;
  tour?: string;
  className?: string;
  demoHref?: string;
  demo?: React.ReactNode;
}) {
  if (DEMO_MODE && demo) return <div data-tour={tour} className={className}>{demo}</div>;
  return (
    <Card data-tour={tour} className={className}>
      <div className="flex items-start gap-4 p-5">
        <span className={DEMO_MODE && demoHref ? 'grid size-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600' : 'grid size-11 shrink-0 place-items-center rounded-xl bg-ink-100 text-ink-500'}>
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-bold text-ink-900">{title}</h2>
            {!(DEMO_MODE && demoHref) && <PhaseBadge phase={phase} />}
          </div>
          <p className="mt-1 text-sm text-muted">{description}</p>
          {DEMO_MODE && demoHref && (
            <Link href={demoHref} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
              Aç <ArrowRight className="size-4" />
            </Link>
          )}
        </div>
      </div>
    </Card>
  );
}
