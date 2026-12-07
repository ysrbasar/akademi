'use client';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import * as React from 'react';
import { cn } from '@/lib/utils';

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

/**
 * Modal. Mobilde alttan açılan sayfa (bottom sheet), masaüstünde ortalanmış pencere.
 * `side="right"` ile masaüstünde sağdan açılan çekmece (drawer) olur.
 */
export function DialogContent({ className, children, title, description, side = 'center', ...props }: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & { title: string; description?: string; side?: 'center' | 'right' }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink-900/40 backdrop-blur-[2px] data-[state=open]:animate-fade-in" />
      <DialogPrimitive.Content
        className={cn(
          'fixed z-50 flex max-h-[92dvh] flex-col bg-surface shadow-[var(--shadow-raised)] focus:outline-none data-[state=open]:animate-slide-up',
          'inset-x-0 bottom-0 rounded-t-2xl',
          side === 'center' && 'sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl',
          side === 'right' && 'sm:inset-y-0 sm:left-auto sm:right-0 sm:h-dvh sm:max-h-dvh sm:w-full sm:max-w-md sm:rounded-none sm:rounded-l-2xl',
          className,
        )}
        {...props}
      >
        <div className="flex items-start justify-between gap-4 border-b border-ink-100 px-5 py-4 sm:px-6">
          <div>
            <DialogPrimitive.Title className="text-lg font-bold text-ink-900">{title}</DialogPrimitive.Title>
            {description ? <DialogPrimitive.Description className="mt-1 text-sm text-muted">{description}</DialogPrimitive.Description> : <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>}
          </div>
          <DialogPrimitive.Close className="-mr-2 rounded-md p-2 text-ink-500 hover:bg-ink-100 hover:text-ink-900" aria-label="Kapat">
            <X className="size-5" />
          </DialogPrimitive.Close>
        </div>
        <div className="overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

/** Kritik işlemler için onay penceresi. */
export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel, tone = 'danger', loading, onConfirm }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; description: string; confirmLabel: string; tone?: 'danger' | 'primary'; loading?: boolean; onConfirm: () => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={title}>
        <p className="text-sm leading-relaxed text-ink-700">{description}</p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <DialogClose className="inline-flex h-11 items-center justify-center rounded-md border border-border px-4 text-sm font-semibold text-ink-800 hover:bg-ink-50">Vazgeç</DialogClose>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={cn('inline-flex h-11 items-center justify-center rounded-md px-4 text-sm font-semibold text-white disabled:opacity-60', tone === 'danger' ? 'bg-danger-600 hover:bg-danger-700' : 'bg-primary hover:bg-primary-hover')}
          >
            {loading ? 'İşleniyor…' : confirmLabel}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
