'use client';
import { useInfiniteQuery } from '@tanstack/react-query';
import { FileSearch } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';

interface AuditRow {
  id: string;
  action: string;
  actorName: string | null;
  actorRoles: string[];
  entityType: string | null;
  entityId: string | null;
  ipMasked: string | null;
  requestId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

const dt = (iso: string) => new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short', timeStyle: 'medium', timeZone: 'Europe/Istanbul' }).format(new Date(iso));

export default function AuditPage() {
  const [action, setAction] = useState('');
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDebounced(action.trim()), 350);
    return () => clearTimeout(t);
  }, [action]);

  const query = useInfiniteQuery({
    queryKey: ['audit', debounced],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const sp = new URLSearchParams();
      if (debounced) sp.set('action', debounced);
      if (pageParam) sp.set('cursor', pageParam);
      return api.get<{ items: AuditRow[]; nextCursor: string | null }>(`/admin/audit-logs?${sp.toString()}`);
    },
    getNextPageParam: (last) => last.nextCursor,
  });
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="space-y-6">
      <PageHeader title="Denetim kayıtları" description="Kritik işlemlerin değiştirilemez kaydı. Kayıtlar veritabanı düzeyinde yalnızca eklenebilir; düzenlenemez veya silinemez. Bu sayfayı görüntülemek de kayda geçer." />
      <Card className="p-4">
        <Input value={action} onChange={(e) => setAction(e.target.value)} placeholder="İşlem koduna göre filtrele (ör. auth.login_succeeded)" aria-label="İşlem kodu filtresi" className="sm:max-w-md" />
      </Card>
      <Card className="overflow-hidden">
        {query.isLoading ? (
          <div className="space-y-2 p-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : items.length === 0 ? (
          <EmptyState icon={FileSearch} title="Kayıt bulunamadı" description="Filtreyi temizleyip tekrar deneyin." />
        ) : (
          <ul className="divide-y divide-ink-100">
            {items.map((r) => (
              <li key={r.id} className="px-4 py-3 sm:px-5">
                <div className="flex flex-wrap items-center gap-2">
                  <code className="rounded bg-ink-100 px-1.5 py-0.5 font-mono text-[12px] font-semibold text-ink-800">{r.action}</code>
                  {r.actorRoles.map((role) => <Badge key={role} tone="neutral">{role}</Badge>)}
                  <span className="ml-auto text-[13px] text-muted">{dt(r.createdAt)}</span>
                </div>
                <p className="mt-1 text-[13px] text-ink-700">
                  {r.actorName ?? 'Sistem / anonim'}
                  {r.entityType ? ` → ${r.entityType}${r.entityId ? ` (${r.entityId.slice(0, 8)}…)` : ''}` : ''}
                  {r.ipMasked ? ` · ${r.ipMasked}` : ''}
                </p>
                {Object.keys(r.metadata ?? {}).length > 0 && (
                  <details className="mt-1">
                    <summary className="cursor-pointer text-[13px] font-semibold text-brand-700">Ayrıntılar</summary>
                    <pre className="mt-1 overflow-x-auto rounded-md bg-ink-50 p-2 font-mono text-[12px] text-ink-800">{JSON.stringify(r.metadata, null, 2)}</pre>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
        {query.hasNextPage && (
          <div className="border-t border-ink-100 p-3 text-center">
            <Button variant="ghost" loading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>Daha eski kayıtlar</Button>
          </div>
        )}
      </Card>
    </div>
  );
}
