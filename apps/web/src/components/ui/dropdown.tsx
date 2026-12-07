'use client';
import * as DM from '@radix-ui/react-dropdown-menu';
import * as React from 'react';
import { cn } from '@/lib/utils';

export const Dropdown = DM.Root;
export const DropdownTrigger = DM.Trigger;

export function DropdownContent({ className, ...props }: React.ComponentPropsWithoutRef<typeof DM.Content>) {
  return (
    <DM.Portal>
      <DM.Content sideOffset={8} align="end" className={cn('z-50 min-w-56 rounded-xl border border-border bg-surface p-1.5 shadow-[var(--shadow-raised)] data-[state=open]:animate-fade-in', className)} {...props} />
    </DM.Portal>
  );
}

export function DropdownItem({ className, ...props }: React.ComponentPropsWithoutRef<typeof DM.Item>) {
  return <DM.Item className={cn('flex cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 text-sm text-ink-700 outline-none data-[highlighted]:bg-ink-100 data-[highlighted]:text-ink-900 [&_svg]:size-4 [&_svg]:text-ink-400', className)} {...props} />;
}

export function DropdownSeparator() {
  return <DM.Separator className="my-1.5 h-px bg-ink-100" />;
}

export function DropdownLabel({ className, ...props }: React.ComponentPropsWithoutRef<typeof DM.Label>) {
  return <DM.Label className={cn('px-3 py-2 text-xs text-muted', className)} {...props} />;
}
