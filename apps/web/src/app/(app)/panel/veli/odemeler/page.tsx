'use client';
import { useQuery } from '@tanstack/react-query';
import { CreditCard, ReceiptText, RotateCcw, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { DemoNote, DemoOnly } from '@/components/demo/demo-only';
import { money, when } from '@/components/demo/lessons';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader, StatCard } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';

interface Row { id: string; bookingId: string; description: string; teacherName: string; startAt: string; amountKurus: number; status: 'paid' | 'refunded'; createdAt: string; refundedAt: string | null }

export default function PaymentsPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Veli paneli" title="Ödemeler" description="Ödeme geçmişiniz ve iadeleriniz. Kart bilgileriniz Odak’ta saklanmaz; ödemeyi lisanslı ödeme kuruluşu alır." />
      <DemoOnly phase={6} title="Ödemeler">
        <Payments />
      </DemoOnly>
    </div>
  );
}

function Payments() {
  const q = useQuery({ queryKey: ['demo-payments'], queryFn: () => api.get<{ items: Row[]; totals: { paidKurus: number; refundedKurus: number } }>('/demo/parent/payments') });
  if (q.isLoading) return <Skeleton className="h-64" />;
  const d = q.data!;
  return (
    <div className="space-y-6">
      <DemoNote>Gösterilen ödemeler örnek kayıtlardır; gerçek para hareketi yoktur ve fatura üretilmez.</DemoNote>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Toplam ödenen" value={money(d.totals.paidKurus)} icon={<CreditCard />} />
        <StatCard label="İade edilen" value={money(d.totals.refundedKurus)} icon={<RotateCcw />} />
        <StatCard label="Kayıtlı kart" value="Yok" hint="Kart bilgisi saklanmaz" icon={<ShieldCheck />} />
      </div>
      <Card className="overflow-hidden">
        <CardHeader className="pb-4 sm:pb-4"><CardTitle><ReceiptText className="mr-2 inline size-5" />Ödeme geçmişi</CardTitle></CardHeader>
        {d.items.length === 0 ? (
          <CardContent><EmptyState compact icon={ReceiptText} title="Henüz ödeme yok" description="Ücretli bir ders aldığınızda burada görünür." /></CardContent>
        ) : (
          <div className="overflow-x-auto border-t border-ink-100">
            <table className="w-full text-sm">
              <thead className="bg-ink-50 text-left text-xs uppercase tracking-wider text-muted">
                <tr><th className="px-5 py-3">Tarih</th><th className="px-5 py-3">Açıklama</th><th className="px-5 py-3">Öğretmen</th><th className="px-5 py-3 text-right">Tutar</th><th className="px-5 py-3">Durum</th></tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {d.items.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap px-5 py-3">{when(r.createdAt)}</td>
                    <td className="px-5 py-3"><Link href={`/ders/${r.bookingId}`} className="font-medium hover:text-brand-700">{r.description}</Link><span className="block text-xs text-muted">Ders: {when(r.startAt)}</span></td>
                    <td className="px-5 py-3">{r.teacherName}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-right font-semibold">{money(r.amountKurus)}</td>
                    <td className="px-5 py-3">{r.status === 'paid' ? <Badge tone="success">Ödendi</Badge> : <Badge tone="neutral" title={r.refundedAt ? `İade: ${when(r.refundedAt)}` : undefined}>İade edildi</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
