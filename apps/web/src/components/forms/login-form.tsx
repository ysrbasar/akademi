'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, KeyRound } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { applyApiError } from '@/hooks/use-form-errors';
import { useSetSession } from '@/hooks/use-session';
import { api, ApiError, DEMO_MODE } from '@/lib/api';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '@/lib/demo/accounts';
import { safeNext } from '@/lib/safe-redirect';
import type { SessionUser } from '@/lib/types';

const schema = z.object({
  identifier: z.string().trim().min(3, 'E-posta adresinizi veya kullanıcı adınızı girin.'),
  password: z.string().min(1, 'Parolanızı girin.'),
  mfaCode: z.string().optional(),
});
type Values = z.infer<typeof schema>;

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const setSession = useSetSession();
  const [mfaStep, setMfaStep] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const mfaRef = useRef<HTMLInputElement | null>(null);
  const { register, handleSubmit, formState, setError, setValue } = useForm<Values>({ resolver: zodResolver(schema) });

  async function onSubmit(values: Values) {
    setFormError(null);
    if (mfaStep && !/^\d{6}$/.test(values.mfaCode ?? '')) {
      setError('mfaCode', { message: '6 haneli kodu girin.' });
      return;
    }
    try {
      const { user } = await api.post<{ user: SessionUser }>('/auth/login', { ...values, mfaCode: mfaStep ? values.mfaCode : undefined });
      setSession(user);
      router.replace(user.mfaSetupRequired ? user.homePath : safeNext(params.get('next'), user.homePath));
    } catch (err) {
      if (err instanceof ApiError && err.code === 'MFA_REQUIRED') {
        setMfaStep(true);
        setTimeout(() => mfaRef.current?.focus(), 50);
        return;
      }
      setFormError(err instanceof ApiError ? err.message : 'Giriş yapılamadı.');
      if (!(err instanceof ApiError)) applyApiError(err);
    }
  }

  const mfaReg = register('mfaCode');
  return (
    <div>
      <h1 className="text-2xl font-extrabold sm:text-3xl">{mfaStep ? 'İki adımlı doğrulama' : 'Tekrar hoş geldiniz'}</h1>
      <p className="mt-2 text-muted">{mfaStep ? 'Doğrulama uygulamanızdaki 6 haneli kodu girin.' : 'Hesabınıza giriş yapın.'}</p>
      {params.get('cikis') && !formError && <Alert tone="success" className="mt-6">Güvenli şekilde çıkış yaptınız.</Alert>}
      {params.get('oturum') === 'sona-erdi' && !formError && <Alert tone="info" className="mt-6">Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.</Alert>}
      {formError && <Alert tone="danger" className="mt-6">{formError}</Alert>}

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5" noValidate>
        <div className={mfaStep ? 'hidden' : 'space-y-5'}>
          <Field label="E-posta veya kullanıcı adı" htmlFor="identifier" error={formState.errors.identifier?.message} hint="Öğrenciler, velilerinin oluşturduğu kullanıcı adıyla giriş yapar.">
            <Input autoComplete="username" autoFocus {...register('identifier')} />
          </Field>
          <div>
            <div className="relative">
              <Field label="Parola" htmlFor="password" error={formState.errors.password?.message}>
                <Input type={showPw ? 'text' : 'password'} autoComplete="current-password" className="pr-11" {...register('password')} />
              </Field>
              <button type="button" onClick={() => setShowPw((v) => !v)} className="absolute right-1 top-[30px] rounded-md p-2 text-ink-400 hover:text-ink-700" aria-label={showPw ? 'Parolayı gizle' : 'Parolayı göster'}>
                {showPw ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
              </button>
            </div>
            <div className="mt-2 text-right">
              <Link href="/sifremi-unuttum" className="text-sm font-semibold text-brand-700 hover:underline">Parolamı unuttum</Link>
            </div>
          </div>
        </div>
        {mfaStep && (
          <Field label="Doğrulama kodu" htmlFor="mfaCode" error={formState.errors.mfaCode?.message}>
            <Input inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" className="text-center text-lg tracking-[0.4em]" {...mfaReg} ref={(el) => { mfaReg.ref(el); mfaRef.current = el; }} />
          </Field>
        )}
        <Button type="submit" size="lg" className="w-full" loading={formState.isSubmitting}>
          {mfaStep ? <><KeyRound /> Doğrula ve giriş yap</> : 'Giriş yap'}
        </Button>
        {mfaStep && <Button type="button" variant="ghost" className="w-full" onClick={() => setMfaStep(false)}>Geri dön</Button>}
        {mfaStep && DEMO_MODE && <Alert tone="info">Demo: gerçek doğrulama uygulaması yok, herhangi bir 6 haneli kod (ör. 123456) kabul edilir.</Alert>}
      </form>
      {DEMO_MODE && !mfaStep && (
        <section aria-labelledby="demo-hesaplar" className="mt-8 rounded-xl border border-amber-300 bg-amber-50 p-4">
          <h2 id="demo-hesaplar" className="font-bold text-amber-950">Demo hesapları</h2>
          <p className="mt-1 text-sm text-amber-900">Bir hesap seçin, bilgiler doldurulsun ve giriş yapılsın. Tüm demo hesaplarının parolası: <code className="font-mono font-semibold">{DEMO_PASSWORD}</code></p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {DEMO_ACCOUNTS.map((a) => (
              <button
                key={a.identifier}
                type="button"
                disabled={formState.isSubmitting}
                onClick={() => {
                  setValue('identifier', a.identifier);
                  setValue('password', DEMO_PASSWORD);
                  void handleSubmit(onSubmit)();
                }}
                className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-left hover:border-amber-500 hover:bg-amber-100 disabled:opacity-60"
              >
                <span className="block font-semibold">{a.label}</span>
                <span className="block text-xs text-muted">{a.description}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      <p className="mt-8 text-center text-sm text-muted">
        Hesabınız yok mu? <Link href="/kayit" className="font-semibold text-brand-700 hover:underline">Ücretsiz kayıt olun</Link>
      </p>
    </div>
  );
}
