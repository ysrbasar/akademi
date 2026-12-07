'use client';
import * as C from '@radix-ui/react-checkbox';
import { Check } from 'lucide-react';
import * as React from 'react';
import { cn } from '@/lib/utils';

export const Checkbox = React.forwardRef<React.ElementRef<typeof C.Root>, React.ComponentPropsWithoutRef<typeof C.Root>>(({ className, ...props }, ref) => (
  <C.Root
    ref={ref}
    className={cn(
      'peer grid size-5 shrink-0 place-items-center rounded-[6px] border border-ink-300 bg-surface transition-colors focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus)] data-[state=checked]:border-primary data-[state=checked]:bg-primary aria-[invalid=true]:border-danger-600',
      className,
    )}
    {...props}
  >
    <C.Indicator>
      <Check className="size-3.5 text-white" strokeWidth={3} />
    </C.Indicator>
  </C.Root>
));
Checkbox.displayName = 'Checkbox';
