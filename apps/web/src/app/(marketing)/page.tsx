import {
  ArrowRight,
  BadgeCheck,
  BarChart3,
  BookOpenCheck,
  CalendarCheck,
  FileLock2,
  GraduationCap,
  HeartHandshake,
  LineChart,
  Lock,
  MessageCircle,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  UserRoundCheck,
  Video,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { HeroSearch } from '@/components/marketing/hero-search';
import { TeacherCard } from '@/components/teachers/teacher-card';
import { Accordion } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { serverGet } from '@/lib/api';
import { SITE } from '@/lib/site';
import type { Catalog, HomeData } from '@/lib/types';

export const revalidate = 60;

const EXAM_TRACKS = [
  { title: 'LGS hazırlık', desc: '8. sınıf matematik, fen bilimleri ve Türkçe', href: '/ogretmenler?exam=lgs', icon: BookOpenCheck, tone: 'bg-brand-50 text-brand-700' },
  { title: 'YKS – TYT', desc: 'Temel matematik, Türkçe, paragraf', href: '/ogretmenler?exam=yks_tyt', icon: GraduationCap, tone: 'bg-accent-50 text-accent-600' },
  { title: 'YKS – AYT', desc: 'Matematik, fizik, kimya, biyoloji, edebiyat', href: '/ogretmenler?exam=yks_ayt', icon: BarChart3, tone: 'bg-success-50 text-success-700' },
  { title: 'Yabancı dil', desc: 'İngilizce, Almanca ve YDT', href: '/ogretmenler?exam=yabanci_dil', icon: MessageCircle, tone: 'bg-info-50 text-info-600' },
];

const STEPS = [
  { icon: Search, title: 'Öğretmeni bul', desc: 'Ders, seviye ve bütçeye göre filtreleyin; doğrulama rozetlerini, eğitim bilgisini ve gerçek veli yorumlarını karşılaştırın.' },
  { icon: CalendarCheck, title: 'Tanışma dersiyle başla', desc: '30 dakikalık tanışma dersinde öğretmen seviyeyi belirler, hedefleri konuşur ve bir çalışma planı önerir.' },
  { icon: Video, title: 'Online derse katıl', desc: 'Ders bağlantısı yalnızca size ve öğrencinize panelde görünür. Hatırlatmalar zamanında gelir.' },
  { icon: LineChart, title: 'Gelişimi takip et', desc: 'Her dersten sonra öğretmenin onayladığı özeti, ödevleri ve ilerleme karnesini panelinizden izleyin.' },
];

const SECURITY = [
  { icon: UserRoundCheck, title: 'Aşamalı öğretmen doğrulaması', desc: 'Kimlik, eğitim belgesi ve deneyim bilgileri ekibimiz tarafından incelenir. Doğrulanmayan bilgi rozetle gösterilmez.' },
  { icon: HeartHandshake, title: 'Veli kontrolünde öğrenci hesabı', desc: '18 yaş altındaki öğrenciler velinin hesabına bağlıdır. Ödeme, öğretmen seçimi ve iletişim izinleri velidedir.' },
  { icon: FileLock2, title: 'KVKK odaklı veri koruma', desc: 'Kişisel veriler en az ölçüde toplanır, hassas belgeler şifreli ve erişimi kayıt altında tutulan özel alanda saklanır.' },
  { icon: Lock, title: 'Güvenli ödeme', desc: 'Kart bilgileriniz Odak sunucularında saklanmaz. Ödeme sonucu yalnızca ödeme kuruluşunun doğrulamasıyla kesinleşir.' },
  { icon: ShieldCheck, title: 'Platform içi iletişim', desc: 'Telefon numaraları öğretmenlerle paylaşılmaz; iletişim ve bildirimler izinlerinize göre yönetilir.' },
  { icon: Wallet, title: 'Şeffaf iptal ve iade', desc: 'İptal ve iade kuralları rezervasyondan önce açıkça gösterilir; sürpriz kesinti yoktur.' },
];

const FAQ = [
  { q: 'Odak nasıl çalışır?', a: 'Öğretmenleri ders, seviye ve bütçenize göre karşılaştırırsınız. Tanışma dersiyle başlar, ardından düzenli derslere geçersiniz. Dersler online yapılır; her dersten sonra öğretmenin hazırladığı özet ve ödevler panelinize gelir.' },
  { q: 'Öğretmenler nasıl doğrulanıyor?', a: 'Öğretmenler e-posta ve telefon doğrulamasının ardından kimlik ve eğitim belgelerini yükler. Belgeler ekibimiz tarafından incelenir. Profilde yalnızca gerçekten doğrulanan bilgiler için rozet gösterilir.' },
  { q: 'Çocuğum için ayrı hesap açmam gerekir mi?', a: 'Hayır. Veli hesabınızdan bir veya birden fazla öğrenci profili oluşturabilirsiniz. Dilerseniz çocuğunuz için kullanıcı adı ve parolayla giriş açabilirsiniz; bu hesap her zaman sizin kontrolünüzde kalır.' },
  { q: 'Dersler hangi platformda yapılıyor?', a: 'Canlı dersler Zoom altyapısı üzerinden yapılır. Ders bağlantısı herkese açık paylaşılmaz; yalnızca derse katılacak veli, öğrenci ve öğretmen panelinde görünür.' },
  { q: 'Ücretler nasıl belirleniyor?', a: 'Ders ücretini öğretmen belirler ve profilinde açıkça görünür. Ödeme yapmadan önce toplam tutarı, iptal ve iade koşullarını görürsünüz.' },
  { q: 'Öğretmen sıralaması neye göre yapılıyor?', a: 'Sıralama; doğrulama durumu, gerçek değerlendirmeler, tamamlanan ders sayısı, deneyim ve profil doluluğu gibi ölçülebilir ölçütlere göre yapılır. Ücret karşılığında üst sıraya çıkma yoktur.' },
];

function Section({ id, eyebrow, title, desc, children, className }: { id?: string; eyebrow?: string; title: string; desc?: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} className={`scroll-mt-20 py-16 sm:py-20 ${className ?? ''}`}>
      <div className="container-page">
        <div className="max-w-2xl">
          {eyebrow && <p className="text-sm font-semibold text-brand-600">{eyebrow}</p>}
          <h2 className="mt-2 text-2xl font-extrabold sm:text-[32px] sm:leading-tight">{title}</h2>
          {desc && <p className="mt-3 text-base text-muted">{desc}</p>}
        </div>
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

export default async function HomePage() {
  const [home, catalog] = await Promise.all([serverGet<HomeData>('/public/home'), serverGet<Catalog>('/catalog', 300)]);
  const featured = home?.featuredTeachers ?? [];
  const reviews = home?.latestReviews ?? [];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', name: SITE.name, url: SITE.url, description: SITE.description },
      { '@type': 'WebSite', name: SITE.name, url: SITE.url, potentialAction: { '@type': 'SearchAction', target: `${SITE.url}/ogretmenler?q={search_term_string}`, 'query-input': 'required name=search_term_string' } },
      { '@type': 'FAQPage', mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />

      {/* 1–2. Hero + arama */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60rem_30rem_at_80%_-10%,var(--color-brand-100),transparent_60%),radial-gradient(40rem_24rem_at_-10%_10%,var(--color-accent-50),transparent_60%)]" />
        <div className="container-page pb-16 pt-14 sm:pb-24 sm:pt-20">
          <div className="mx-auto max-w-3xl text-center">
            <p className="inline-flex items-center gap-2 rounded-full border border-brand-100 bg-surface px-3 py-1 text-xs font-semibold text-brand-700 shadow-sm">
              <Sparkles className="size-3.5" aria-hidden /> Online LGS ve YKS özel dersleri
            </p>
            <h1 className="mt-5 text-[34px] font-extrabold leading-[1.1] sm:text-5xl lg:text-[56px]">
              Doğru öğretmeni bul.
              <br />
              <span className="text-brand-600">Güvenle ders al.</span> Gelişimini takip et.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base text-ink-600 sm:text-lg">
              Kimliği ve eğitimi incelenmiş öğretmenleri karşılaştırın, tanışma dersiyle başlayın; her dersin özetini ve çocuğunuzun gelişimini tek panelden izleyin.
            </p>
          </div>
          <div className="mx-auto mt-9 max-w-3xl">
            <HeroSearch catalog={catalog} />
            <ul className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-ink-600">
              <li className="flex items-center gap-1.5"><BadgeCheck className="size-4 text-success-600" aria-hidden /> Doğrulanmış öğretmenler</li>
              <li className="flex items-center gap-1.5"><CalendarCheck className="size-4 text-success-600" aria-hidden /> Tanışma dersiyle başlangıç</li>
              <li className="flex items-center gap-1.5"><LineChart className="size-4 text-success-600" aria-hidden /> Ders sonrası gelişim karnesi</li>
            </ul>
          </div>
        </div>
      </section>

      {/* 3–4. Kategoriler ve popüler branşlar */}
      <Section eyebrow="Dersler" title="Hangi derste desteğe ihtiyacınız var?" desc="İlkokuldan üniversiteye, sınav hazırlıktan yabancı dile kadar tüm kategoriler.">
        {catalog ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {catalog.categories.map((c) => (
              <div key={c.slug} className="rounded-xl border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
                <h3 className="font-bold">{c.name}</h3>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {c.subjects.slice(0, 6).map((s) => (
                    <li key={s.slug}>
                      <Link href={`/ogretmenler?subject=${s.slug}`} className="inline-block rounded-full bg-ink-50 px-3 py-1.5 text-sm font-medium text-ink-700 hover:bg-brand-50 hover:text-brand-700">
                        {s.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-muted">Ders listesi şu anda yüklenemedi. Lütfen sayfayı yenileyin.</p>
        )}
        {home && home.popularSubjects.some((s) => s.teacherCount > 0) && (
          <div className="mt-8">
            <h3 className="text-sm font-semibold text-ink-500">Popüler branşlar</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {home.popularSubjects.filter((s) => s.teacherCount > 0).map((s) => (
                <Link key={s.slug} href={`/ogretmenler?subject=${s.slug}`} className="rounded-full border border-border bg-surface px-3.5 py-1.5 text-sm font-semibold text-ink-800 hover:border-brand-300 hover:text-brand-700">
                  {s.name} <span className="font-normal text-muted">· {s.teacherCount} öğretmen</span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </Section>

      {/* 5. Sınav hazırlık */}
      <section className="bg-surface py-16 sm:py-20">
        <div className="container-page">
          <h2 className="text-2xl font-extrabold sm:text-[32px]">Sınav hazırlıkta hedefe odaklanın</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {EXAM_TRACKS.map(({ title, desc, href, icon: Icon, tone }) => (
              <Link key={href} href={href} className="group rounded-xl border border-border p-5 transition-shadow hover:shadow-[var(--shadow-raised)]">
                <span className={`grid size-11 place-items-center rounded-xl ${tone}`}><Icon className="size-5" aria-hidden /></span>
                <h3 className="mt-4 font-bold">{title}</h3>
                <p className="mt-1 text-sm text-muted">{desc}</p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-700">
                  Öğretmenleri gör <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Öne çıkan öğretmenler */}
      <Section eyebrow="Öğretmenler" title="Öne çıkan öğretmenler" desc="Sıralama; doğrulama, gerçek değerlendirmeler ve tamamlanan derslere göre yapılır. Ücretli öne çıkarma yoktur.">
        {featured.length > 0 ? (
          <>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((t) => (
                <TeacherCard key={t.id} teacher={t} />
              ))}
            </div>
            <div className="mt-8 text-center">
              <Button asChild variant="outline" size="lg">
                <Link href="/ogretmenler">
                  Tüm öğretmenleri gör <ArrowRight />
                </Link>
              </Button>
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-dashed border-ink-300 bg-surface">
            <EmptyState icon={UserRoundCheck} title="Öğretmenlerimiz doğrulama sürecinde" description="İlk öğretmen profilleri doğrulama tamamlandıkça burada yayınlanacak. Öğretmenseniz hemen başvurabilirsiniz." action={<Button asChild><Link href="/ogretmen-ol">Öğretmen olarak başvur</Link></Button>} />
          </div>
        )}
      </Section>

      {/* 7. Nasıl çalışır */}
      <Section id="nasil-calisir" eyebrow="Nasıl çalışır?" title="Dört adımda düzenli ve takip edilebilir ders" className="bg-surface">
        <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ icon: Icon, title, desc }, i) => (
            <li key={title} className="relative rounded-xl border border-border bg-background p-6">
              <span className="absolute right-5 top-5 text-4xl font-extrabold text-ink-100" aria-hidden>{i + 1}</span>
              <span className="grid size-11 place-items-center rounded-xl bg-brand-600 text-white"><Icon className="size-5" aria-hidden /></span>
              <h3 className="mt-4 font-bold">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{desc}</p>
            </li>
          ))}
        </ol>
      </Section>

      {/* 8. Yorumlar — yalnızca tamamlanmış derslere bağlı gerçek değerlendirmeler */}
      {reviews.length > 0 && (
        <Section eyebrow="Veliler ne diyor?" title="Tamamlanmış derslerden gerçek değerlendirmeler" desc="Değerlendirme yalnızca dersi tamamlanmış veli veya öğrenci tarafından yazılabilir.">
          <div className="grid gap-5 md:grid-cols-3">
            {reviews.slice(0, 3).map((r) => (
              <figure key={r.id} className="flex flex-col rounded-xl border border-border bg-surface p-6 shadow-[var(--shadow-card)]">
                <div className="flex gap-0.5" aria-label={`5 üzerinden ${r.rating}`}>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className={`size-4 ${i < r.rating ? 'fill-accent-400 text-accent-400' : 'text-ink-200'}`} aria-hidden />
                  ))}
                </div>
                <blockquote className="mt-4 flex-1 text-[15px] leading-relaxed text-ink-700">“{r.comment}”</blockquote>
                <figcaption className="mt-5 text-sm text-muted">
                  {r.studentGrade} öğrencisi velisi · <Link className="font-semibold text-brand-700 hover:underline" href={`/ogretmen/${r.teacherSlug}`}>{r.teacherName}</Link> ile
                </figcaption>
              </figure>
            ))}
          </div>
        </Section>
      )}

      {/* 9. Güvenlik */}
      <Section id="guvenlik" eyebrow="Güvenlik" title="Çocuğunuzun eğitimi güvende olmalı" desc="Güveni sonradan eklenen bir özellik olarak değil, ürünün temeli olarak tasarladık." className="bg-ink-900 [&_h2]:text-white [&_p]:text-ink-300">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {SECURITY.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="rounded-xl border border-white/10 bg-white/5 p-6">
              <Icon className="size-6 text-accent-400" aria-hidden />
              <h3 className="mt-4 font-bold text-white">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* 10. Öğretmen ol */}
      <section className="py-16 sm:py-20">
        <div className="container-page">
          <div className="grid items-center gap-8 overflow-hidden rounded-2xl bg-brand-600 p-8 text-white sm:p-12 lg:grid-cols-[1.4fr_1fr]">
            <div>
              <h2 className="text-2xl font-extrabold text-white sm:text-[32px]">Öğretmen misiniz? Dijital ofisiniz hazır.</h2>
              <p className="mt-3 max-w-xl text-brand-100">Takvim, rezervasyon, online ders, ders özetleri ve şeffaf kazanç ekranı tek yerde. Kademeli ve adil komisyon: öğrencinizle ders sayınız arttıkça komisyon azalır.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button asChild variant="accent" size="lg"><Link href="/kayit?rol=ogretmen">Öğretmen olarak başvur</Link></Button>
                <Button asChild variant="ghost" size="lg" className="text-white hover:bg-white/10 hover:text-white"><Link href="/ogretmen-ol">Ayrıntıları incele</Link></Button>
              </div>
            </div>
            <ul className="space-y-3 rounded-xl bg-white/10 p-6 text-sm">
              {['1–4. ders: %20 komisyon', '5–12. ders: %15', '13–24. ders: %12', '25. dersten itibaren: %10', 'Kendi getirdiğiniz öğrenciler: yalnızca %4 altyapı bedeli'].map((x) => (
                <li key={x} className="flex items-center gap-2"><BadgeCheck className="size-4 shrink-0 text-accent-400" aria-hidden />{x}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 11. SSS */}
      <Section id="sss" eyebrow="SSS" title="Sıkça sorulan sorular">
        <div className="max-w-3xl">
          <Accordion items={FAQ} />
        </div>
      </Section>
    </>
  );
}
