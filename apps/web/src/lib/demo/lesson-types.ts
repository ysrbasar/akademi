/** Demo ders alanının istemci/sunucu ortak tipleri (yalnızca tip; çalışma zamanı kodu yok). */
import type { BookingStatus } from '@odak/shared';

export interface Homework {
  id: string;
  title: string;
  dueAt: string;
  done: boolean;
}
export interface LessonSummary {
  topics: string[];
  notes: string;
  homework: Homework[];
  status: 'draft' | 'approved';
  approvedAt: string | null;
  aiAssisted: boolean;
}
export interface Booking {
  id: string;
  teacherUserId: string;
  teacherProfileId: string;
  teacherName: string;
  teacherSlug: string;
  studentId: string;
  studentName: string;
  studentGrade: string;
  parentUserId: string;
  parentName: string;
  subject: { slug: string; name: string };
  startAt: string;
  durationMin: number;
  isTrial: boolean;
  /** draft = tanışma dersi, öğretmen onayı bekliyor. */
  status: BookingStatus;
  priceKurus: number;
  topic: string | null;
  createdAt: string;
  cancelReason: string | null;
  summary: LessonSummary | null;
  review: { rating: number; comment: string } | null;
  paymentId: string | null;
}
export interface Payment {
  id: string;
  bookingId: string;
  parentUserId: string;
  teacherUserId: string;
  description: string;
  amountKurus: number;
  platformCommissionKurus: number;
  providerFeeKurus: number;
  teacherNetKurus: number;
  rateBps: number;
  lessonNumber: number;
  status: 'paid' | 'refunded';
  createdAt: string;
  refundedAt: string | null;
}
export interface ChatMessage {
  id: string;
  userId: string;
  name: string;
  text: string;
  at: string;
}
export interface TeacherDocument {
  id: string;
  kind: 'identity' | 'diploma' | 'certificate';
  fileName: string;
  sizeBytes: number;
  status: 'in_review' | 'approved' | 'rejected';
  note: string | null;
  uploadedAt: string;
}
export type Availability = Record<string, [number, number][]>; // "1".."7" (Pzt..Paz) → [başlangıç, bitiş) saat
export interface Application {
  teacherUserId: string;
  name: string;
  email: string;
  headline: string;
  subjects: string[];
  appliedAt: string;
  documents: TeacherDocument[];
  status: 'in_review' | 'approved' | 'rejected';
  decisionReason: string | null;
}
export const BOOKING_LABELS: Partial<Record<BookingStatus, string>> = {
  draft: 'Öğretmen onayı bekliyor',
  pending_payment: 'Ödeme bekleniyor',
  confirmed: 'Onaylandı',
  completed: 'Tamamlandı',
  cancelled: 'İptal edildi',
  refunded: 'İade edildi',
  no_show: 'Katılım olmadı',
};
export const BOOKING_TONES: Partial<Record<BookingStatus, 'success' | 'warning' | 'danger' | 'neutral' | 'brand'>> = {
  draft: 'warning',
  pending_payment: 'warning',
  confirmed: 'brand',
  completed: 'success',
  cancelled: 'neutral',
  refunded: 'neutral',
};
