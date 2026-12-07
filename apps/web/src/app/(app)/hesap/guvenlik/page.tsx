'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Laptop, LogOut, ShieldCheck, Smartphone } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import QRCode from 'qrcode';
import { Suspense, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { changePasswordSchema, isStaff, mfaCodeSchema } from '@odak/shared';
import { PasswordStrength } from '@/components/forms/password-strength';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog, Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { applyApiError } from '@/hooks/use-form-errors';
import { useSession, useSetSession } from '@/hooks/use-session';
import { api } from '@/lib/api';
import type { SessionUser } from '@/lib/types';

const dt = (iso: string) => new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Istanbul' }).format(new Date(iso));

function PasswordCard() {
  type V = z.infer<typeof changePasswordSchema>;
  const form = useForm<V>({ resolver: zodResolver(changePasswordSchema), defaultValues: { currentPassword: '', newPassword: '' } });
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: (v: V) => api.post<{ message: string }>('/auth/change-password', v),
    onSuccess: (r) => {
      toast.success(r.message);
      form.reset();
      void qc.invalidateQueries({ queryKey: ['sessions'] });
    },
    onError: (err) => applyApiError(err, form.setError),
  });
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Parola değiştir</CardTitle>
          <CardDescription>Parolanız değiştiğinde diğer cihazlardaki oturumlarınız kapatılır.</CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit((v) => save.mutate(v))} className="space-y-4" noValidate>
          <input type="text" autoComplete="username" className="hidden" aria-hidden tabIndex={-1} readOnly />
          <Field label="Mevcut parola" htmlFor="currentPassword" error={form.formState.errors.currentPassword?.message}>
            <Input type="password" autoComplete="current-password" {...form.register('currentPassword')} />
          </Field>
          <Field label="Yeni parola" htmlFor="newPassword" error={form.formState.errors.newPassword?.message}>
            <Input type="password" autoComplete="new-password" {...form.register('newPassword')} />
          </Field>
          <PasswordStrength value={form.watch('newPassword') ?? ''} />
          <div className="flex justify-end">
            <Button type="submit" loading={save.isPending}><KeyRound /> Parolayı değiştir</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function MfaSetupDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const setSession = useSetSession();
  const [setup, setSetup] = useState<{ secret: string; svg: string } | null>(null);
  const form = useForm<{ code: string }>({ resolver: zodResolver(mfaCodeSchema), defaultValues: { code: '' } });

  const start = useMutation({
    mutationFn: () => api.post<{ secret: string; otpauthUri: string }>('/auth/mfa/setup'),
    onSuccess: async (r) => setSetup({ secret: r.secret, svg: await QRCode.toString(r.otpauthUri, { type: 'svg', margin: 1, width: 200 }) }),
    onError: (err) => {
      applyApiError(err);
      onOpenChange(false);
    },
  });
  const enable = useMutation({
    mutationFn: (v: { code: string }) => api.post<{ user: SessionUser }>('/auth/mfa/enable', v),
    onSuccess: (r) => {
      setSession(r.user);
      toast.success('İki adımlı doğrulama etkinleştirildi. Diğer cihazlardaki oturumlarınız kapatıldı.');
      onOpenChange(false);
    },
    onError: (err) => applyApiError(err, form.setError),
  });

  useEffect(() => {
    if (open) {
      setSetup(null);
      form.reset({ code: '' });
      start.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="İki adımlı doğrulamayı kur" description="Google Authenticator, Microsoft Authenticator veya benzeri bir uygulama kullanın.">
        {!setup ? (
          <div className="space-y-3" role="status" aria-label="Hazırlanıyor">
            <Skeleton className="mx-auto size-[200px]" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ) : (
          <form onSubmit={form.handleSubmit((v) => enable.mutate(v))} className="space-y-5" noValidate>
            <ol className="list-decimal space-y-2 pl-5 text-sm text-ink-700">
              <li>Uygulamada “QR kod tara” seçeneğiyle aşağıdaki kodu okutun.</li>
              <li>Uygulamanın gösterdiği 6 haneli kodu girin.</li>
            </ol>
            <div className="mx-auto w-fit rounded-xl border border-border bg-white p-3" dangerouslySetInnerHTML={{ __html: setup.svg }} aria-label="İki adımlı doğrulama QR kodu" role="img" />
            <details className="text-sm">
              <summary className="cursor-pointer font-semibold text-brand-700">QR kod okutamıyorum</summary>
              <p className="mt-2 text-muted">Uygulamaya bu anahtarı elle girin:</p>
              <code className="mt-1 block break-all rounded-md bg-ink-50 p-2 font-mono text-[13px] text-ink-900">{setup.secret}</code>
            </details>
            <Field label="Doğrulama kodu" htmlFor="mfa-code" error={form.formState.errors.code?.message}>
              <Input inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" {...form.register('code')} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Vazgeç</Button>
              <Button type="submit" loading={enable.isPending}>Etkinleştir</Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

const disableSchema = z.object({ password: z.string().min(1, 'Parolanızı girin.'), code: mfaCodeSchema.shape.code });

function MfaDisableDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const qc = useQueryClient();
  const form = useForm<z.infer<typeof disableSchema>>({ resolver: zodResolver(disableSchema), defaultValues: { password: '', code: '' } });
  const mut = useMutation({
    mutationFn: (v: z.infer<typeof disableSchema>) => api.post('/auth/mfa/disable', v),
    onSuccess: () => {
      toast.success('İki adımlı doğrulama kapatıldı.');
      void qc.invalidateQueries({ queryKey: ['session'] });
      onOpenChange(false);
    },
    onError: (err) => applyApiError(err, form.setError),
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="İki adımlı doğrulamayı kapat" description="Hesabınızın güvenliği azalır. Onay için parolanızı ve güncel kodu girin.">
        <form onSubmit={form.handleSubmit((v) => mut.mutate(v))} className="space-y-4" noValidate>
          <Field label="Parola" htmlFor="dis-password" error={form.formState.errors.password?.message}>
            <Input type="password" autoComplete="current-password" {...form.register('password')} />
          </Field>
          <Field label="Doğrulama kodu" htmlFor="dis-code" error={form.formState.errors.code?.message}>
            <Input inputMode="numeric" autoComplete="one-time-code" maxLength={6} {...form.register('code')} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Vazgeç</Button>
            <Button type="submit" variant="danger" loading={mut.isPending}>Kapat</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function MfaCard({ user }: { user: SessionUser }) {
  const [setupOpen, setSetupOpen] = useState(false);
  const [disableOpen, setDisableOpen] = useState(false);
  const staff = isStaff(user.roles);
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>İki adımlı doğrulama</CardTitle>
          <CardDescription>Girişte parolanıza ek olarak telefonunuzdaki uygulamanın ürettiği kod istenir.</CardDescription>
        </div>
        {user.mfaEnabled ? <Badge tone="success"><ShieldCheck /> Etkin</Badge> : <Badge tone="neutral">Kapalı</Badge>}
      </CardHeader>
      <CardContent>
        {user.mfaEnabled ? (
          staff ? (
            <p className="text-sm text-muted">Yönetici hesaplarında iki adımlı doğrulama zorunludur ve kapatılamaz.</p>
          ) : (
            <Button variant="outline" onClick={() => setDisableOpen(true)}>Kapat</Button>
          )
        ) : (
          <Button onClick={() => setSetupOpen(true)}><Smartphone /> Kur</Button>
        )}
      </CardContent>
      <MfaSetupDialog open={setupOpen} onOpenChange={setSetupOpen} />
      <MfaDisableDialog open={disableOpen} onOpenChange={setDisableOpen} />
    </Card>
  );
}

interface SessionRow {
  id: string;
  deviceLabel: string | null;
  ipMasked: string | null;
  createdAt: string;
  lastSeenAt: string;
  current: boolean;
}

function SessionsCard() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['sessions'], queryFn: () => api.get<{ items: SessionRow[] }>('/auth/sessions') });
  const [confirmAll, setConfirmAll] = useState(false);
  const revoke = useMutation({
    mutationFn: (id: string) => api.delete(`/auth/sessions/${id}`),
    onSuccess: () => {
      toast.success('Oturum kapatıldı.');
      void qc.invalidateQueries({ queryKey: ['sessions'] });
    },
    onError: (err) => applyApiError(err),
  });
  const revokeOthers = useMutation({
    mutationFn: () => api.post<{ revoked: number }>('/auth/sessions/revoke-others'),
    onSuccess: (r) => {
      toast.success(r.revoked ? `${r.revoked} oturum kapatıldı.` : 'Kapatılacak başka oturum yok.');
      setConfirmAll(false);
      void qc.invalidateQueries({ queryKey: ['sessions'] });
    },
    onError: (err) => applyApiError(err),
  });
  const others = (q.data?.items ?? []).filter((s) => !s.current).length;

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <div>
          <CardTitle>Açık oturumlar</CardTitle>
          <CardDescription>Tanımadığınız bir cihaz görürseniz oturumu kapatın ve parolanızı değiştirin.</CardDescription>
        </div>
        {others > 0 && (
          <Button variant="outline" size="sm" onClick={() => setConfirmAll(true)}><LogOut /> Diğerlerini kapat</Button>
        )}
      </CardHeader>
      <CardContent>
        {q.isLoading ? (
          <Skeleton className="h-24" />
        ) : (
          <ul className="divide-y divide-ink-100">
            {q.data?.items.map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-3">
                <Laptop className="size-5 shrink-0 text-ink-400" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink-900">
                    {s.deviceLabel ?? 'Bilinmeyen cihaz'}
                    {s.current && <Badge tone="brand">Bu cihaz</Badge>}
                  </p>
                  <p className="text-[13px] text-muted">
                    Son etkinlik {dt(s.lastSeenAt)}
                    {s.ipMasked ? ` · ${s.ipMasked}` : ''}
                  </p>
                </div>
                {!s.current && (
                  <Button variant="ghost" size="sm" loading={revoke.isPending && revoke.variables === s.id} onClick={() => revoke.mutate(s.id)}>
                    Kapat
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      <ConfirmDialog open={confirmAll} onOpenChange={setConfirmAll} title="Diğer oturumlar kapatılsın mı?" description="Bu cihaz dışındaki tüm cihazlarda oturumunuz kapanacak." confirmLabel="Oturumları kapat" loading={revokeOthers.isPending} onConfirm={() => revokeOthers.mutate()} />
    </Card>
  );
}

function SecurityInner() {
  const { user } = useSession();
  const params = useSearchParams();
  if (!user) return null;
  const studentOnly = user.roles.every((r) => r === 'student');
  return (
    <div className="space-y-6">
      <PageHeader title="Güvenlik" description="Parola, iki adımlı doğrulama ve açık oturumlarınız." />
      {user.mfaSetupRequired && (
        <Alert tone="warning" title={params.get('mfa') === 'zorunlu' ? 'Devam etmek için iki adımlı doğrulamayı kurun' : 'İki adımlı doğrulama gerekli'}>
          Yönetim paneline erişim için iki adımlı doğrulama zorunludur. Kurulumu tamamladığınızda panel açılır.
        </Alert>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        {studentOnly ? (
          <Card>
            <CardHeader><CardTitle>Parola</CardTitle></CardHeader>
            <CardContent><p className="text-sm text-muted">Parolanı unuttuysan veya değiştirmek istiyorsan velinden yardım iste. Velin, veli panelinden yeni parola belirleyebilir.</p></CardContent>
          </Card>
        ) : (
          <PasswordCard />
        )}
        {!studentOnly && <MfaCard user={user} />}
        <SessionsCard />
      </div>
    </div>
  );
}

export default function SecurityPage() {
  return (
    <Suspense fallback={<Skeleton className="h-80" />}>
      <SecurityInner />
    </Suspense>
  );
}
