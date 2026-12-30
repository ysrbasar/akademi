'use client';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, CalendarDays, LineChart, NotebookPen, Users, Video } from 'lucide-react';
import { EXAM_GOAL_LABELS, type ExamGoal } from '@odak/shared';
import { NextLessonCard } from '@/components/demo/next-lesson';
import { PendingWidget } from '@/components/panel/pending-widget';
import { Avatar } from '@/components/ui/avatar';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';

interface StudentMe {
  id: string;
  firstName: string;
  gradeLevel: string;
  gradeLevelName: string;
  examGoal: string;
  avatarColor: string;
}

export default function StudentDashboard() {
  const { data, isLoading } = useQuery({ queryKey: ['student-me'], queryFn: () => api.get<StudentMe>('/students/me') });
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Öğrenci paneli" title={data ? `Merhaba ${data.firstName}!` : 'Merhaba!'} description="Derslerin, ödevlerin ve öğretmeninin notları burada olacak." />
      {isLoading ? (
        <Skeleton className="h-24" />
      ) : data ? (
        <Card className="flex items-center gap-4 p-5">
          <Avatar text={data.firstName.slice(0, 1).toLocaleUpperCase('tr-TR')} color={data.avatarColor} size="lg" />
          <div>
            <p className="text-lg font-bold text-ink-900">{data.firstName}</p>
            <p className="text-sm text-muted">{data.gradeLevelName} · Hedef: {EXAM_GOAL_LABELS[data.examGoal as ExamGoal] ?? data.examGoal}</p>
          </div>
        </Card>
      ) : null}
      <PendingWidget tour="next-lesson" demo={<NextLessonCard perspective="student" />} icon={Video} phase={4} title="Sıradaki dersin" description="Ders saati geldiğinde burada büyük bir “Derse katıl” butonu olacak." className="border-brand-200 bg-brand-50/40" />
      <div className="grid gap-4 md:grid-cols-2">
        <PendingWidget tour="schedule" demoHref="/panel/ogrenci/program" icon={CalendarDays} phase={4} title="Ders programım" description="Yaklaşan derslerin tarih ve saatleriyle." />
        <PendingWidget tour="teachers" demoHref="/panel/ogrenci/program" icon={Users} phase={4} title="Öğretmenlerim" description="Ders aldığın öğretmenler." />
        <PendingWidget tour="homework" demoHref="/panel/ogrenci/odevler" icon={BookOpen} phase={7} title="Ödevlerim" description="Teslim tarihleriyle ödevlerin." />
        <PendingWidget tour="notes" demoHref="/panel/ogrenci/gelisim" icon={NotebookPen} phase={7} title="Ders notlarım" description="Öğretmeninin her dersten sonra hazırladığı özetler." />
        <PendingWidget tour="progress" demoHref="/panel/ogrenci/gelisim" icon={LineChart} phase={7} title="Gelişimim" description="İlerlediğin konular ve sıradaki hedefin." className="md:col-span-2" />
      </div>
    </div>
  );
}
