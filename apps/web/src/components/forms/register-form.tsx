'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, GraduationCap, HeartHandshake, Info } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { registerSchema } from '@odak/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { applyApiError } from '@/hooks/use-form-errors';
import { useSetSession } from '@/hooks/use-session';
import { api } from '@/lib/api';
import type { SessionUser } from '@/lib/types';
import { cn } from '@/lib/utils';
import { PasswordStrength } from './password-strength';

type In = z.input<typeof registerSchema>;
type Out = z.output<typeof registerSchema>;
const DRAFT_KEY = 'odak:kayit-taslak';

const ROLES = [
  { value: 'parent' as const, icon: HeartHandshake, title: 'Veliyim', desc: 'Çocuğum için öğretmen bulmak ve gelişimini takip etmek istiyorum.' },
  { value: 'teacher' as const, icon: GraduationCap, title: 'Öğretmenim', desc: 'Profilimi oluşturup online özel ders vermek istiyorum.' },
];

export function RegisterForm() {
  const router = useRouter();
  const params = useSearchParams();
  const setSession = useSetSession();
  const initialRole = params.get('rol') === 'ogretmen' ? 'teacher' : params.get('rol') === 'veli' ? 'parent' : undefined;
  const [step, setStep] = useState<1 | 2>(initialRole ? 2 : 1);

  const form = useForm<In, unknown, Out>({
    resolver: zodResolver(registerSchema),
    defaultValues: { role: initialRole, firstName: '', lastName: '', email: '', password: '', acceptTerms: false as unknown as true, marketingConsent: false },
  });
  const { register, handleSubmit, formState, watch, setValue, control, setError } = form;
  const role = watch('role');

  // Yarım kalan kaydı sürdürmek için taslak (parola hariç) oturum deposunda tutulur.
  useEffect(() => {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (raw) {
      try {
        const d = JSON.parse(raw) as Partial<In>;
        for (const k of ['firstName', 'lastName', 'email'] as const) if (d[k]) setValue(k, d[k]!);
        if (!initialRole && d.role) {
          setValue('role', d.role);
          setStep(2);
        }
      } catch {
        /* yoksay */
      }
    }
    const sub = watch((v) => sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ role: v.role, firstName: v.firstName, lastName: v.lastName, email: v.email })));
    return () => sub.unsubscribe();
  }, [initialRole, setValue, watch]);

  async function onSubmit(values: Out) {
    try {
      const { user } = await api.post<{ user: SessionUser }>('/auth/register', values);
      sessionStorage.removeItem(DRAFT_KEY);
      setSession(user);
      router.replace(`${user.homePath}?hosgeldin=1`);
    } catch (err) {
      applyApiError(err, setError);
    }
  }

  if (step === 1) {
    return (
      <div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">Odak’a hoş geldiniz</h1>
        <p className="mt-2 text-muted">Size en uygun deneyimi hazırlayabilmemiz için hesap türünü seçin.</p>
        <div className="mt-8 space-y-3" role="radiogroup" aria-label="Hesap türü">
          {ROLES.map(({ value, icon: Icon, title, desc }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={role === value}
              onClick={() => {
                setValue('role', value);
                setStep(2);
              }}
              className="flex w-full items-start gap-4 rounded-xl border border-border bg-surface p-5 text-left transition-[border,box-shadow] hover:border-brand-300 hover:shadow-[var(--shadow-card)] focus-visible:shadow-[var(--shadow-focus)]"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"><Icon className="size-6" aria-hidden /></span>
              <span>
                <span className="block font-bold text-ink-900">{title}</span>
                <span className="mt-0.5 block text-sm text-muted">{desc}</span>
              </span>
            </button>
          ))}
        </div>
        <Alert tone="info" className="mt-6" title="Öğrenci misiniz?">
          18 yaşından küçük öğrencilerin hesabı veli tarafından oluşturulur. Veliniz panelinden size kullanıcı adı ve parola tanımlayabilir.
        </Alert>
        <p className="mt-8 text-center text-sm text-muted">
          Zaten hesabınız var mı? <Link href="/giris" className="font-semibold text-brand-700 hover:underline">Giriş yapın</Link>
        </p>
      </div>
    );
  }

  const roleInfo = ROLES.find((r) => r.value === role);
  return (
    <div>
      <button type="button" onClick={() => setStep(1)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-500 hover:text-ink-900">
        <ArrowLeft className="size-4" aria-hidden /> Hesap türünü değiştir
      </button>
      <h1 className="mt-4 text-2xl font-extrabold sm:text-3xl">{role === 'teacher' ? 'Öğretmen hesabı oluşturun' : 'Veli hesabı oluşturun'}</h1>
      <p className="mt-2 text-muted">{role === 'teacher' ? 'Kayıttan sonra profilinizi adım adım tamamlayacağız.' : 'Kayıttan sonra öğrenci profilinizi birlikte oluşturacağız.'}</p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-7 space-y-5" noValidate>
        <input type="hidden" {...register('role')} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Adınız" htmlFor="firstName" error={formState.errors.firstName?.message}>
            <Input autoComplete="given-name" autoFocus {...register('firstName')} />
          </Field>
          <Field label="Soyadınız" htmlFor="lastName" error={formState.errors.lastName?.message}>
            <Input autoComplete="family-name" {...register('lastName')} />
          </Field>
        </div>
        <Field label="E-posta adresiniz" htmlFor="email" error={formState.errors.email?.message} hint="Ders bildirimleri ve doğrulama bağlantısı bu adrese gelir.">
          <Input type="email" autoComplete="email" inputMode="email" {...register('email')} />
        </Field>
        <div>
          <Field label="Parola" htmlFor="password" error={formState.errors.password?.message}>
            <Input type="password" autoComplete="new-password" {...register('password')} />
          </Field>
          <PasswordStrength value={watch('password') ?? ''} />
        </div>

        <div className="space-y-3 rounded-xl bg-ink-50 p-4">
          <Controller
            control={control}
            name="acceptTerms"
            render={({ field, fieldState }) => (
              <div>
                <label className="flex items-start gap-3 text-sm text-ink-700">
                  <Checkbox checked={field.value === true} onCheckedChange={(c) => field.onChange(c === true)} aria-invalid={!!fieldState.error} className="mt-0.5" />
                  <span>
                    <Link href="/yasal/kullanim-kosullari" target="_blank" className="font-semibold text-brand-700 underline">Kullanım koşullarını</Link> okudum, kabul ediyorum;{' '}
                    <Link href="/yasal/kvkk" target="_blank" className="font-semibold text-brand-700 underline">KVKK aydınlatma metnini</Link> okudum.
                  </span>
                </label>
                {fieldState.error && <p role="alert" className="mt-1.5 pl-8 text-[13px] font-medium text-danger-600">{fieldState.error.message}</p>}
              </div>
            )}
          />
          <Controller
            control={control}
            name="marketingConsent"
            render={({ field }) => (
              <label className="flex items-start gap-3 text-sm text-ink-700">
                <Checkbox checked={field.value === true} onCheckedChange={(c) => field.onChange(c === true)} className="mt-0.5" />
                <span>Kampanya ve yenilikler hakkında e-posta almak istiyorum <span className="text-muted">(isteğe bağlı, istediğiniz zaman kapatabilirsiniz)</span>.</span>
              </label>
            )}
          />
        </div>

        <Button type="submit" size="lg" className="w-full" loading={formState.isSubmitting}>
          Hesabımı oluştur
        </Button>
        <p className={cn('flex items-start gap-2 text-xs text-muted', !roleInfo && 'hidden')}>
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden /> Bilgileriniz yalnızca hizmeti sunmak için kullanılır; telefon numaranız öğretmenlerle paylaşılmaz.
        </p>
      </form>
    </div>
  );
}
