import type { MetadataRoute } from 'next';
import { serverGet } from '@/lib/api';
import { SITE } from '@/lib/site';
import type { Catalog, TeacherCard } from '@/lib/types';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const [catalog, teachers] = await Promise.all([serverGet<Catalog>('/catalog', 3600), serverGet<{ items: TeacherCard[] }>('/teachers?limit=30', 3600)]);
  const subjects = catalog?.categories.flatMap((c) => c.subjects) ?? [];
  return [
    { url: SITE.url, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE.url}/ogretmenler`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${SITE.url}/ogretmen-ol`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    ...subjects.map((s) => ({ url: `${SITE.url}/ogretmenler?subject=${s.slug}`, lastModified: now, changeFrequency: 'daily' as const, priority: 0.8 })),
    ...(teachers?.items ?? []).map((t) => ({ url: `${SITE.url}/ogretmen/${t.slug}`, lastModified: now, changeFrequency: 'weekly' as const, priority: 0.7 })),
  ];
}
