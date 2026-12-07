'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { MailCheck } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { forgotPasswordSchema } from '@odak/shared';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { applyApiError } from '@/hooks/use-form-errors';
import { api } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, formState, setError } = useForm<z.input<typeof forgotPasswordSchema>, unknown, z.output<typeof forgotPasswordSchema>>({ resolver: zodResolver(forgotPasswordSchema) });
  if (sent) {
    return <EmptyState icon={MailCheck} title="E-postanızı kontrol edin" description="Bu adresle bir hesap varsa parola sıfırlama bağlantısı gönderdik. Bağlantı 1 saat geçerlidir. Gelen kutunuzda yoksa istenmeyen klasörüne bakın." action={<Button asChild variant="outline"><Link href="/giris">Girişe dön</Link></Button>} />;
  }
  return (
    <div>
      <h1 className="text-2xl font-extrabold sm:text-3xl">Parolanızı mı unuttunuz?</h1>
      <p className="mt-2 text-muted">E-posta adresinizi girin, size parola sıfırlama bağlantısı gönderelim.</p>
      <form
        className="mt-7 space-y-5"
        noValidate
        onSubmit={handleSubmit(async (v) => {
          try {
            await api.post('/auth/forgot-password', v);
            setSent(true);
          } catch (err) {
            applyApiError(err, setError);
          }
        })}
      >
        <Field label="E-posta adresiniz" htmlFor="email" error={formState.errors.email?.message}>
          <Input type="email" autoComplete="email" autoFocus {...register('email')} />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={formState.isSubmitting}>Sıfırlama bağlantısı gönder</Button>
      </form>
      <p className="mt-6 text-center text-sm"><Link href="/giris" className="font-semibold text-brand-700 hover:underline">Girişe dön</Link></p>
      <p className="mt-6 text-center text-xs text-muted">Öğrenci hesabınızın parolasını unuttuysanız veliniz panelinden yenileyebilir.</p>
    </div>
  );
}
