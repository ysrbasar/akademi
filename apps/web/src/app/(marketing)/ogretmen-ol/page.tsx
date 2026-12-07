import { BadgeCheck, CalendarDays, FileCheck2, LineChart, ShieldCheck, Video, Wallet } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Öğretmen ol — Odak ile online özel ders verin',
  description: 'Profilinizi oluşturun, belgelerinizi doğrulatın, takviminizi yönetin. Kademeli ve şeffaf komisyonla online özel ders verin.',
};

const FEATURES = [
  { icon: CalendarDays, title: 'Takvim ve rezervasyon', desc: 'Haftalık müsaitliğinizi belirleyin; çakışan rezervasyon oluşmaz.' },
  { icon: Video, title: 'Zoom ile online ders', desc: 'Ders onaylanınca toplantı otomatik oluşturulur; bağlantı yalnızca taraflara görünür.' },
  { icon: LineChart, title: 'Ders özeti ve gelişim karnesi', desc: 'Her dersten sonra kısa özet ve ödev girin; veli gelişimi takip etsin.' },
  { icon: Wallet, title: 'Şeffaf kazanç ekranı', desc: 'Brüt ücret, platform komisyonu, ödeme kuruluşu kesintisi ve net kazancınız ayrı ayrı.' },
];

const STEPS = [
  'Hesabınızı oluşturun ve e-postanızı doğrulayın.',
  'Profilinizi tamamlayın: tanıtım, dersler, seviyeler, ücret.',
  'Kimlik ve eğitim belgelerinizi yükleyin (yalnızca yetkili ekip görür).',
  'Ekibimiz belgelerinizi inceler; onaydan sonra profiliniz yayına alınır.',
];

export default function BecomeTeacherPage() {
  return (
    <>
      <section className="bg-surface py-16 sm:py-20">
        <div className="container-page grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-sm font-semibold text-brand-600">Öğretmenler için</p>
            <h1 className="mt-2 text-3xl font-extrabold sm:text-5xl sm:leading-tight">Öğretmenliğe odaklanın, gerisini Odak yönetsin.</h1>
            <p className="mt-4 text-lg text-ink-600">Rezervasyon, ders bağlantısı, hatırlatma ve ödeme takibi tek bir dijital ofiste.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild size="lg"><Link href="/kayit?rol=ogretmen">Başvuruyu başlat</Link></Button>
              <Button asChild size="lg" variant="outline"><Link href="/giris">Zaten hesabım var</Link></Button>
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-background p-6 sm:p-8">
            <h2 className="text-lg font-bold">Kademeli ve adil komisyon</h2>
            <p className="mt-1 text-sm text-muted">Aynı öğrenciyle ders sayınız arttıkça komisyon azalır. Her ödemede uygulanan oran işlem kaydına sabitlenir.</p>
            <table className="mt-5 w-full text-sm">
              <thead><tr className="text-left text-muted"><th className="pb-2 font-medium">Öğrenciyle ders sayısı</th><th className="pb-2 text-right font-medium">Komisyon</th></tr></thead>
              <tbody className="divide-y divide-ink-100">
                {[['1–4', '%20'], ['5–12', '%15'], ['13–24', '%12'], ['25 ve üzeri', '%10'], ['Kendi getirdiğiniz öğrenci', '%4 altyapı bedeli']].map(([a, b]) => (
                  <tr key={a}><td className="py-2.5">{a}</td><td className="py-2.5 text-right font-bold text-ink-900">{b}</td></tr>
                ))}
              </tbody>
            </table>
            <p className="mt-4 text-xs text-muted">Oranlar başlangıç modelidir; değişiklikler yalnızca sonraki işlemlere uygulanır.</p>
          </div>
        </div>
      </section>
      <section className="py-16">
        <div className="container-page">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="rounded-xl border border-border bg-surface p-6">
                <Icon className="size-6 text-brand-600" aria-hidden />
                <h3 className="mt-4 font-bold">{title}</h3>
                <p className="mt-1.5 text-sm text-muted">{desc}</p>
              </div>
            ))}
          </div>
          <div className="mt-14 grid gap-8 lg:grid-cols-2">
            <div>
              <h2 className="text-2xl font-extrabold">Başvuru nasıl ilerler?</h2>
              <ol className="mt-6 space-y-4">
                {STEPS.map((s, i) => (
                  <li key={s} className="flex gap-4">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-600 text-sm font-bold text-white">{i + 1}</span>
                    <p className="pt-1 text-ink-700">{s}</p>
                  </li>
                ))}
              </ol>
            </div>
            <div className="rounded-xl border border-border bg-surface p-6">
              <ShieldCheck className="size-6 text-success-600" aria-hidden />
              <h3 className="mt-3 font-bold">Belgeleriniz güvende</h3>
              <ul className="mt-3 space-y-2 text-sm text-ink-600">
                {['Belgeler herkese açık değildir, şifreli özel depolamada tutulur.', 'Yalnızca doğrulama ekibi süreli bağlantıyla görüntüleyebilir; her erişim kayıt altına alınır.', 'Hassas belgeler yalnızca hukuken gerekli olduğu ölçüde ve süre boyunca saklanır.'].map((x) => (
                  <li key={x} className="flex gap-2"><FileCheck2 className="mt-0.5 size-4 shrink-0 text-ink-400" aria-hidden />{x}</li>
                ))}
              </ul>
              <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-brand-700"><BadgeCheck className="size-4" aria-hidden />Doğrulanan bilgiler profilinizde rozetle gösterilir.</p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
