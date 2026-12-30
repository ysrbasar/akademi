'use client';
import { CalendarDays, CreditCard, LineChart, Search } from 'lucide-react';
import Link from 'next/link';
import { NextLessonCard } from '@/components/demo/next-lesson';
import { PendingWidget } from '@/components/panel/pending-widget';
import { StudentList } from '@/components/panel/student-list';
import { VerifyEmailBanner } from '@/components/panel/verify-email-banner';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { useSession } from '@/hooks/use-session';
import { greeting } from '@/lib/utils';

export default function ParentDashboard() {
  const { user } = useSession();
  return (
    <div className="space-y-6">
      <VerifyEmailBanner />
      <PageHeader
        eyebrow="Veli paneli"
        title={`${greeting()}, ${user?.firstName ?? ''}`}
        description="Çocuklarınızın profillerini yönetin, uygun öğretmeni bulun ve gelişimlerini takip edin."
        actions={
          <Button asChild data-tour="search">
            <Link href="/ogretmenler"><Search /> Öğretmen bul</Link>
          </Button>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card data-tour="students" className="overflow-hidden">
          <CardHeader className="pb-4 sm:pb-4">
            <div>
              <CardTitle>Öğrencilerim</CardTitle>
              <CardDescription>Her çocuğunuz için ayrı profil. Öğretmenler yalnızca ad ve soyadın baş harfini görür.</CardDescription>
            </div>
            <Link href="/panel/veli/ogrenciler" className="shrink-0 text-sm font-semibold text-brand-700 hover:underline">Tümü</Link>
          </CardHeader>
          <div className="border-t border-ink-100">
            <StudentList compact />
          </div>
        </Card>
        <div className="space-y-4">
          <PendingWidget tour="lessons" demo={<NextLessonCard perspective="parent" />} demoHref="/panel/veli/dersler" icon={CalendarDays} phase={4} title="Yaklaşan dersler" description="Tanışma dersi ve rezervasyonlarınız, Zoom bağlantısı ve “Derse katıl” butonu burada görünecek." />
          <PendingWidget tour="progress" demoHref="/panel/veli/gelisim" icon={LineChart} phase={7} title="Gelişim karnesi" description="Öğretmen onaylı ders özetleri, işlenen konular ve ödevler burada toplanacak." />
          <PendingWidget tour="payments" demoHref="/panel/veli/odemeler" icon={CreditCard} phase={6} title="Ödemeler ve paketler" description="Ödeme geçmişi, ders kredileri ve faturalar. Kart bilgileriniz Odak’ta saklanmaz." />
        </div>
      </div>
    </div>
  );
}
