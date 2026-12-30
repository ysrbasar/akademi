'use client';
import {
  Bell,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  CreditCard,
  FileSearch,
  FileUp,
  GraduationCap,
  HelpCircle,
  Home,
  LifeBuoy,
  LineChart,
  LogOut,
  Menu,
  NotebookPen,
  Search,
  Shield,
  ShieldCheck,
  User,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ROLE_LABELS, isStaff, type Role } from '@odak/shared';
import { OnboardingProvider, useOnboarding } from '@/components/onboarding/onboarding-provider';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { PhaseBadge } from '@/components/ui/coming-soon';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Dropdown, DropdownContent, DropdownItem, DropdownLabel, DropdownSeparator, DropdownTrigger } from '@/components/ui/dropdown';
import { Skeleton } from '@/components/ui/skeleton';
import { useLogout, useSession } from '@/hooks/use-session';
import { DEMO_MODE } from '@/lib/api';
import type { SessionUser } from '@/lib/types';
import { cn, initials } from '@/lib/utils';
import { LogoMark } from './logo';

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Henüz geliştirilmemişse açılacağı faz; öğe tıklanamaz ve açıkça işaretlenir. */
  phase?: number;
  tour?: string;
  exact?: boolean;
  /** Demo sürümünde bu bölüm örnek verilerle açılır. */
  demoHref?: string;
}

function navFor(user: SessionUser): { main: NavItem[]; mobile: NavItem[] } {
  const r = user.roles;
  let main: NavItem[] = [];
  if (isStaff(r)) {
    main = [
      { href: '/yonetim', label: 'Genel bakış', icon: Home, exact: true },
      { href: '/yonetim/kullanicilar', label: 'Kullanıcılar', icon: Users },
      ...(r.includes('admin') || r.includes('super_admin') ? [{ href: '/yonetim/denetim', label: 'Denetim kayıtları', icon: FileSearch }] : []),
      { href: '#', demoHref: '/yonetim/onaylar', label: 'Öğretmen onayları', icon: ClipboardCheck, phase: 2 },
      { href: '#', demoHref: '/yonetim/rezervasyonlar', label: 'Rezervasyonlar', icon: CalendarDays, phase: 4 },
      { href: '#', demoHref: '/yonetim/finans', label: 'Finans', icon: Wallet, phase: 6 },
    ];
  } else if (r.includes('teacher')) {
    main = [
      { href: '/panel/ogretmen', label: 'Ana sayfa', icon: Home, exact: true },
      { href: '/panel/ogretmen/profil', label: 'Profilim', icon: UserRound },
      { href: '#', demoHref: '/panel/ogretmen/takvim', label: 'Takvim', icon: CalendarDays, phase: 4 },
      { href: '#', demoHref: '/panel/ogretmen/rezervasyonlar', label: 'Rezervasyonlar', icon: ClipboardCheck, phase: 4 },
      { href: '#', demoHref: '/panel/ogretmen/ogrenciler', label: 'Öğrencilerim', icon: Users, phase: 4 },
      { href: '#', demoHref: '/panel/ogretmen/ozetler', label: 'Ders özetleri', icon: NotebookPen, phase: 7 },
      { href: '#', demoHref: '/panel/ogretmen/kazanclar', label: 'Kazançlarım', icon: Wallet, phase: 6 },
      { href: '#', demoHref: '/panel/ogretmen/belgeler', label: 'Belgelerim', icon: FileUp, phase: 2 },
    ];
  } else if (r.includes('parent')) {
    main = [
      { href: '/panel/veli', label: 'Ana sayfa', icon: Home, exact: true },
      { href: '/panel/veli/ogrenciler', label: 'Öğrencilerim', icon: GraduationCap },
      { href: '/ogretmenler', label: 'Öğretmen bul', icon: Search },
      { href: '#', demoHref: '/panel/veli/dersler', label: 'Derslerim', icon: CalendarDays, phase: 4 },
      { href: '#', demoHref: '/panel/veli/gelisim', label: 'Gelişim karnesi', icon: LineChart, phase: 7 },
      { href: '#', demoHref: '/panel/veli/odemeler', label: 'Ödemeler', icon: CreditCard, phase: 6 },
    ];
  } else if (r.includes('student')) {
    main = [
      { href: '/panel/ogrenci', label: 'Ana sayfa', icon: Home, exact: true },
      { href: '#', demoHref: '/panel/ogrenci/program', label: 'Ders programım', icon: CalendarDays, phase: 4 },
      { href: '#', demoHref: '/panel/ogrenci/odevler', label: 'Ödevlerim', icon: BookOpen, phase: 7 },
      { href: '#', demoHref: '/panel/ogrenci/gelisim', label: 'Gelişimim', icon: LineChart, phase: 7 },
    ];
  }
  const account: NavItem[] = [
    { href: '/hesap/profil', label: 'Hesabım', icon: User },
    { href: '/hesap/guvenlik', label: 'Güvenlik', icon: ShieldCheck },
    ...(r.includes('student') ? [] : [{ href: '/hesap/bildirimler', label: 'Bildirimler', icon: Bell, tour: 'notifications' }]),
  ];
  let all = [...main, ...account];
  if (DEMO_MODE) all = all.map((n) => (n.demoHref ? { ...n, href: n.demoHref, phase: undefined } : n));
  const mobile = all.filter((n) => !n.phase).slice(0, 4);
  return { main: all, mobile };
}

