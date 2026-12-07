import Link from 'next/link';
import { cn } from '@/lib/utils';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('size-8', className)}>
      <rect width="32" height="32" rx="9" className="fill-brand-600" />
      <circle cx="16" cy="16" r="8.5" fill="none" stroke="white" strokeWidth="3" />
      <circle cx="16" cy="16" r="3" className="fill-accent-400" />
    </svg>
  );
}

export function Logo({ href = '/', className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn('inline-flex items-center gap-2 rounded-md', className)} aria-label="Odak ana sayfa">
      <LogoMark />
      <span className="text-xl font-extrabold tracking-tight text-ink-900">Odak</span>
    </Link>
  );
}
