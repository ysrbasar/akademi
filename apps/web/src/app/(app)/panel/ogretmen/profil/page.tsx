'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Save } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { EXAM_GOALS, EXAM_GOAL_LABELS, teacherBasicProfileSchema } from '@odak/shared';
import { TEACHER_PROFILE_KEY, useOwnTeacherProfile, type OwnTeacherProfile } from '@/components/panel/teacher-types';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { PhaseBadge } from '@/components/ui/coming-soon';
import { Field, Label } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { applyApiError } from '@/hooks/use-form-errors';
import { api } from '@/lib/api';
import type { Catalog } from '@/lib/types';
import { cn } from '@/lib/utils';

/** Formda ücret TL olarak girilir; API'ye kuruş (tam sayı) olarak gönderilir. */
const basicFormSchema = z
      .object({
        headline: z.string().trim().min(10, 'Başlık en az 10 karakter olmalı.').max(120, 'Başlık en fazla 120 karakter olabilir.'),
        bio: z.string().trim().min(80, 'Kendinizi en az 80 karakterle tanıtın.').max(3000, 'Tanıtım yazısı en fazla 3000 karakter olabilir.'),
        experienceYears: z.coerce.number<string | number>().int('Tam sayı girin.').min(0, 'Geçerli bir değer girin.').max(60, 'Geçerli bir değer girin.'),
        teachingStyle: z.string().trim().max(1500).optional(),
        city: z.string().trim().max(60).optional(),
        district: z.string().trim().max(60).optional(),
        offersOnline: z.boolean(),
        offersInPerson: z.boolean(),
        hourlyRateTl: z.coerce.number<string | number>().int('Tam TL tutarı girin.').min(100, 'Saatlik ücret en az 100 TL olmalı.').max(50_000, 'Saatlik ücret çok yüksek.'),
      })
      .refine((v) => v.offersOnline || v.offersInPerson, { message: 'En az bir ders şekli (online veya yüz yüze) seçin.', path: ['offersOnline'] });
type BasicIn = z.input<typeof basicFormSchema>;
type BasicOut = z.output<typeof basicFormSchema>;

function toFormValues(p: OwnTeacherProfile): BasicIn {
  return {
    headline: p.headline ?? '',
    bio: p.bio ?? '',
    experienceYears: p.experienceYears,
    teachingStyle: p.teachingStyle ?? '',
    city: p.city ?? '',
    district: p.district ?? '',
    offersOnline: p.offersOnline,
    offersInPerson: p.offersInPerson,
    hourlyRateTl: p.hourlyRateKurus ? Math.round(p.hourlyRateKurus / 100) : ('' as unknown as number),
  };
}

