'use client';
import { Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { Catalog } from '@/lib/types';

/** Ana sayfa arama kutusu: ders + seviye seçimi → öğretmen arama sayfası (filtreler URL'de). */
export function HeroSearch({ catalog }: { catalog: Catalog | null }) {
  const router = useRouter();
  const [subject, setSubject] = useState('');
  const [grade, setGrade] = useState('');

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const p = new URLSearchParams();
    if (subject) p.set('subject', subject);
    if (grade) p.set('grade', grade);
    router.push(`/ogretmenler${p.size ? `?${p}` : ''}`);
  }

  const selectCls = 'h-12 w-full appearance-none rounded-lg bg-transparent px-4 text-[15px] font-medium text-ink-900 focus:outline-none';
  return (
    <form onSubmit={submit} role="search" aria-label="Öğretmen ara" className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-2 shadow-[var(--shadow-raised)] sm:flex-row sm:items-center">
      <label className="flex-1">
        <span className="sr-only">Ders</span>
        <select value={subject} onChange={(e) => setSubject(e.target.value)} className={selectCls}>
          <option value="">Hangi ders?</option>
          {catalog?.categories.map((c) => (
            <optgroup key={c.slug} label={c.name}>
              {c.subjects.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <span className="hidden h-8 w-px bg-ink-200 sm:block" aria-hidden />
      <label className="flex-1">
        <span className="sr-only">Sınıf seviyesi</span>
        <select value={grade} onChange={(e) => setGrade(e.target.value)} className={selectCls}>
          <option value="">Sınıf seviyesi</option>
          {catalog?.gradeLevels.map((g) => (
            <option key={g.code} value={g.code}>
              {g.name}
            </option>
          ))}
        </select>
      </label>
      <Button type="submit" size="lg" className="h-12 rounded-xl px-7">
        <Search /> Öğretmen bul
      </Button>
    </form>
  );
}
