'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { GraduationCap, KeyRound, MoreVertical, Pencil, Plus, Trash2, UserX } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { EXAM_GOAL_LABELS, GRADE_LEVEL_LABELS, type ExamGoal, type GradeLevelCode } from '@odak/shared';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Dropdown, DropdownContent, DropdownItem, DropdownSeparator, DropdownTrigger } from '@/components/ui/dropdown';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { applyApiError } from '@/hooks/use-form-errors';
import { api } from '@/lib/api';
import type { Student } from '@/lib/types';
import { initials } from '@/lib/utils';
import { STUDENTS_KEY, StudentFormDialog, StudentLoginDialog, useStudents } from './student-dialogs';

type Confirm = { kind: 'delete' | 'disable'; student: Student } | null;

/** Velinin öğrenci profilleri: listeleme, ekleme, düzenleme, giriş yönetimi, silme. */
export function StudentList({ compact = false }: { compact?: boolean }) {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useStudents();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [loginFor, setLoginFor] = useState<Student | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);

  const action = useMutation({
    mutationFn: (c: NonNullable<Confirm>) => (c.kind === 'delete' ? api.delete(`/parents/me/students/${c.student.id}`) : api.post(`/parents/me/students/${c.student.id}/login/disable`)),
    onSuccess: (_d, c) => {
      toast.success(c.kind === 'delete' ? 'Öğrenci profili kaldırıldı.' : 'Öğrenci girişi kapatıldı.');
      void qc.invalidateQueries({ queryKey: STUDENTS_KEY });
      setConfirm(null);
    },
    onError: (err) => applyApiError(err),
  });

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const items = data?.items ?? [];

  return (
    <>
      {isLoading ? (
        <div className="space-y-3 p-5">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : isError ? (
        <div className="p-5 text-sm text-danger-700">
          Öğrenciler yüklenemedi.{' '}
          <button type="button" className="font-semibold underline" onClick={() => void refetch()}>Tekrar dene</button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState compact={compact} icon={GraduationCap} title="Henüz öğrenci eklemediniz" description="Çocuğunuz için bir profil oluşturun; sınıfına ve hedefine uygun öğretmenleri önerelim." action={<Button onClick={openNew}><Plus /> Öğrenci ekle</Button>} />
      ) : (
        <ul className="divide-y divide-ink-100">
          {items.map((s) => (
            <li key={s.id} className="flex items-center gap-3 px-5 py-4 sm:px-6">
              <Avatar text={initials(s.firstName, s.lastName ?? '')} color={s.avatarColor} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-ink-900">
                  {s.firstName} {s.lastName ?? ''}
                </p>
                <p className="truncate text-sm text-muted">
                  {GRADE_LEVEL_LABELS[s.gradeLevel as GradeLevelCode] ?? s.gradeLevel} · {EXAM_GOAL_LABELS[s.examGoal as ExamGoal] ?? s.examGoal} · {s.age} yaş
                </p>
              </div>
              <div className="hidden sm:block">
                {s.login?.username ? (
                  s.login.active ? <Badge tone="success">Giriş açık · {s.login.username}</Badge> : <Badge tone="neutral">Giriş kapalı</Badge>
                ) : (
                  <Badge tone="neutral">Girişi yok</Badge>
                )}
              </div>
              <Dropdown>
                <DropdownTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label={`${s.firstName} için işlemler`}>
                    <MoreVertical className="size-5" />
                  </Button>
                </DropdownTrigger>
                <DropdownContent align="end">
                  <DropdownItem onSelect={() => { setEditing(s); setFormOpen(true); }}>
                    <Pencil /> Bilgileri düzenle
                  </DropdownItem>
                  <DropdownItem onSelect={() => setLoginFor(s)}>
                    <KeyRound /> {s.login?.username ? 'Parolayı yenile' : 'Öğrenci girişi oluştur'}
                  </DropdownItem>
                  {s.login?.active && (
                    <DropdownItem onSelect={() => setConfirm({ kind: 'disable', student: s })}>
                      <UserX /> Girişi kapat
                    </DropdownItem>
                  )}
                  <DropdownSeparator />
                  <DropdownItem className="text-danger-600 [&_svg]:text-danger-600" onSelect={() => setConfirm({ kind: 'delete', student: s })}>
                    <Trash2 /> Profili kaldır
                  </DropdownItem>
                </DropdownContent>
              </Dropdown>
            </li>
          ))}
        </ul>
      )}
      {items.length > 0 && (
        <div className="border-t border-ink-100 px-5 py-3 sm:px-6">
          <Button variant="ghost" size="sm" onClick={openNew}><Plus /> Öğrenci ekle</Button>
        </div>
      )}

      <StudentFormDialog open={formOpen} onOpenChange={setFormOpen} student={editing} />
      <StudentLoginDialog open={!!loginFor} onOpenChange={(o) => !o && setLoginFor(null)} student={loginFor} />
      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={confirm?.kind === 'delete' ? 'Öğrenci profili kaldırılsın mı?' : 'Öğrenci girişi kapatılsın mı?'}
        description={
          confirm?.kind === 'delete'
            ? `${confirm.student.firstName} adlı öğrencinin profili ve girişi kaldırılacak. Geçmiş ders ve ödeme kayıtları yasal saklama süresi boyunca korunur.`
            : `${confirm?.student.firstName ?? ''} artık giriş yapamayacak ve açık oturumları kapatılacak. Daha sonra yeni parola belirleyerek tekrar açabilirsiniz.`
        }
        confirmLabel={confirm?.kind === 'delete' ? 'Profili kaldır' : 'Girişi kapat'}
        loading={action.isPending}
        onConfirm={() => confirm && action.mutate(confirm)}
      />
    </>
  );
}
