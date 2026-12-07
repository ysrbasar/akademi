'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, LinkIcon } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { passwordSchema } from '@odak/shared';
import { PasswordStrength } from '@/components/forms/password-strength';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { applyApiError } from '@/hooks/use-form-errors';
import { api } from '@/lib/api';

const schema = z.object({ password: passwordSchema, confirm: z.string() }).refine((v) => v.password === v.confirm, { message: 'Parolalar eşleşmiyor.', path: ['confirm'] });

function ResetForm() {
  const token = useSearchParams().get('token');
  const [done, setDone] = useState(false);
  const { register, handleSubmit, formState, watch, setError } = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({ resolver: zodResolver(schema) });
  if (!token) return <EmptyState icon={LinkIcon} title="Bağlantı eksik" description="E-postadaki bağlantıyı eksiksiz açtığınızdan emin olun veya yeni bir bağlantı isteyin." action={<Button asChild><Link href="/sifremi-unuttum">Yeni bağlantı iste</Link></Button>} />;
  if (done) return <EmptyState icon={CheckCircle2} title="Parolanız güncellendi" description="Güvenliğiniz için tüm cihazlardaki oturumlarınız kapatıldı. Yeni parolanızla giriş yapabilirsiniz." action={<Button asChild><Link href="/giris">Giriş yap</Link></Button>} />;
  return (
    <div>
      <h1 className="text-2xl font-extrabold sm:text-3xl">Yeni parola belirleyin</h1>
      <form
        className="mt-7 space-y-5"
        noValidate
        onSubmit={handleSubmit(async (v) => {
          try {
            await api.post('/auth/reset-password', { token, password: v.password });
            setDone(true);
          } catch (err) {
            applyApiError(err, setError);
          }
        })}
      >
        <div>
          <Field label="Yeni parola" htmlFor="password" error={formState.errors.password?.message}>
            <Input type="password" autoComplete="new-password" autoFocus {...register('password')} />
          </Field>
          <PasswordStrength value={watch('password') ?? ''} />
        </div>
        <Field label="Yeni parola (tekrar)" htmlFor="confirm" error={formState.errors.confirm?.message}>
          <Input type="password" autoComplete="new-password" {...register('confirm')} />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={formState.isSubmitting}>Parolamı güncelle</Button>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return <Suspense><ResetForm /></Suspense>;
}
