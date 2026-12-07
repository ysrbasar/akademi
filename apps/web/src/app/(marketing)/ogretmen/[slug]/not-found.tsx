import { UserX } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

export default function NotFound() {
  return (
    <div className="container-page py-20">
      <EmptyState icon={UserX} title="Bu öğretmen profili bulunamadı" description="Profil kaldırılmış veya henüz yayına alınmamış olabilir." action={<Button asChild><Link href="/ogretmenler">Diğer öğretmenlere göz at</Link></Button>} />
    </div>
  );
}
