'use client';
import { useQuery } from '@tanstack/react-query';
import { Banknote, Percent, RotateCcw, Wallet } from 'lucide-react';
import { DemoNote, DemoOnly } from '@/components/demo/demo-only';
import { money, when } from '@/components/demo/lessons';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader, StatCard } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import type { Payment } from '@/lib/demo/lesson-types';

interface Data {
  totals: { grossKurus: number; commissionKurus: number; providerFeeKurus: number; teacherNetKurus: number; refundedKurus: number };
  byTeacher: { teacherName: string; lessons: number; grossKurus: number; netKurus: number }[];
  payments: Payment[];
}

export default function FinancePage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Yönetim" title="Finans" description="Tahsilatlar, platform komisyonu, ödeme kuruluşu kesintileri ve öğretmenlere aktarılacak net tutarlar." />
      <DemoOnly phase={6} title="Finans">
        <Finance />
      </DemoOnly>
    </div>
  );
}

function Finance() {
  const q = useQuery({ queryKey: ['demo-finance'], queryFn: () => api.get<Data>('/demo/admin/finance') });
  if (q.isLoading) return <Skeleton className="h-64" />;
  const d = q.data!;
  return (
    <div className="space-y-6">
      <DemoNote>Örnek ödemelerden hesaplanır; gerçek ödeme kuruluşu bağlantısı ve para hareketi yoktur.</DemoNote>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Brüt tahsilat" value={money(d.totals.grossKurus)} icon={<Banknote />} />
        <StatCard label="Platform komisyonu" value={money(d.totals.commissionKurus)} icon={<Percent />} />
        <StatCard label="Öğretmenlere net" value={money(d.totals.teacherNetKurus)} hint={`Ödeme kuruluşu kesintisi: ${money(d.totals.providerFeeKurus)}`} icon={<Wallet />} />
        <StatCard label="İadeler" value={money(d.totals.refundedKurus)} icon={<RotateCcw />} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <Card className="h-fit overflow-hidden">
          <CardHeader className="pb-4 sm:pb-4"><CardTitle>Öğretmen bazında</CardTitle></CardHeader>
          <table className="w-full border-t border-ink-100 text-sm">
            <thead className="bg-ink-50 text-left text-xs uppercase tracking-wider text-muted"><tr><th className="px-4 py-3">Öğretmen</th><th className="px-4 py-3 text-right">Ders</th><th className="px-4 py-3 text-right">Brüt</th><th className="px-4 py-3 text-right">Net</th></tr></thead>
            <tbody className="divide-y divide-ink-100">
              {d.byTeacher.map((t) => (
                <tr key={t.teacherName}><td className="px-4 py-3 font-medium">{t.teacherName}</td><td className="px-4 py-3 text-right">{t.lessons}</td><td className="whitespace-nowrap px-4 py-3 text-right">{money(t.grossKurus)}</td><td className="whitespace-nowrap px-4 py-3 text-right font-semibold">{money(t.netKurus)}</td></tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card className="overflow-hidden">
          <CardHeader className="pb-4 sm:pb-4"><CardTitle>Ödeme hareketleri</CardTitle></CardHeader>
          <div className="overflow-x-auto border-t border-ink-100">
            <table className="w-full text-sm">
              <thead className="bg-ink-50 text-left text-xs uppercase tracking-wider text-muted"><tr><th className="px-4 py-3">Tarih</th><th className="px-4 py-3">Açıklama</th><th className="px-4 py-3 text-right">Tutar</th><th className="px-4 py-3 text-right">Komisyon</th><th className="px-4 py-3">Durum</th></tr></thead>
              <tbody className="divide-y divide-ink-100">
                {d.payments.map((p) => (
                  <tr key={p.id}>
                    <td className="whitespace-nowrap px-4 py-3">{when(p.createdAt)}</td>
                    <td className="px-4 py-3">{p.description}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">{money(p.amountKurus)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">{money(p.platformCommissionKurus)}</td>
                    <td className="px-4 py-3">{p.status === 'paid' ? <Badge tone="success">Tahsil edildi</Badge> : <Badge tone="neutral">İade</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
