import { cn } from '@/lib/utils';

const COLORS: Record<string, string> = {
  indigo: 'bg-brand-100 text-brand-700',
  teal: 'bg-[#d8f5ef] text-[#0b7361]',
  amber: 'bg-accent-100 text-accent-600',
  rose: 'bg-[#ffe3ea] text-[#b4234a]',
  violet: 'bg-[#ede5ff] text-[#6a3fd1]',
  sky: 'bg-[#dff1ff] text-[#1b6bb0]',
};

export function Avatar({ text, color = 'indigo', size = 'md', className }: { text: string; color?: string; size?: 'sm' | 'md' | 'lg' | 'xl'; className?: string }) {
  const sizes = { sm: 'size-8 text-xs', md: 'size-10 text-sm', lg: 'size-14 text-lg', xl: 'size-20 text-2xl' };
  return (
    <span aria-hidden className={cn('inline-grid shrink-0 place-items-center rounded-full font-bold', COLORS[color] ?? COLORS.indigo, sizes[size], className)}>
      {text}
    </span>
  );
}
