'use client';
import { useEffect, useState } from 'react';
import { DemoOnly } from '@/components/demo/demo-only';
import { ProgressView } from '@/components/demo/progress-view';
import { useStudents } from '@/components/panel/student-dialogs';
import { Select } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';

export default function ParentProgressPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Veli paneli" title="Gelişim karnesi" description="Öğretmenin onayladığı ders özetleri, işlenen konular ve ödevler. Onaylanmamış taslaklar burada görünmez." />
      <DemoOnly phase={7} title="Gelişim karnesi">
        <Progress />
      </DemoOnly>
    </div>
  );
}

function Progress() {
  const students = useStudents();
  const [studentId, setStudentId] = useState('');
  useEffect(() => {
    if (!studentId && students.data?.items[0]) setStudentId(students.data.items[0].id);
  }, [students.data, studentId]);
  return (
    <div className="space-y-4">
      <Select aria-label="Öğrenci" className="sm:w-64" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
        {students.data?.items.map((s) => <option key={s.id} value={s.id}>{s.firstName} {s.lastName ?? ''}</option>)}
      </Select>
      {studentId && <ProgressView studentId={studentId} canToggle />}
    </div>
  );
}
