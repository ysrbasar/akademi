'use client';
import { cn } from '@/lib/utils';

/** Parola gücü göstergesi (bilgilendirme amaçlı; asıl doğrulama sunucudadır). */
export function PasswordStrength({ value }: { value: string }) {
  const checks = [value.length >= 10, /[A-Za-zÇĞİÖŞÜçğıöşü]/.test(value) && /\d/.test(value), value.length >= 14 || /[^A-Za-z0-9]/.test(value)];
  const score = value ? checks.filter(Boolean).length : 0;
  const labels = ['', 'Zayıf', 'Orta', 'Güçlü'];
  const colors = ['bg-ink-200', 'bg-danger-600', 'bg-warning-600', 'bg-success-600'];
  return (
    <div aria-live="polite" className="mt-2">
      <div className="flex gap-1.5">
        {[1, 2, 3].map((i) => <span key={i} className={cn('h-1.5 flex-1 rounded-full', score >= i ? colors[score] : 'bg-ink-200')} />)}
      </div>
      <p className="mt-1.5 text-xs text-muted">{score ? `Parola gücü: ${labels[score]}. ` : ''}En az 10 karakter; harf ve rakam içermeli.</p>
    </div>
  );
}
