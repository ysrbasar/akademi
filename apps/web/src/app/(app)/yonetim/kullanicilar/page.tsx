'use client';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, ShieldAlert, ShieldCheck, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ROLES, ROLE_LABELS, type Role } from '@odak/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Field } from '@/components/ui/field';
import { Input, Select, Textarea } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { applyApiError } from '@/hooks/use-form-errors';
import { useSession } from '@/hooks/use-session';
import { api } from '@/lib/api';

interface AdminUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  username: string | null;
  phoneE164: string | null;
  status: 'active' | 'suspended' | 'deleted';
  emailVerifiedAt: string | null;
  mfaEnabled: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  roles: Role[];
}

const STATUS: Record<AdminUser['status'], { label: string; tone: 'success' | 'danger' | 'neutral' }> = {
  active: { label: 'Aktif', tone: 'success' },
  suspended: { label: 'Askıda', tone: 'danger' },
  deleted: { label: 'Silindi', tone: 'neutral' },
};
const dt = (iso: string | null) => (iso ? new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Istanbul' }).format(new Date(iso)) : '—');

function StatusDialog({ target, onClose }: { target: AdminUser | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | undefined>();
  const next = target?.status === 'active' ? 'suspended' : 'active';
  useEffect(() => {
    setReason('');
    setError(undefined);
  }, [target]);
  const mut = useMutation({
    mutationFn: () => api.patch(`/admin/users/${target!.id}/status`, { status: next, reason }),
    onSuccess: () => {
      toast.success(next === 'suspended' ? 'Hesap askıya alındı; açık oturumları kapatıldı.' : 'Hesap yeniden etkinleştirildi.');
      void qc.invalidateQueries({ queryKey: ['admin-users'] });
      onClose();
    },
    onError: (err) => setError(applyApiError(err)),
  });
  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={next === 'suspended' ? 'Hesabı askıya al' : 'Hesabı etkinleştir'} description={target ? `${target.firstName} ${target.lastName} · Bu işlem denetim kaydına yazılır.` : undefined}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (reason.trim().length < 5) return setError('Gerekçe en az 5 karakter olmalı.');
            mut.mutate();
          }}
          className="space-y-4"
          noValidate
        >
          <Field label="Gerekçe" htmlFor="reason" error={error}>
            <Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Vazgeç</Button>
            <Button type="submit" variant={next === 'suspended' ? 'danger' : 'primary'} loading={mut.isPending}>{next === 'suspended' ? 'Askıya al' : 'Etkinleştir'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function AdminUsersPage() {
  const { user } = useSession();
  const canManage = !!user && (user.roles.includes('admin') || user.roles.includes('super_admin'));
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [target, setTarget] = useState<AdminUser | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 350);
    return () => clearTimeout(t);
  }, [q]);

  const query = useInfiniteQuery({
    queryKey: ['admin-users', debounced, role, status],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const sp = new URLSearchParams();
      if (debounced) sp.set('q', debounced);
      if (role) sp.set('role', role);
      if (status) sp.set('status', status);
      if (pageParam) sp.set('cursor', pageParam);
      return api.get<{ items: AdminUser[]; nextCursor: string | null }>(`/admin/users?${sp.toString()}`);
    },
    getNextPageParam: (last) => last.nextCursor,
  });
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="space-y-6">
      <PageHeader title="Kullanıcılar" description={canManage ? 'Kullanıcıları arayın, hesap durumunu yönetin. Tüm işlemler denetim kaydına yazılır.' : 'Destek görünümü: iletişim bilgileri maskelenmiştir.'} />
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_180px_160px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" aria-hidden />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ad, e-posta veya kullanıcı adı" className="pl-9" aria-label="Kullanıcı ara" />
          </div>
          <Select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Rol filtresi">
            <option value="">Tüm roller</option>
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Durum filtresi">
            <option value="">Tüm durumlar</option>
            <option value="active">Aktif</option>
            <option value="suspended">Askıda</option>
            <option value="deleted">Silindi</option>
          </Select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {query.isLoading ? (
          <div className="space-y-2 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : items.length === 0 ? (
          <EmptyState icon={Users} title="Kullanıcı bulunamadı" description="Arama ölçütlerini değiştirmeyi deneyin." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-ink-100 bg-ink-50/60 text-xs uppercase tracking-wide text-ink-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Kullanıcı</th>
                  <th className="px-4 py-3 font-semibold">Rol</th>
                  <th className="px-4 py-3 font-semibold">Durum</th>
                  <th className="px-4 py-3 font-semibold">Son giriş</th>
                  <th className="px-4 py-3 font-semibold"><span className="sr-only">İşlemler</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {items.map((u) => (
                  <tr key={u.id} className="align-middle">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink-900">{u.firstName} {u.lastName}</p>
                      <p className="text-[13px] text-muted">{u.email ?? u.username}{u.phoneE164 ? ` · ${u.phoneE164}` : ''}</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {u.roles.map((r) => <Badge key={r} tone="brand">{ROLE_LABELS[r]}</Badge>)}
                        {u.mfaEnabled && <Badge tone="success" title="İki adımlı doğrulama etkin"><ShieldCheck /> MFA</Badge>}
                      </div>
                    </td>
                    <td className="px-4 py-3"><Badge tone={STATUS[u.status].tone}>{STATUS[u.status].label}</Badge></td>
                    <td className="px-4 py-3 text-ink-700">{dt(u.lastLoginAt)}</td>
                    <td className="px-4 py-3 text-right">
                      {canManage && u.id !== user?.id && u.status !== 'deleted' && (
                        <Button size="sm" variant={u.status === 'active' ? 'outline' : 'secondary'} onClick={() => setTarget(u)}>
                          {u.status === 'active' ? <><ShieldAlert /> Askıya al</> : 'Etkinleştir'}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {query.hasNextPage && (
          <div className="border-t border-ink-100 p-3 text-center">
            <Button variant="ghost" loading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>Daha fazla göster</Button>
          </div>
        )}
      </Card>
      <StatusDialog target={target} onClose={() => setTarget(null)} />
    </div>
  );
}
