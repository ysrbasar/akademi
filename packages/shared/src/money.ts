/**
 * Tüm tutarlar kuruş cinsinden tamsayı (integer) olarak tutulur.
 * Kayan nokta (float) ile para hesabı yapılmaz.
 */
export type Kurus = number;

export function assertKurus(value: number): asserts value is Kurus {
  if (!Number.isSafeInteger(value)) throw new Error('Tutar kuruş cinsinden tamsayı olmalıdır.');
}

export function tlToKurus(tl: number | string): Kurus {
  const text = typeof tl === 'number' ? tl.toFixed(2) : tl.trim().replace(/\./g, '').replace(',', '.');
  if (!/^-?\d+(\.\d{1,2})?$/.test(text)) throw new Error('Geçersiz tutar.');
  const [whole, frac = ''] = text.split('.');
  const sign = whole!.startsWith('-') ? -1 : 1;
  const kurus = Math.abs(Number(whole)) * 100 + Number(frac.padEnd(2, '0'));
  return sign * kurus;
}

const formatter = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', minimumFractionDigits: 0, maximumFractionDigits: 2 });

export function formatKurus(kurus: Kurus): string {
  assertKurus(kurus);
  return formatter.format(kurus / 100);
}

/**
 * Basis point (1 bp = %0,01) ile oran uygular. Yuvarlama: yarım kuruşlar yukarı (half-up),
 * böylece aynı girdiler her yerde aynı sonucu üretir.
 */
export function applyBps(amount: Kurus, bps: number): Kurus {
  assertKurus(amount);
  if (!Number.isInteger(bps) || bps < 0 || bps > 10_000) throw new Error('Oran 0–10000 bp aralığında olmalıdır.');
  return Math.floor((amount * bps + 5_000) / 10_000);
}
