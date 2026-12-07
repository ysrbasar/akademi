/** Rezervasyon durumları ve izin verilen geçişler. Backend bu tabloya göre doğrular. */
export const BOOKING_STATUSES = [
  'draft',
  'pending_payment',
  'confirmed',
  'rescheduled',
  'cancelled',
  'completed',
  'no_show',
  'refunded',
  'disputed',
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const BOOKING_TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
  draft: ['pending_payment', 'cancelled'],
  pending_payment: ['confirmed', 'cancelled'],
  confirmed: ['rescheduled', 'cancelled', 'completed', 'no_show', 'disputed'],
  rescheduled: ['rescheduled', 'cancelled', 'completed', 'no_show', 'disputed'],
  cancelled: ['refunded'],
  completed: ['disputed'],
  no_show: ['disputed', 'refunded'],
  refunded: [],
  disputed: ['completed', 'refunded'],
};

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return BOOKING_TRANSITIONS[from].includes(to);
}

export function assertTransition(from: BookingStatus, to: BookingStatus): void {
  if (!canTransition(from, to)) {
    throw new Error(`Rezervasyon "${BOOKING_STATUS_LABELS[from]}" durumundan "${BOOKING_STATUS_LABELS[to]}" durumuna geçemez.`);
  }
}

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  draft: 'Taslak',
  pending_payment: 'Ödeme bekleniyor',
  confirmed: 'Onaylandı',
  rescheduled: 'Ertelendi',
  cancelled: 'İptal edildi',
  completed: 'Tamamlandı',
  no_show: 'Katılım olmadı',
  refunded: 'İade edildi',
  disputed: 'İnceleniyor',
};