function isActive(pathname: string, item: NavItem) {
  if (item.phase) return false;
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function NavList({ items, pathname, onNavigate }: { items: NavItem[]; pathname: string; onNavigate?: () => void }) {
  return (
    <ul className="space-y-0.5">
      {items.map((item) => {
        const Icon = item.icon;
        const active = isActive(pathname, item);
        if (item.phase) {
          return (
            <li key={item.label}>
              <span aria-disabled="true" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-ink-400" title={`Bu bölüm ${item.phase}. fazda açılacak`}>
                <Icon className="size-[18px]" aria-hidden />
                <span className="flex-1">{item.label}</span>
                <PhaseBadge phase={item.phase} />
              </span>
            </li>
          );
        }
        return (
          <li key={item.label}>
            <Link
              href={item.href}
              onClick={onNavigate}
              data-tour={item.tour}
              aria-current={active ? 'page' : undefined}
              className={cn('flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors', active ? 'bg-brand-50 text-brand-700' : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900')}
            >
              <Icon className="size-[18px]" aria-hidden />
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function HelpMenu() {
  const { tourKey, start } = useOnboarding();
  return (
    <Dropdown>
      <DropdownTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Yardım">
          <HelpCircle className="size-5" />
        </Button>
      </DropdownTrigger>
      <DropdownContent>
        <DropdownLabel>Yardım</DropdownLabel>
        {tourKey && (
          <DropdownItem onSelect={() => start(true)}>
            <GraduationCap /> Panel turunu başlat
          </DropdownItem>
        )}
        <DropdownItem asChild>
          <Link href="/#sss">
            <LifeBuoy /> Sıkça sorulan sorular
          </Link>
        </DropdownItem>
      </DropdownContent>
    </Dropdown>
  );
}

function UserMenu({ user }: { user: SessionUser }) {
  const logout = useLogout();
  return (
    <Dropdown>
      <DropdownTrigger asChild>
        <button type="button" className="flex items-center gap-2 rounded-full p-0.5 pr-2 hover:bg-ink-100" aria-label="Hesap menüsü">
          <Avatar text={initials(user.firstName, user.lastName)} size="sm" />
          <span className="hidden text-sm font-semibold text-ink-800 sm:inline">{user.firstName}</span>
        </button>
      </DropdownTrigger>
      <DropdownContent>
        <DropdownLabel>
          <span className="block font-semibold text-ink-900">
            {user.firstName} {user.lastName}
          </span>
          {user.roles.map((r) => ROLE_LABELS[r as Role]).join(', ')}
        </DropdownLabel>
        <DropdownSeparator />
        <DropdownItem asChild>
          <Link href="/hesap/profil"><User /> Hesabım</Link>
        </DropdownItem>
        <DropdownItem asChild>
          <Link href="/hesap/guvenlik"><Shield /> Güvenlik ve oturumlar</Link>
        </DropdownItem>
        <DropdownSeparator />
        <DropdownItem onSelect={() => void logout()} className="text-danger-600 [&_svg]:text-danger-600">
          <LogOut /> Çıkış yap
        </DropdownItem>
      </DropdownContent>
    </Dropdown>
  );
}

function ShellInner({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { main, mobile } = navFor(user);
  const current = main.find((n) => isActive(pathname, n));

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-ink-100 bg-surface lg:flex">
        <Link href={user.homePath} className="flex h-16 items-center gap-2 px-5">
          <LogoMark />
          <span className="text-xl font-extrabold">Odak</span>
        </Link>
        <nav aria-label="Panel menüsü" className="flex-1 overflow-y-auto px-3 py-4">
          <NavList items={main} pathname={pathname} />
        </nav>
        <p className="border-t border-ink-100 px-5 py-4 text-xs text-muted">{DEMO_MODE ? 'Demo: tüm bölümler örnek verilerle açık.' : 'Faz rozetli bölümler geliştirme planına göre açılacak.'}</p>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-ink-100 bg-background/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Menüyü aç">
                  <Menu className="size-5" />
                </Button>
              </DialogTrigger>
              <DialogContent title="Menü" side="right">
                <NavList items={main} pathname={pathname} onNavigate={() => setOpen(false)} />
              </DialogContent>
            </Dialog>
            <p className="truncate text-sm font-semibold text-ink-500">
              <span className="hidden sm:inline">{ROLE_LABELS[(user.roles.find((r) => r !== 'student') ?? user.roles[0]) as Role]} paneli · </span>
              <span className="text-ink-900">{current?.label ?? 'Panel'}</span>
            </p>
          </div>
          <div className="flex items-center gap-1">
            <HelpMenu />
            <UserMenu user={user} />
          </div>
        </header>

        <main id="icerik" className="flex-1 px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>

        <nav aria-label="Hızlı menü" className="fixed inset-x-0 bottom-0 z-30 grid border-t border-ink-100 bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden" style={{ gridTemplateColumns: `repeat(${mobile.length}, 1fr)` }}>
          {mobile.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item);
            return (
              <Link key={item.label} href={item.href} aria-current={active ? 'page' : undefined} className={cn('flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold', active ? 'text-brand-700' : 'text-ink-500')}>
                <Icon className="size-5" aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

/**
 * Tüm paneller için ortak kabuk. Erişim kuralları:
 * - Oturum yoksa giriş sayfasına (dönüş adresiyle) yönlendirir.
 * - `roles` verilmişse ve kullanıcıda yoksa kendi ana paneline yönlendirir.
 * - MFA kurulumu zorunlu yöneticileri güvenlik sayfasına yönlendirir.
 * Asıl yetki kontrolü her zaman API'dedir; bu katman yalnızca kullanıcı deneyimi içindir.
 */
export function PanelShell({ roles, children }: { roles?: Role[]; children: React.ReactNode }) {
  const { user, isLoading } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  const roleMismatch = !!user && !!roles && !roles.some((r) => user.roles.includes(r));
  const mfaRedirect = !!user?.mfaSetupRequired && !pathname.startsWith('/hesap/guvenlik');

  useEffect(() => {
    if (isLoading) return;
    if (!user) router.replace(`/giris?next=${encodeURIComponent(pathname)}`);
    else if (mfaRedirect) router.replace('/hesap/guvenlik?mfa=zorunlu');
    else if (roleMismatch) router.replace(user.homePath);
  }, [isLoading, user, roleMismatch, mfaRedirect, router, pathname]);

  if (isLoading || !user || roleMismatch || mfaRedirect) {
    return (
      <div className="grid min-h-dvh place-items-center" role="status" aria-label="Panel yükleniyor">
        <div className="w-64 space-y-3">
          <Skeleton className="mx-auto size-10 rounded-xl" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-2/3" />
        </div>
      </div>
    );
  }

  return (
    <OnboardingProvider>
      <ShellInner user={user}>{children}</ShellInner>
    </OnboardingProvider>
  );
}
