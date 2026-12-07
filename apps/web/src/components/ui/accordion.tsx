'use client';
import * as A from '@radix-ui/react-accordion';
import { ChevronDown } from 'lucide-react';
import * as React from 'react';

export function Accordion({ items }: { items: { q: string; a: React.ReactNode }[] }) {
  return (
    <A.Root type="single" collapsible className="divide-y divide-border rounded-xl border border-border bg-surface">
      {items.map((it, i) => (
        <A.Item key={i} value={`s${i}`}>
          <A.Header>
            <A.Trigger className="group flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-semibold text-ink-900 hover:bg-ink-50 sm:px-6">
              {it.q}
              <ChevronDown className="size-5 shrink-0 text-ink-400 transition-transform group-data-[state=open]:rotate-180" aria-hidden />
            </A.Trigger>
          </A.Header>
          <A.Content className="overflow-hidden px-5 pb-5 text-sm leading-relaxed text-ink-600 sm:px-6">{it.a}</A.Content>
        </A.Item>
      ))}
    </A.Root>
  );
}
