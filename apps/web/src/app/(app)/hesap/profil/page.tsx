'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Save } from 'lucide-react';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { maskPhone, personNameSchema, ROLE_LABELS, trMobileSchema, type Role } from '@odak/shared';
import { VerifyEmailBanner } from '@/components/panel/verify-email-banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { applyApiError } from '@/hooks/use-form-errors';
import { SESSION_KEY } from '@/hooks/use-session';
import { api } from '@/lib/api';

interface Me {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  emailVerifiedAt: string | null;
  phoneE164: string | null;
  phoneVerifiedAt: string | null;
  username: string | null;
  mfaEnabled: boolean;
  createdAt: string;
  roles: Role[];
}

const schema = z.object({
  firstName: personNameSchema,
  lastName: personNameSchema,
  phone: z.union([z.literal(''), trMobileSchema]),
});
type In = z.input<typeof schema>;
type Out = z.output<typeof schema>;

export default function AccountProfilePage() {
  const qc = useQueryClient();
  const me = useQuery({ queryKey: ['users-me'], queryFn: () => api.get<Me>('/users/me') });
  const studentOnly = !!me.data && me.data.roles.every((r) => r === 'student');
  const form = useForm<In, unknown, Out>({ resolver: zodResolver(schema), defaultValues: { firstName: '', lastName: '', phone: '' } });
  const { register, handleSubmit, formState, reset, setError } = form;

  useEffect(() => {
    if (me.data) reset({ firstName: me.data.firstName, lastName: me.data.lastName, phone: me.data.phoneE164 ? `0${me.data.phoneE164.slice(3)}` : '' });
  }, [me.data, reset]);

  const save = useMutation({
    mutationFn: (v: Out) => api.patch<Me>('/users/me', { firstName: v.firstName, lastName: v.lastName, phone: v.phone === '' ? null : v.phone }),
    onSuccess: (d) => {
      qc.setQueryData(['users-me'], d);
      void qc.invalidateQueries({ queryKey: SESSION_KEY });
      toast.success('Bilgileriniz güncellendi.');
    },
    onError: (err) => applyApiError(err, setError),
  });

  if (me.isLoading || !me.data) return <Skeleton className="h-80" />;
  const d = me.data;

  return (
    <div className="space-y-6">
      <VerifyEmailBanner />
      <PageHeader title="Hesabım" description="Kişisel bilgileriniz. Bu bilgiler yalnızca hizmetin sunulması için kullanılır." />
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Kişisel bilgiler</CardTitle>
              {studentOnly && <CardDescription>Öğrenci hesabının bilgilerini veliniz değiştirebilir.</CardDescription>}
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-5" noValidate>
              <fieldset disabled={studentOnly} className="space-y-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Ad" htmlFor="firstName" error={formState.errors.firstName?.message}>
                    <Input autoComplete="given-name" {...register('firstName')} />
                  </Field>
                  <Field label="Soyad" htmlFor="lastName" error={formState.errors.lastName?.message}>
                    <Input autoComplete="family-name" {...register('lastName')} />
                  </Field>
                </div>
                {!studentOnly && (
                  <Field label="Cep telefonu" htmlFor="phone" optional error={formState.errors.phone?.message} hint="WhatsApp bildirimleri için gereklidir. Numara değişirse yeniden doğrulama istenir.">
                    <Input type="tel" inputMode="tel" autoComplete="tel" placeholder="05xx xxx xx xx" {...register('phone')} />
                  </Field>
                )}
              </fieldset>
              {!studentOnly && (
                <div className="flex justify-end border-t border-ink-100 pt-4">
                  <Button type="submit" loading={save.isPending} disabled={!formState.isDirty}><Save /> Kaydet</Button>
                </div>
              )}
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Hesap bilgileri</CardTitle></CardHeader>
          <CardContent>
            <dl className="space-y-4 text-sm">
              {d.email && (
                <div>
                  <dt className="text-muted">E-posta</dt>
                  <dd className="mt-0.5 flex flex-wrap items-center gap-2 font-semibold text-ink-900">
                    {d.email}
                    {d.emailVerifiedAt ? <Badge tone="success"><CheckCircle2 /> Doğrulandı</Badge> : <Badge tone="warning">Doğrulanmadı</Badge>}
                  </dd>
                </div>
              )}
              {d.username && (
                <div>
                  <dt className="text-muted">Kullanıcı adı</dt>
                  <dd className="mt-0.5 font-semibold text-ink-900">{d.username}</dd>
                </div>
              )}
              {d.phoneE164 && (
                <div>
                  <dt className="text-muted">Telefon</dt>
                  <dd className="mt-0.5 flex flex-wrap items-center gap-2 font-semibold text-ink-900">
                    {maskPhone(d.phoneE164)}
                    {d.phoneVerifiedAt ? <Badge tone="success">Doğrulandı</Badge> : <Badge tone="neutral">Doğrulama 5. fazda</Badge>}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-muted">Hesap türü</dt>
                <dd className="mt-0.5 font-semibold text-ink-900">{d.roles.map((r) => ROLE_LABELS[r]).join(', ')}</dd>
              </div>
              <div>
                <dt className="text-muted">Üyelik tarihi</dt>
                <dd className="mt-0.5 font-semibold text-ink-900">{new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long', timeZone: 'Europe/Istanbul' }).format(new Date(d.createdAt))}</dd>
              </div>
            </dl>
            <p className="mt-6 border-t border-ink-100 pt-4 text-xs text-muted">E-posta değişikliği, veri dökümü ve hesap silme talepleri (KVKK) 8. fazda bu ekrandan yapılabilecek; o zamana kadar destek ekibine yazabilirsiniz.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
