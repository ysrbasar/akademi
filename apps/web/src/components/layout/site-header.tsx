'use client';
import { LayoutDashboard, Menu } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { useSession } from '@/hooks/use-session';
import { cn } from '@/lib/utils';
import { Logo } from './logo';

const NAV = [
  { href: '/ogretmenler', label: 'Öğretmen bul' },
  { href: '/#nasil-calisir', label: 'Nasıl çalışır?' },
  { href: '/#guvenlik', label: 'Güvenlik' },
  { href: '/ogretmen-ol', label: 'Öğretmen ol' },
  { href: '/#sss', label: 'SSS' },
];

export function SiteHeader() {
  const { user, isLoading } = useSession();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const authActions = user ? (
    <Button asChild size="sm">
      <Link href={user.homePath}>
        <LayoutDashboard /> Panelim
      </Link>
    </Button>
  ) : (
    <>
      <Button asChild variant="ghost" size="sm">
        <Link href="/giris">Giriş yap</Link>
      </Button>
      <Button asChild size="sm">
        <Link href="/kayit">Ücretsiz başla</Link>
      </Button>
    </>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-ink-100 bg-background/85 backdrop-blur-md">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo />
        <nav aria-label="Ana menü" className="hidden items-center gap-1 lg:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={cn('rounded-md px-3 py-2 text-sm font-medium text-ink-600 hover:bg-ink-100 hover:text-ink-900', pathname === n.href && 'text-brand-700')}>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className={cn('hidden items-center gap-2 lg:flex', isLoading && 'invisible')}>{authActions}</div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Menüyü aç">
              <Menu className="size-5" />
            </Button>
          </DialogTrigger>
          <DialogContent title="Menü" side="right">
            <nav aria-label="Mobil menü" className="flex flex-col">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className="rounded-md px-3 py-3 text-base font-semibold text-ink-800 hover:bg-ink-100">
                  {n.label}
                </Link>
              ))}
            </nav>
            <div className="mt-6 flex flex-col gap-2 border-t border-ink-100 pt-6 [&>*]:w-full" onClick={() => setOpen(false)}>
              {authActions}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </header>
  );
}
