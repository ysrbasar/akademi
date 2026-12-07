'use client';
import { ShieldCheck } from 'lucide-react';
import { StudentList } from '@/components/panel/student-list';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';

export default function ParentStudentsPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Öğrencilerim" description="Öğrenci profillerini, öğrenci girişlerini ve parolalarını buradan yönetirsiniz. Öğrenci hesapları her zaman sizin kontrolünüzdedir." />
      <Card data-tour="students" className="overflow-hidden">
        <StudentList />
      </Card>
      <div className="flex items-start gap-3 rounded-xl bg-brand-50/60 p-4 text-sm text-ink-700">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden />
        <p>
          Öğrenci girişi e-posta gerektirmez; çocuğunuz kullanıcı adı ve sizin belirlediğiniz parolayla giriş yapar. Öğrenciler ödeme yapamaz, öğretmenle özel mesajlaşamaz ve hesap ayarlarını değiştiremez.
        </p>
      </div>
    </div>
  );
}
