'use client';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, CheckCircle2, ClipboardCheck, GraduationCap, HeartHandshake, Plug, UserRound, Users, XCircle } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader, StatCard } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';

interface Stats {
  users: { total: number; teachers: number; parents: number; students: number; publishedTeachers: number };
  verification: { pending: number };
  bookings: { day: number; week: number; month: number; completed: number; cancellationRate: number };
  integrations: Record<'zoom' | 'whatsapp' | 'payment', string>;
}

const INTEGRATIONS: { key: keyof Stats['integrations']; label: string; phase: number }[] = [
  { key: 'zoom', label: 'Zoom (Server-to-Server OAuth)', phase: 5 },
  { key: 'whatsapp', label: 'WhatsApp Cloud API', phase: 5 },
  { key: 'payment', label: 'Ödeme sağlayıcısı', phase: 6 },
];

export default function AdminHome() {
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['admin-stats'], queryFn: () => api.get<Stats>('/admin/stats') });
  const n = (v: number) => v.toLocaleString('tr-TR');
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Yönetim" title="Genel bakış" description="Platformun anlık durumu. Ciro, komisyon ve rezervasyon raporları ödeme ve rezervasyon modülleriyle birlikte dolacak." />
      {isError && <Alert tone="danger" title="İstatistikler yüklenemedi" action={<Button size="sm" variant="outline" onClick={() => void refetch()}>Tekrar dene</Button>} />}
      {isLoading || !data ? (
        !isError && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}
          </div>
        )
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Aktif kullanıcı" icon={<Users />} value={n(data.users.total)} />
            <StatCard label="Öğretmen" icon={<GraduationCap />} value={n(data.users.teachers)} hint={`${n(data.users.publishedTeachers)} profil yayında`} />
            <StatCard label="Veli" icon={<HeartHandshake />} value={n(data.users.parents)} />
            <StatCard label="Öğrenci profili" icon={<UserRound />} value={n(data.users.students)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Onay bekleyen doğrulama" icon={<ClipboardCheck />} value={n(data.verification.pending)} hint="İnceleme ekranı 2. fazda" />
            <StatCard label="Rezervasyon (7 gün)" icon={<CalendarDays />} value={n(data.bookings.week)} hint={`Bugün ${n(data.bookings.day)} · 30 gün ${n(data.bookings.month)}`} />
            <StatCard label="Tamamlanan ders" icon={<CheckCircle2 />} value={n(data.bookings.completed)} />
            <StatCard label="İptal oranı" icon={<XCircle />} value={`%${data.bookings.cancellationRate.toLocaleString('tr-TR')}`} />
          </div>
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Entegrasyon durumu</CardTitle>
                <CardDescription>Gerçek bağlantı kurulmadan hiçbir entegrasyon “aktif” gösterilmez.</CardDescription>
              </div>
              <Plug className="size-5 text-ink-400" aria-hidden />
            </CardHeader>
            <CardContent>
              <ul className="divide-y divide-ink-100">
                {INTEGRATIONS.map((i) => (
                  <li key={i.key} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <span className="font-semibold text-ink-800">{i.label}</span>
                    {data.integrations[i.key] === 'active' ? <Badge tone="success">Aktif</Badge> : <Badge tone="neutral">Yapılandırılmadı · Faz {i.phase}</Badge>}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
