import { BadgeCheck, LineChart, ShieldCheck } from 'lucide-react';
import { Logo } from '@/components/layout/logo';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_minmax(420px,520px)]">
      <main id="icerik" className="flex flex-col px-5 py-6 sm:px-10">
        <Logo />
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">{children}</div>
      </main>
      <aside className="relative hidden overflow-hidden bg-brand-600 p-12 text-white lg:flex lg:flex-col lg:justify-end">
        <div aria-hidden className="absolute -right-24 -top-24 size-96 rounded-full border-[48px] border-white/10" />
        <div aria-hidden className="absolute right-24 top-40 size-16 rounded-full bg-accent-400/90" />
        <h2 className="text-3xl font-extrabold leading-tight text-white">Doğru öğretmeni bul.<br />Güvenle ders al.<br />Gelişimini takip et.</h2>
        <ul className="mt-8 space-y-3 text-brand-100">
          <li className="flex items-center gap-3"><ShieldCheck className="size-5 text-accent-400" aria-hidden />Kimliği ve eğitimi incelenmiş öğretmenler</li>
          <li className="flex items-center gap-3"><BadgeCheck className="size-5 text-accent-400" aria-hidden />Veli kontrolünde öğrenci hesapları</li>
          <li className="flex items-center gap-3"><LineChart className="size-5 text-accent-400" aria-hidden />Her dersten sonra gelişim özeti</li>
        </ul>
      </aside>
    </div>
  );
}
