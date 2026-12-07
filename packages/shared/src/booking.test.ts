import { describe, expect, it } from 'vitest';
import { assertTransition, BOOKING_STATUSES, canTransition } from './booking';

describe('rezervasyon durum makinesi', () => {
  it('ödeme olmadan onaylanamaz', () => {
    expect(canTransition('draft', 'confirmed')).toBe(false);
    expect(canTransition('pending_payment', 'confirmed')).toBe(true);
  });
  it('iade edilmiş rezervasyon son durumdur', () => {
    for (const s of BOOKING_STATUSES) expect(canTransition('refunded', s)).toBe(false);
  });
  it('geçersiz geçişte anlaşılır Türkçe hata verir', () => {
    expect(() => assertTransition('completed', 'confirmed')).toThrow(/Tamamlandı/);
  });
});
