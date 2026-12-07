'use client';
import { useInfiniteQuery } from '@tanstack/react-query';
import { SearchX, SlidersHorizontal, X } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Label } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { CardSkeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import type { Catalog, TeacherCard as T } from '@/lib/types';
import { TeacherCard } from './teacher-card';

const SORTS = [
  ['onerilen', 'Önerilen'],
  ['puan', 'En yüksek puan'],
  ['fiyat_artan', 'Ücret: düşükten yükseğe'],
  ['fiyat_azalan', 'Ücret: yüksekten düşüğe'],
  ['deneyim', 'En deneyimli'],
] as const;

const FILTER_KEYS = ['q', 'subject', 'grade', 'exam', 'mode', 'city', 'minPrice', 'maxPrice', 'minExperience', 'verifiedOnly'] as const;
const CLEAR_ALL = Object.fromEntries(FILTER_KEYS.map((k) => [k, null])) as Record<string, null>;

/** Filtreler URL'de tutulur: paylaşılabilir, geri tuşu çalışır, sayfa yenilense de kaybolmaz. */
export function TeacherSearch({ catalog }: { catalog: Catalog | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [mobileOpen, setMobileOpen] = useState(false);

  const query = new URLSearchParams();
  for (const k of [...FILTER_KEYS, 'sort'] as const) {
    const v = params.get(k);
    if (v) query.set(k, v);
  }
  const queryString = query.toString();

  const results = useInfiniteQuery({
    queryKey: ['teachers', queryString],
    queryFn: ({ pageParam }) => {
      const p = new URLSearchParams(queryString);
      if (pageParam) p.set('cursor', pageParam);
      return api.get<{ items: T[]; nextCursor: string | null }>(`/teachers${p.size ? `?${p}` : ''}`);
    },
    initialPageParam: '' as string,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  function update(next: Record<string, string | null>) {
    const p = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v === null || v === '') p.delete(k);
      else p.set(k, v);
    }
    router.replace(`${pathname}${p.size ? `?${p}` : ''}`, { scroll: false });
  }

  const activeCount = FILTER_KEYS.filter((k) => params.get(k)).length;
  const items = results.data?.pages.flatMap((p) => p.items) ?? [];
  const subjectName = catalog?.categories.flatMap((c) => c.subjects).find((s) => s.slug === params.get('subject'))?.name;
  const filters = <Filters catalog={catalog} params={params} update={update} />;

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">{subjectName ? `${subjectName} öğretmenleri` : 'Öğretmen bul'}</h1>
          <p className="mt-1 text-sm text-muted">Sıralama şeffaf ölçütlere göre yapılır; ücretli öne çıkarma yoktur.</p>
        </div>
        <div className="flex gap-2">
          <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="lg:hidden">
                <SlidersHorizontal /> Filtreler{activeCount > 0 && ` (${activeCount})`}
              </Button>
            </DialogTrigger>
            <DialogContent title="Filtreler" side="right">
              {filters}
              <Button className="mt-6 w-full" onClick={() => setMobileOpen(false)}>
                Sonuçları göster
              </Button>
            </DialogContent>
          </Dialog>
          <label className="w-full sm:w-56">
            <span className="sr-only">Sıralama</span>
            <Select value={params.get('sort') ?? 'onerilen'} onChange={(e) => update({ sort: e.target.value === 'onerilen' ? null : e.target.value })}>
              {SORTS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
          </label>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[280px_1fr]">
        <aside aria-label="Filtreler" className="hidden lg:block">
          <div className="sticky top-24 rounded-xl border border-border bg-surface p-5">{filters}</div>
        </aside>

        <section aria-live="polite" aria-busy={results.isLoading}>
          {activeCount > 0 && (
            <div className="mb-4 flex items-center justify-between">
              <p className="text-sm text-muted">{activeCount} filtre etkin</p>
              <Button variant="link" size="sm" onClick={() => update(CLEAR_ALL)}>
                <X /> Filtreleri temizle
              </Button>
            </div>
          )}
          {results.isLoading ? (
            <div className="grid gap-5 md:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <CardSkeleton key={i} lines={4} />
              ))}
            </div>
          ) : results.isError ? (
            <EmptyState icon={SearchX} title="Sonuçlar yüklenemedi" description={(results.error as Error).message} action={<Button onClick={() => results.refetch()}>Tekrar dene</Button>} />
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-ink-300 bg-surface">
              <EmptyState
                icon={SearchX}
                title="Bu filtrelere uygun öğretmen bulunamadı"
                description="Filtrelerden birkaçını kaldırmayı veya ücret aralığını genişletmeyi deneyin."
                action={
                  <Button variant="outline" onClick={() => update(CLEAR_ALL)}>
                    Filtreleri temizle
                  </Button>
                }
              />
            </div>
          ) : (
            <>
              <div className="grid gap-5 md:grid-cols-2">
                {items.map((t) => (
                  <TeacherCard key={t.id} teacher={t} />
                ))}
              </div>
              {results.hasNextPage && (
                <div className="mt-8 text-center">
                  <Button variant="outline" size="lg" loading={results.isFetchingNextPage} onClick={() => results.fetchNextPage()}>
                    Daha fazla öğretmen göster
                  </Button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function Filters({ catalog, params, update }: { catalog: Catalog | null; params: URLSearchParams; update: (n: Record<string, string | null>) => void }) {
  const [q, setQ] = useState(params.get('q') ?? '');
  const [city, setCity] = useState(params.get('city') ?? '');
  const [minPrice, setMinPrice] = useState(params.get('minPrice') ? String(Number(params.get('minPrice')) / 100) : '');
  const [maxPrice, setMaxPrice] = useState(params.get('maxPrice') ? String(Number(params.get('maxPrice')) / 100) : '');

  // "Filtreleri temizle" gibi dış değişikliklerde metin alanlarını URL ile eşitle.
  const urlQ = params.get('q');
  const urlCity = params.get('city');
  const urlMin = params.get('minPrice');
  const urlMax = params.get('maxPrice');
  useEffect(() => {
    if (urlQ === null) setQ('');
    if (urlCity === null) setCity('');
    if (urlMin === null) setMinPrice('');
    if (urlMax === null) setMaxPrice('');
  }, [urlQ, urlCity, urlMin, urlMax]);

  // Metin alanları yazmayı bitirince (500 ms) uygulanır.
  useEffect(() => {
    const t = setTimeout(() => {
      const toKurus = (v: string) => (v && Number(v) >= 0 ? String(Math.round(Number(v) * 100)) : null);
      const next = { q: q.trim() || null, city: city.trim() || null, minPrice: toKurus(minPrice), maxPrice: toKurus(maxPrice) };
      if (Object.entries(next).some(([k, v]) => (params.get(k) ?? null) !== v)) update(next);
    }, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, city, minPrice, maxPrice]);

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <Label htmlFor="f-q">Arama</Label>
        <Input id="f-q" placeholder="Öğretmen adı veya konu" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="f-subject">Ders / branş</Label>
        <Select id="f-subject" value={params.get('subject') ?? ''} onChange={(e) => update({ subject: e.target.value })}>
          <option value="">Tüm dersler</option>
          {catalog?.categories.map((c) => (
            <optgroup key={c.slug} label={c.name}>
              {c.subjects.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.name}
                </option>
              ))}
            </optgroup>
          ))}
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="f-grade">Sınıf seviyesi</Label>
        <Select id="f-grade" value={params.get('grade') ?? ''} onChange={(e) => update({ grade: e.target.value })}>
          <option value="">Tüm seviyeler</option>
          {catalog?.gradeLevels.map((g) => (
            <option key={g.code} value={g.code}>
              {g.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="f-exam">Sınav / hedef</Label>
        <Select id="f-exam" value={params.get('exam') ?? ''} onChange={(e) => update({ exam: e.target.value })}>
          <option value="">Tümü</option>
          {catalog?.examGoals.map((g) => (
            <option key={g.code} value={g.code}>
              {g.name}
            </option>
          ))}
        </Select>
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-ink-800">Ders şekli</legend>
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-ink-100 p-1 text-sm font-semibold">
          {[
            ['', 'Hepsi'],
            ['online', 'Online'],
            ['yuz_yuze', 'Yüz yüze'],
          ].map(([v, l]) => (
            <button key={v} type="button" aria-pressed={(params.get('mode') ?? '') === v} onClick={() => update({ mode: v! })} className="rounded-md py-1.5 text-ink-600 aria-pressed:bg-surface aria-pressed:text-ink-900 aria-pressed:shadow-sm">
              {l}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="space-y-1.5">
        <Label htmlFor="f-city">Şehir</Label>
        <Input id="f-city" placeholder="ör. İstanbul" value={city} onChange={(e) => setCity(e.target.value)} />
      </div>
      <fieldset className="space-y-1.5">
        <legend className="text-sm font-semibold text-ink-800">Saatlik ücret (TL)</legend>
        <div className="flex items-center gap-2">
          <Input aria-label="En az ücret" inputMode="numeric" placeholder="En az" value={minPrice} onChange={(e) => setMinPrice(e.target.value.replace(/\D/g, ''))} />
          <span className="text-ink-400">–</span>
          <Input aria-label="En çok ücret" inputMode="numeric" placeholder="En çok" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value.replace(/\D/g, ''))} />
        </div>
      </fieldset>
      <div className="space-y-1.5">
        <Label htmlFor="f-exp">Deneyim</Label>
        <Select id="f-exp" value={params.get('minExperience') ?? ''} onChange={(e) => update({ minExperience: e.target.value })}>
          <option value="">Fark etmez</option>
          {[1, 3, 5, 10].map((y) => (
            <option key={y} value={y}>
              En az {y} yıl
            </option>
          ))}
        </Select>
      </div>
      <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3">
        <Checkbox checked={params.get('verifiedOnly') === 'true'} onCheckedChange={(c) => update({ verifiedOnly: c ? 'true' : null })} className="mt-0.5" />
        <span className="text-sm">
          <span className="font-semibold text-ink-900">Yalnızca doğrulanmış</span>
          <span className="block text-muted">Kimliği ve eğitimi doğrulanmış öğretmenler</span>
        </span>
      </label>
      <p className="text-xs text-muted">Müsaitlik ve puan filtreleri takvim modülüyle (Faz 4) eklenecek.</p>
    </div>
  );
}
