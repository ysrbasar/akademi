'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { EXAM_GOALS, EXAM_GOAL_LABELS, GRADE_LEVEL_CODES, GRADE_LEVEL_LABELS, passwordSchema, studentLoginSetupSchema, studentProfileSchema } from '@odak/shared';
import { PasswordStrength } from '@/components/forms/password-strength';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Select, Textarea } from '@/components/ui/input';
import { applyApiError } from '@/hooks/use-form-errors';
import { api } from '@/lib/api';
import type { Student } from '@/lib/types';

export const STUDENTS_KEY = ['parent-students'] as const;

export function useStudents() {
  return useQuery({ queryKey: STUDENTS_KEY, queryFn: () => api.get<{ items: Student[] }>('/parents/me/students') });
}

type ProfileIn = z.input<typeof studentProfileSchema>;
type ProfileOut = z.output<typeof studentProfileSchema>;

const todayIso = () => new Date().toISOString().slice(0, 10);

/** Öğrenci ekleme / düzenleme. `student` verilirse düzenleme modundadır. */
export function StudentFormDialog({ open, onOpenChange, student }: { open: boolean; onOpenChange: (o: boolean) => void; student?: Student | null }) {
  const qc = useQueryClient();
  const editing = !!student;
  const form = useForm<ProfileIn, unknown, ProfileOut>({ resolver: zodResolver(studentProfileSchema) });
  const { register, handleSubmit, formState, reset, setError } = form;

  useEffect(() => {
    if (!open) return;
    reset(
      student
        ? {
            firstName: student.firstName,
            lastName: student.lastName ?? undefined,
            birthDate: student.birthDate.slice(0, 10),
            gradeLevel: student.gradeLevel as ProfileIn['gradeLevel'],
            examGoal: student.examGoal as ProfileIn['examGoal'],
            schoolType: (student.schoolType ?? undefined) as ProfileIn['schoolType'],
            notes: student.notes ?? undefined,
          }
        : { firstName: '', lastName: undefined, birthDate: '', notes: undefined },
    );
  }, [open, student, reset]);

  const save = useMutation({
    mutationFn: (body: ProfileOut) => (editing ? api.patch<Student>(`/parents/me/students/${student!.id}`, body) : api.post<Student>('/parents/me/students', body)),
    onSuccess: () => {
      toast.success(editing ? 'Öğrenci bilgileri güncellendi.' : 'Öğrenci profili oluşturuldu.');
      void qc.invalidateQueries({ queryKey: STUDENTS_KEY });
      onOpenChange(false);
    },
    onError: (err) => applyApiError(err, setError),
  });

  // Boş metin alanları "girilmedi" olarak gönderilir.
  const clean = (v: ProfileOut): ProfileOut => ({ ...v, lastName: v.lastName || undefined, notes: v.notes || undefined, schoolType: v.schoolType || undefined });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={editing ? 'Öğrenci bilgilerini düzenle' : 'Öğrenci ekle'} description="Sınıf ve hedef bilgisi, uygun öğretmenleri önermemize yardımcı olur.">
        <form onSubmit={handleSubmit((v) => save.mutate(clean(v)))} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Ad" htmlFor="st-firstName" error={formState.errors.firstName?.message}>
              <Input autoComplete="off" {...register('firstName')} />
            </Field>
            <Field label="Soyad" htmlFor="st-lastName" optional error={formState.errors.lastName?.message} hint="Öğretmenler yalnızca baş harfi görür.">
              <Input autoComplete="off" {...register('lastName', { setValueAs: (v: string) => v || undefined })} />
            </Field>
          </div>
          <Field label="Doğum tarihi" htmlFor="st-birthDate" error={formState.errors.birthDate?.message}>
            <Input type="date" max={todayIso()} {...register('birthDate')} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Sınıf seviyesi" htmlFor="st-gradeLevel" error={formState.errors.gradeLevel?.message}>
              <Select defaultValue="" {...register('gradeLevel')}>
                <option value="" disabled>Seçin</option>
                {GRADE_LEVEL_CODES.map((c) => (
                  <option key={c} value={c}>{GRADE_LEVEL_LABELS[c]}</option>
                ))}
              </Select>
            </Field>
            <Field label="Hedef" htmlFor="st-examGoal" error={formState.errors.examGoal?.message}>
              <Select defaultValue="" {...register('examGoal')}>
                <option value="" disabled>Seçin</option>
                {EXAM_GOALS.map((g) => (
                  <option key={g} value={g}>{EXAM_GOAL_LABELS[g]}</option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Okul türü" htmlFor="st-schoolType" optional>
            <Select {...register('schoolType', { setValueAs: (v: string) => v || undefined })}>
              <option value="">Belirtmek istemiyorum</option>
              <option value="devlet">Devlet okulu</option>
              <option value="ozel">Özel okul</option>
              <option value="diger">Diğer</option>
            </Select>
          </Field>
          <Field label="Öğretmenin bilmesini istediğiniz notlar" htmlFor="st-notes" optional error={formState.errors.notes?.message} hint="Sağlık bilgisi gibi hassas veriler yazmayın.">
            <Textarea rows={3} {...register('notes', { setValueAs: (v: string) => v || undefined })} />
          </Field>
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Vazgeç</Button>
            <Button type="submit" loading={save.isPending}>{editing ? 'Kaydet' : 'Öğrenciyi ekle'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type LoginIn = z.input<typeof studentLoginSetupSchema>;
const resetSchema = z.object({ password: passwordSchema });

/** Öğrenci girişi oluşturma veya parolasını yenileme (yalnızca veli). */
export function StudentLoginDialog({ open, onOpenChange, student }: { open: boolean; onOpenChange: (o: boolean) => void; student: Student | null }) {
  const qc = useQueryClient();
  const hasLogin = !!student?.login?.username;
  const [done, setDone] = useState<string | null>(null);
  const create = useForm<LoginIn>({ resolver: zodResolver(studentLoginSetupSchema), defaultValues: { username: '', password: '' } });
  const reset = useForm<{ password: string }>({ resolver: zodResolver(resetSchema), defaultValues: { password: '' } });

  useEffect(() => {
    if (open) {
      setDone(null);
      create.reset({ username: '', password: '' });
      reset.reset({ password: '' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const mut = useMutation({
    mutationFn: (body: LoginIn | { password: string }) =>
      hasLogin ? api.put(`/parents/me/students/${student!.id}/login/password`, body) : api.post(`/parents/me/students/${student!.id}/login`, body),
    onSuccess: (_d, body) => {
      void qc.invalidateQueries({ queryKey: STUDENTS_KEY });
      setDone('username' in body ? body.username : student!.login!.username!);
    },
    onError: (err) => applyApiError(err, hasLogin ? reset.setError : create.setError),
  });

  const pw = hasLogin ? reset.watch('password') : create.watch('password');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={hasLogin ? 'Öğrenci parolasını yenile' : 'Öğrenci girişi oluştur'} description={student ? `${student.firstName} için kullanıcı adıyla giriş. E-posta gerekmez.` : undefined}>
        {done ? (
          <div className="space-y-4">
            <Alert tone="success" title={hasLogin ? 'Parola güncellendi' : 'Giriş oluşturuldu'}>
              {student?.firstName}, giriş sayfasında <strong>{done}</strong> kullanıcı adı ve belirlediğiniz parolayla giriş yapabilir. Parolayı güvenli bir şekilde iletin; bu ekran kapandıktan sonra parola tekrar gösterilmez.
            </Alert>
            <div className="flex justify-end">
              <Button onClick={() => onOpenChange(false)}>Tamam</Button>
            </div>
          </div>
        ) : hasLogin ? (
          <form onSubmit={reset.handleSubmit((v) => mut.mutate(v))} className="space-y-4" noValidate>
            <p className="text-sm text-ink-700">Kullanıcı adı: <strong>{student?.login?.username}</strong>. Yeni parola belirlendiğinde öğrencinin açık oturumları kapatılır.</p>
            <Field label="Yeni parola" htmlFor="sl-password" error={reset.formState.errors.password?.message}>
              <Input type="password" autoComplete="new-password" {...reset.register('password')} />
            </Field>
            <PasswordStrength value={pw ?? ''} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Vazgeç</Button>
              <Button type="submit" loading={mut.isPending}><KeyRound /> Parolayı yenile</Button>
            </div>
          </form>
        ) : (
          <form onSubmit={create.handleSubmit((v) => mut.mutate(v))} className="space-y-4" noValidate>
            <Field label="Kullanıcı adı" htmlFor="sl-username" error={create.formState.errors.username?.message} hint="Küçük harf, rakam, nokta veya alt çizgi. Ör. ece.yilmaz">
              <Input autoComplete="off" autoCapitalize="none" spellCheck={false} {...create.register('username')} />
            </Field>
            <Field label="Parola" htmlFor="sl-password2" error={create.formState.errors.password?.message}>
              <Input type="password" autoComplete="new-password" {...create.register('password')} />
            </Field>
            <PasswordStrength value={pw ?? ''} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Vazgeç</Button>
              <Button type="submit" loading={mut.isPending}>Girişi oluştur</Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
