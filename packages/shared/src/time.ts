/** Veritabanında UTC tutulur; kullanıcıya Europe/Istanbul saat diliminde gösterilir. */
export const APP_TIME_ZONE = 'Europe/Istanbul';

export function formatTrDateTime(date: Date | string, opts: Intl.DateTimeFormatOptions = {}): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('tr-TR', {
    timeZone: APP_TIME_ZONE,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    ...opts,
  }).format(d);
}

export function formatTrDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('tr-TR', { timeZone: APP_TIME_ZONE, day: 'numeric', month: 'long', year: 'numeric' }).format(d);
}

/** Doğum tarihine göre (İstanbul takvim günü ile) yaş hesaplar. */
export function ageOn(birthDate: Date, today: Date = new Date()): number {
  const parts = (d: Date) => {
    const f = new Intl.DateTimeFormat('en-CA', { timeZone: APP_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
    const [y, m, day] = f.split('-').map(Number);
    return { y: y!, m: m!, d: day! };
  };
  const b = parts(birthDate);
  const t = parts(today);
  let age = t.y - b.y;
  if (t.m < b.m || (t.m === b.m && t.d < b.d)) age--;
  return age;
}

export function isMinor(birthDate: Date, today: Date = new Date()): boolean {
  return ageOn(birthDate, today) < 18;
}
