import Link from 'next/link';
import { Logo } from './logo';
import { SITE } from '@/lib/site';

const COLUMNS = [
  {
    title: 'Sınav hazırlık',
    links: [
      ['LGS matematik özel ders', '/ogretmenler?subject=lgs-matematik'],
      ['LGS fen bilimleri özel ders', '/ogretmenler?subject=lgs-fen-bilimleri'],
      ['TYT matematik özel ders', '/ogretmenler?subject=tyt-matematik'],
      ['AYT matematik özel ders', '/ogretmenler?subject=ayt-matematik'],
      ['AYT fizik özel ders', '/ogretmenler?subject=ayt-fizik'],
    ],
  },
  {
    title: 'Popüler dersler',
    links: [
      ['Matematik özel ders', '/ogretmenler?subject=matematik'],
      ['Fizik özel ders', '/ogretmenler?subject=fizik'],
      ['Kimya özel ders', '/ogretmenler?subject=kimya'],
      ['İngilizce özel ders', '/ogretmenler?subject=ingilizce'],
      ['Online özel ders', '/ogretmenler?mode=online'],
    ],
  },
  {
    title: 'Odak',
    links: [
      ['Nasıl çalışır?', '/#nasil-calisir'],
      ['Öğretmen ol', '/ogretmen-ol'],
      ['Güvenlik', '/#guvenlik'],
      ['Sıkça sorulan sorular', '/#sss'],
    ],
  },
  {
    title: 'Yasal',
    links: [
      ['KVKK aydınlatma metni', '/yasal/kvkk'],
      ['Kullanım koşulları', '/yasal/kullanim-kosullari'],
      ['Çerez politikası', '/yasal/cerez-politikasi'],
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-ink-100 bg-surface">
      <div className="container-page grid gap-10 py-14 md:grid-cols-[1.4fr_repeat(4,1fr)]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">{SITE.tagline}</p>
        </div>
        {COLUMNS.map((col) => (
          <div key={col.title}>
            <h2 className="text-sm font-bold text-ink-900">{col.title}</h2>
            <ul className="mt-4 space-y-2.5">
              {col.links.map(([label, href]) => (
                <li key={href}>
                  <Link href={href!} className="text-sm text-ink-500 hover:text-brand-700">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-ink-100">
        <div className="container-page flex flex-col gap-2 py-6 text-xs text-ink-400 sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} Odak. Tüm hakları saklıdır.</p>
          <p>Ödeme bilgileriniz Odak sunucularında saklanmaz.</p>
        </div>
      </div>
    </footer>
  );
}
