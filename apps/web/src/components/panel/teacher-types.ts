'use client';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface OwnTeacherProfile {
  id: string;
  slug: string;
  displayName: string;
  headline: string | null;
  bio: string | null;
  teachingStyle: string | null;
  experienceYears: number;
  city: string | null;
  district: string | null;
  offersOnline: boolean;
  offersInPerson: boolean;
  hourlyRateKurus: number | null;
  isPublished: boolean;
  subjects: { id: string; slug: string; name: string }[];
  gradeLevels: string[];
  examGoals: string[];
  completeness: { percent: number; missing: string[] };
  verification: { step: string; status: string; note: string | null }[];
  badges: { identityVerified: boolean; educationVerified: boolean; experienceReviewed: boolean };
  stats: { ratingAvg: number | null; ratingCount: number; completedLessons: number; profileViews: number };
}

export const TEACHER_PROFILE_KEY = ['teacher-own-profile'] as const;

export function useOwnTeacherProfile() {
  return useQuery({ queryKey: TEACHER_PROFILE_KEY, queryFn: () => api.get<OwnTeacherProfile>('/teachers/me/profile') });
}

export const VERIFICATION_LABELS: Record<string, { title: string; desc: string; phase?: number }> = {
  email: { title: 'E-posta doğrulama', desc: 'Kayıtta gönderdiğimiz bağlantıyla doğrulanır.' },
  phone: { title: 'Telefon doğrulama', desc: 'SMS/WhatsApp kodu ile doğrulama.', phase: 5 },
  identity: { title: 'Kimlik doğrulama', desc: 'Kimlik belgesi yükleme ve ekip incelemesi.', phase: 2 },
  education: { title: 'Eğitim doğrulama', desc: 'Diploma/öğrenci belgesi yükleme ve inceleme.', phase: 2 },
  additional: { title: 'Ek belgeler', desc: 'Deneyim veya sertifika belgeleri (isteğe bağlı).', phase: 2 },
  admin_approval: { title: 'Yönetici onayı', desc: 'Profil ve belgeler incelendikten sonra yayın onayı.', phase: 2 },
};

export const VERIFICATION_STATUS: Record<string, { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' | 'info' }> = {
  approved: { label: 'Onaylandı', tone: 'success' },
  in_review: { label: 'İncelemede', tone: 'info' },
  pending: { label: 'Bekliyor', tone: 'warning' },
  rejected: { label: 'Reddedildi', tone: 'danger' },
  needs_changes: { label: 'Düzeltme istendi', tone: 'warning' },
  not_started: { label: 'Başlamadı', tone: 'neutral' },
};
