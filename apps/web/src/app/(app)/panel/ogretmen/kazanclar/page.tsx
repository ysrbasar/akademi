'use client';
import { useQuery } from '@tanstack/react-query';
import { Banknote, Hourglass, Percent, Wallet } from 'lucide-react';
import { DemoNote, DemoOnly } from '@/components/demo/demo-only';
import { money, shortWhen } from '@/components/demo/lessons';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader, StatCard } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';

interface Row { id: string; startAt: string; studentName: string; description: string; amountKurus: number; platformCommissionKurus: number; providerFeeKurus: number; teacherNetKurus: number; rateBps: number; lessonNumber: number; payoutStatus: 'available' | 'pending' | 'refunded' }
interface Data { items: Row[]; totals: { grossKurus: number; commissionKurus: number; providerFeeKurus: number; netKurus: number; pendingNetKurus: number } }

const PAYOUT = { available: { label: 'Hak edildi', tone: 'success' }, pending: { label: 'Ders sonrası', tone: 'warning' }, refunded: { label: 'İade', tone: 'neutral' } } as const;

export default function EarningsPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Öğretmen paneli" title="Kazançlarım" description="Her ders için brüt ücret, platform komisyonu, ödeme kuruluşu kesintisi ve net kazancınız ayrı kalemlerle gösterilir." />
      <DemoOnly phase={6} title="Kazançlarım">
        <Earnings />
      </DemoOnly>
    </div>
  );
}

function Earnings() {
  const q = useQuery({ queryKey: ['demo-earnings'], queryFn: () => api.get<Data>('/demo/teacher/earnings') });
  if (q.isLoading) return <Skeleton className="h-64" />;
  const d = q.data!;
  return (
    <div className="space-y-6">
      <DemoNote>Tutarlar örnek ödemelerden hesaplanır; gerçek para hareketi ve banka ödemesi yoktur. Komisyon, gerçek sürümle aynı kademeli kurala göre hesaplanır (ilk 4 ders %20, 5–12 %15, 13–24 %12, sonrası %10).</DemoNote>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Brüt (hak edilen)" value={money(d.totals.grossKurus)} icon={<Banknote />} />
        <StatCard label="Platform komisyonu" value={money(d.totals.commissionKurus)} icon={<Percent />} />
        <StatCard label="Net kazanç" value={money(d.totals.netKurus)} hint={`Ödeme kuruluşu kesintisi: ${money(d.totals.providerFeeKurus)}`} icon={<Wallet />} />
        <StatCard label="Bekleyen (yaklaşan dersler)" value={money(d.totals.pendingNetKurus)} hint="Ders tamamlanınca hak edilir" icon={<Hourglass />} />
      </div>
      <Card className="overflow-hidden">
        <CardHeader className="pb-4 sm:pb-4"><CardTitle>Ders bazında döküm</CardTitle></CardHeader>
        <div className="overflow-x-auto border-t border-ink-100">
          <table className="w-full text-sm">
            <thead className="bg-ink-50 text-left text-xs uppercase tracking-wider text-muted">
              <tr><th className="px-4 py-3">Ders</th><th className="px-4 py-3 text-right">Brüt</th><th className="px-4 py-3 text-right">Komisyon</th><th className="px-4 py-3 text-right">Kesinti</th><th className="px-4 py-3 text-right">Net</th><th className="px-4 py-3">Durum</th></tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {d.items.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3"><span className="font-medium">{r.description}</span><span className="block text-xs text-muted">{shortWhen(r.startAt)} · {r.lessonNumber}. ücretli ders</span></td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">{money(r.amountKurus)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">−{money(r.platformCommissionKurus)} <span className="text-xs text-muted">(%{(r.rateBps / 100).toLocaleString('tr-TR')})</span></td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">−{money(r.providerFeeKurus)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-semibold">{money(r.teacherNetKurus)}</td>
                  <td className="px-4 py-3"><Badge tone={PAYOUT[r.payoutStatus].tone}>{PAYOUT[r.payoutStatus].label}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
