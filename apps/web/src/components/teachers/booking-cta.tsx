'use client';
import { CalendarPlus, Construction } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { useSession } from '@/hooks/use-session';

/**
 * Rezervasyon çağrısı. Takvim ve rezervasyon modülü Faz 4'te açılacak; o zamana kadar buton
 * kullanıcıyı sahte bir akışa sokmak yerine durumu açıkça anlatır ve bir sonraki adımı önerir.
 */
export function BookingCta({ teacherName }: { teacherName: string }) {
  const [open, setOpen] = useState(false);
  const { user } = useSession();
  return (
    <>
      <Button size="lg" className="mt-6 w-full" onClick={() => setOpen(true)}>
        <CalendarPlus /> Tanışma dersi planla
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Online rezervasyon çok yakında">
          <div className="flex gap-3 rounded-lg bg-warning-50 p-4 text-sm text-warning-700">
            <Construction className="size-5 shrink-0" aria-hidden />
            <p>Takvim ve rezervasyon modülü geliştirme planının 4. fazında açılacak. Şu anda {teacherName} ile ders planlanamaz ve ödeme alınmaz.</p>
          </div>
          <p className="mt-4 text-sm text-ink-700">Bu sürede hesabınızı oluşturup öğrenci profilinizi hazırlayabilirsiniz; rezervasyon açıldığında tek adımda ders planlarsınız.</p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setOpen(false)}>Kapat</Button>
            {user ? (
              <Button asChild><Link href={user.homePath}>Panelime git</Link></Button>
            ) : (
              <Button asChild><Link href="/kayit">Ücretsiz hesap oluştur</Link></Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
