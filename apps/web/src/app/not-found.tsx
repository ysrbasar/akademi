import { Compass } from 'lucide-react';
import Link from 'next/link';
import { Logo } from '@/components/layout/logo';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center p-6">
      <div className="text-center">
        <Logo />
        <EmptyState icon={Compass} title="Aradığınız sayfa bulunamadı" description="Bağlantı hatalı olabilir veya sayfa taşınmış olabilir." action={<Button asChild><Link href="/">Ana sayfaya dön</Link></Button>} />
      </div>
    </div>
  );
}
