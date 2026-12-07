import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Alert } from '@/components/ui/alert';

const DOCS: Record<string, { title: string; summary: string[] }> = {
  kvkk: {
    title: 'KVKK aydınlatma metni',
    summary: [
      'Veri sorumlusu, işlenen kişisel veri kategorileri, işleme amaçları, hukuki sebepler, aktarım yapılan taraflar, saklama süreleri ve 6698 sayılı Kanun’un 11. maddesindeki haklarınız bu metinde yer alacaktır.',
      'Çocuklara ait veriler veli kontrolünde, yalnızca eğitim hizmetinin sunulması için gerekli ölçüde işlenir.',
      'Ders kaydı, ses analizi ve yapay zekâ ile işleme varsayılan olarak kapalıdır; yalnızca ayrı açık rıza ile etkinleştirilir.',
    ],
  },
  'kullanim-kosullari': {
    title: 'Kullanım koşulları',
    summary: ['Platformun kullanım kuralları, rezervasyon, iptal ve iade koşulları, öğretmen ve veli yükümlülükleri bu metinde yer alacaktır.'],
  },
  'cerez-politikasi': {
    title: 'Çerez politikası',
    summary: ['Odak yalnızca oturum güvenliği için zorunlu çerezler kullanır (oturum ve güvenlik doğrulama çerezleri). Reklam veya izleme çerezi kullanılmaz.'],
  },
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const d = DOCS[(await params).slug];
  return { title: d?.title ?? 'Yasal', robots: { index: false } };
}

export default async function LegalPage({ params }: { params: Promise<{ slug: string }> }) {
  const d = DOCS[(await params).slug];
  if (!d) notFound();
  return (
    <div className="container-page max-w-3xl py-12">
      <h1 className="text-3xl font-extrabold">{d.title}</h1>
      <Alert tone="warning" title="Taslak — hukukçu incelemesi bekleniyor" className="mt-6">
        Bu sayfa yayına çıkmadan önce bir hukukçu tarafından hazırlanacak/incelenecek nihai metinle değiştirilecektir. Aşağıdaki maddeler yalnızca kapsamı özetler.
      </Alert>
      <ul className="mt-8 list-disc space-y-3 pl-5 text-[15px] leading-relaxed text-ink-700">
        {d.summary.map((s) => <li key={s}>{s}</li>)}
      </ul>
    </div>
  );
}
