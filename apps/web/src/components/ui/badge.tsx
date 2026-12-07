import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '@/lib/utils';

export const badgeVariants = cva('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold [&_svg]:size-3.5', {
  variants: {
    tone: {
      neutral: 'bg-ink-100 text-ink-700',
      brand: 'bg-brand-50 text-brand-700',
      success: 'bg-success-50 text-success-700',
      warning: 'bg-warning-50 text-warning-700',
      danger: 'bg-danger-50 text-danger-700',
      info: 'bg-info-50 text-info-600',
      accent: 'bg-accent-50 text-accent-600',
    },
  },
  defaultVariants: { tone: 'neutral' },
});

export function Badge({ className, tone, ...props }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

/** Durum rozetleri: tek yerde eşleme, her ekranda aynı renk ve metin. */
const STATUS: Record<string, { label: string; tone: VariantProps<typeof badgeVariants>['tone'] }> = {
  approved: { label: 'Onaylandı', tone: 'success' },
  pending: { label: 'Bekliyor', tone: 'warning' },
  in_review: { label: 'İnceleniyor', tone: 'info' },
  rejected: { label: 'Reddedildi', tone: 'danger' },
  not_started: { label: 'Başlanmadı', tone: 'neutral' },
  active: { label: 'Aktif', tone: 'success' },
  suspended: { label: 'Askıda', tone: 'danger' },
  deleted: { label: 'Silindi', tone: 'neutral' },
  draft: { label: 'Taslak', tone: 'neutral' },
  confirmed: { label: 'Onaylandı', tone: 'success' },
  pending_payment: { label: 'Ödeme bekleniyor', tone: 'warning' },
  cancelled: { label: 'İptal edildi', tone: 'neutral' },
  completed: { label: 'Tamamlandı', tone: 'brand' },
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const s = STATUS[status] ?? { label: status, tone: 'neutral' as const };
  return (
    <Badge tone={s.tone} className={className}>
      {s.label}
    </Badge>
  );
}