function BasicForm({ profile }: { profile: OwnTeacherProfile }) {
  const qc = useQueryClient();
  const form = useForm<BasicIn, unknown, BasicOut>({ resolver: zodResolver(basicFormSchema), defaultValues: toFormValues(profile) });
  const { register, handleSubmit, formState, control, setError, reset, watch } = form;
  const bio = watch('bio') ?? '';

  const save = useMutation({
    mutationFn: (v: BasicOut) => {
      const { hourlyRateTl, ...rest } = v;
      const body = { ...rest, hourlyRateKurus: hourlyRateTl * 100, teachingStyle: rest.teachingStyle || undefined, city: rest.city || undefined, district: rest.district || undefined };
      // Sunucuyla aynı doğrulama kuralı istemcide de çalışır.
      teacherBasicProfileSchema.parse(body);
      return api.put<OwnTeacherProfile>('/teachers/me/profile', body);
    },
    onSuccess: (p) => {
      qc.setQueryData(TEACHER_PROFILE_KEY, p);
      reset(toFormValues(p));
      toast.success('Profiliniz kaydedildi.');
    },
    onError: (err) => applyApiError(err, setError),
  });

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Temel bilgiler</CardTitle>
          <CardDescription>Velilerin profilinizde ilk gördüğü bilgiler.</CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-5" noValidate>
          <Field label="Profil başlığı" htmlFor="headline" error={formState.errors.headline?.message} hint="Ör. “8 yıllık deneyimli LGS matematik öğretmeni”">
            <Input {...register('headline')} maxLength={120} />
          </Field>
          <div>
            <Field label="Kendinizi tanıtın" htmlFor="bio" error={formState.errors.bio?.message} hint="Eğitiminiz, deneyiminiz ve öğrencilere nasıl yardımcı olduğunuz. En az 80 karakter.">
              <Textarea rows={6} {...register('bio')} maxLength={3000} />
            </Field>
            <p className={cn('mt-1 text-right text-xs', bio.length < 80 ? 'text-warning-700' : 'text-muted')}>{bio.length} / 3000</p>
          </div>
          <Field label="Ders anlatım yönteminiz" htmlFor="teachingStyle" optional error={formState.errors.teachingStyle?.message}>
            <Textarea rows={3} {...register('teachingStyle')} maxLength={1500} />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Deneyim (yıl)" htmlFor="experienceYears" error={formState.errors.experienceYears?.message}>
              <Input type="number" inputMode="numeric" min={0} max={60} {...register('experienceYears')} />
            </Field>
            <Field label="Saatlik ücret (TL)" htmlFor="hourlyRateTl" error={formState.errors.hourlyRateTl?.message} hint="60 dakikalık ders için. Komisyon ayrıca gösterilir.">
              <Input type="number" inputMode="numeric" min={100} step={10} {...register('hourlyRateTl')} />
            </Field>
          </div>
          <fieldset>
            <legend className="text-sm font-semibold text-ink-800">Ders şekli</legend>
            <div className="mt-2 flex flex-wrap gap-5">
              <Controller
                control={control}
                name="offersOnline"
                render={({ field }) => (
                  <label className="flex items-center gap-2 text-sm text-ink-800">
                    <Checkbox checked={field.value} onCheckedChange={(c) => field.onChange(c === true)} /> Online (Zoom)
                  </label>
                )}
              />
              <Controller
                control={control}
                name="offersInPerson"
                render={({ field }) => (
                  <label className="flex items-center gap-2 text-sm text-ink-800">
                    <Checkbox checked={field.value} onCheckedChange={(c) => field.onChange(c === true)} /> Yüz yüze
                  </label>
                )}
              />
            </div>
            {formState.errors.offersOnline && <p role="alert" className="mt-1.5 text-[13px] font-medium text-danger-600">{formState.errors.offersOnline.message}</p>}
          </fieldset>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="İl" htmlFor="city" optional>
              <Input {...register('city')} autoComplete="address-level1" />
            </Field>
            <Field label="İlçe" htmlFor="district" optional>
              <Input {...register('district')} autoComplete="address-level2" />
            </Field>
          </div>
          <div className="flex items-center justify-end gap-3 border-t border-ink-100 pt-4">
            {formState.isDirty && <span className="text-sm text-muted">Kaydedilmemiş değişiklikler var</span>}
            <Button type="submit" loading={save.isPending} disabled={!formState.isDirty}>
              <Save /> Kaydet
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function ToggleChip({ checked, onChange, children }: { checked: boolean; onChange: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onChange}
      className={cn('rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors', checked ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-border bg-surface text-ink-700 hover:border-ink-300')}
    >
      {children}
    </button>
  );
}

function TeachingForm({ profile }: { profile: OwnTeacherProfile }) {
  const qc = useQueryClient();
  const catalog = useQuery({ queryKey: ['catalog'], queryFn: () => api.get<Catalog>('/catalog'), staleTime: 5 * 60_000 });
  const [subjects, setSubjects] = useState<Set<string>>(() => new Set(profile.subjects.map((s) => s.id)));
  const [grades, setGrades] = useState<Set<string>>(() => new Set(profile.gradeLevels));
  const [exams, setExams] = useState<Set<string>>(() => new Set(profile.examGoals));

  useEffect(() => {
    setSubjects(new Set(profile.subjects.map((s) => s.id)));
    setGrades(new Set(profile.gradeLevels));
    setExams(new Set(profile.examGoals));
  }, [profile]);

  const toggle = (set: Set<string>, setter: (s: Set<string>) => void, v: string) => {
    const next = new Set(set);
    if (next.has(v)) next.delete(v);
    else next.add(v);
    setter(next);
  };

  const save = useMutation({
    mutationFn: () => api.put<OwnTeacherProfile>('/teachers/me/teaching', { subjectIds: [...subjects], gradeLevels: [...grades], examGoals: [...exams] }),
    onSuccess: (p) => {
      qc.setQueryData(TEACHER_PROFILE_KEY, p);
      toast.success('Ders ve seviye bilgileriniz kaydedildi.');
    },
    onError: (err) => applyApiError(err),
  });

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Verdiğiniz dersler ve seviyeler</CardTitle>
          <CardDescription>Aramalarda bu seçimlere göre listelenirsiniz. En fazla 15 ders.</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {catalog.isLoading ? (
          <Skeleton className="h-40" />
        ) : catalog.isError || !catalog.data ? (
          <Alert tone="danger" title="Ders listesi yüklenemedi" action={<Button size="sm" variant="outline" onClick={() => void catalog.refetch()}>Tekrar dene</Button>} />
        ) : (
          <>
            {catalog.data.categories.map((c) => (
              <div key={c.id}>
                <Label asChild>
                  <p>{c.name}</p>
                </Label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {c.subjects.map((s) => (
                    <ToggleChip key={s.id} checked={subjects.has(s.id)} onChange={() => toggle(subjects, setSubjects, s.id)}>{s.name}</ToggleChip>
                  ))}
                </div>
              </div>
            ))}
            <div>
              <Label asChild><p>Sınıf seviyeleri</p></Label>
              <div className="mt-2 flex flex-wrap gap-2">
                {catalog.data.gradeLevels.map((g) => (
                  <ToggleChip key={g.code} checked={grades.has(g.code)} onChange={() => toggle(grades, setGrades, g.code)}>{g.name}</ToggleChip>
                ))}
              </div>
            </div>
            <div>
              <Label asChild><p>Sınav ve hedefler</p></Label>
              <div className="mt-2 flex flex-wrap gap-2">
                {EXAM_GOALS.map((e) => (
                  <ToggleChip key={e} checked={exams.has(e)} onChange={() => toggle(exams, setExams, e)}>{EXAM_GOAL_LABELS[e]}</ToggleChip>
                ))}
              </div>
            </div>
          </>
        )}
        <div className="flex items-center justify-between gap-3 border-t border-ink-100 pt-4">
          <span className={cn('text-sm', subjects.size > 15 ? 'font-semibold text-danger-600' : 'text-muted')}>{subjects.size} ders seçili</span>
          <Button onClick={() => save.mutate()} loading={save.isPending} disabled={subjects.size > 15}>
            <Save /> Kaydet
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function TeacherProfileEditPage() {
  const { data, isLoading, isError, refetch } = useOwnTeacherProfile();
  return (
    <div className="space-y-6">
      <Link href="/panel/ogretmen" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-600 hover:text-ink-900">
        <ArrowLeft className="size-4" /> Panele dön
      </Link>
      <PageHeader title="Profilimi düzenle" description="Doğru ve eksiksiz bilgi, velilerin size güvenmesini sağlar. Beyan ettiğiniz bilgiler doğrulama sürecinde incelenir." />
      {isError && <Alert tone="danger" title="Profil yüklenemedi" action={<Button size="sm" variant="outline" onClick={() => void refetch()}>Tekrar dene</Button>} />}
      {isLoading || !data ? (
        !isError && <Skeleton className="h-96" />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
          <BasicForm profile={data} />
          <div className="space-y-6">
            <TeachingForm profile={data} />
            <Card>
              <CardContent className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-bold text-ink-900">Fotoğraf, tanıtım videosu ve eğitim bilgileri</p>
                  <p className="mt-1 text-sm text-muted">Güvenli dosya yükleme altyapısıyla birlikte açılacak.</p>
                </div>
                <PhaseBadge phase={2} />
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
