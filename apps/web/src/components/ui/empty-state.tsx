import type { LucideIcon } from 'lucide-react';
import * as React from 'react';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
  compact?: boolean;
}

/** Boş ekran yerine kullanıcıyı bir sonraki adıma yönlendiren durum kartı. */
export function EmptyState({ icon: Icon, title, description, action, className, compact }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center text-center', compact ? 'px-4 py-6' : 'px-6 py-10', className)}>
      <span className={cn('grid place-items-center rounded-2xl bg-brand-50 text-brand-600', compact ? 'size-11' : 'size-14')}>
        <Icon className={compact ? 'size-5' : 'size-6'} aria-hidden />
      </span>
      <h3 className={cn('font-bold text-ink-900', compact ? 'mt-3 text-sm' : 'mt-4 text-base')}>{title}</h3>
      <p className={cn('max-w-sm text-muted', compact ? 'mt-1 text-[13px]' : 'mt-1.5 text-sm')}>{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
