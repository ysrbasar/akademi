/**
 * Türkiye cep telefonu numaralarını E.164 biçimine (+905XXXXXXXXX) dönüştürür.
 * Geçersizse null döner.
 */
export function normalizeTrMobile(input: string): string | null {
  const digits = input.replace(/[^\d+]/g, '');
  let national: string;
  if (digits.startsWith('+90')) national = digits.slice(3);
  else if (digits.startsWith('0090')) national = digits.slice(4);
  else if (digits.startsWith('90') && digits.length === 12) national = digits.slice(2);
  else if (digits.startsWith('0')) national = digits.slice(1);
  else national = digits;
  if (!/^5\d{9}$/.test(national)) return null;
  return `+90${national}`;
}

/** Loglarda ve ekranlarda telefonu maskeler: +90 5** *** ** 67 */
export function maskPhone(e164: string): string {
  if (e164.length < 4) return '***';
  return `${e164.slice(0, 4)}** *** ** ${e164.slice(-2)}`;
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  return `${local.slice(0, 1)}***@${domain}`;
}
