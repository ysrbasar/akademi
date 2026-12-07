import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import * as React from 'react';
import { cn } from '@/lib/utils';

const TONES = {
  info: { cls: 'bg-info-50 text-info-600 border-info-600/15', Icon: Info },
  success: { cls: 'bg-success-50 text-success-700 border-success-600/15', Icon: CheckCircle2 },
  warning: { cls: 'bg-warning-50 text-warning-700 border-warning-600/20', Icon: AlertTriangle },
  danger: { cls: 'bg-danger-50 text-danger-700 border-danger-600/15', Icon: XCircle },
};

export function Alert({ tone = 'info', title, children, className, action }: { tone?: keyof typeof TONES; title?: string; children?: React.ReactNode; className?: string; action?: React.ReactNode }) {
  const { cls, Icon } = TONES[tone];
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn('flex gap-3 rounded-lg border p-4 text-sm', cls, className)}>
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn('text-ink-700', title && 'mt-0.5')}>{children}</div>}
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </div>
  );
}
