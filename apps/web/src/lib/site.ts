export const SITE = {
  name: 'Odak',
  tagline: 'Doğru öğretmeni bul. Güvenle ders al. Gelişimini takip et.',
  description: 'Doğrulanmış öğretmenlerle online LGS ve YKS özel dersleri. Öğretmenleri karşılaştırın, tanışma dersiyle başlayın, çocuğunuzun gelişimini ders ders takip edin.',
  url: process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
};

export const EXAM_LABELS: Record<string, string> = {
  lgs: 'LGS', yks_tyt: 'TYT', yks_ayt: 'AYT', yks_ydt: 'YDT', okul_destek: 'Okul desteği', yabanci_dil: 'Yabancı dil', diger: 'Diğer',
};

export function formatTl(kurus: number | null | undefined) {
  if (kurus == null) return '—';
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(kurus / 100);
}
