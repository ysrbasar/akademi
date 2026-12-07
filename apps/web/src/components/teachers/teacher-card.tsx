import { BadgeCheck, GraduationCap, MapPin, MonitorPlay, ShieldCheck, Star, Users } from 'lucide-react';
import Link from 'next/link';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { EXAM_LABELS, formatTl } from '@/lib/site';
import type { TeacherCard as T } from '@/lib/types';
import { cn } from '@/lib/utils';

export function Rating({ value, count, className }: { value: number | null; count: number; className?: string }) {
  if (value === null || count === 0) return <span className={cn('text-sm text-muted', className)}>Henüz değerlendirme yok</span>;
  return (
    <span className={cn('inline-flex items-center gap-1 text-sm', className)} aria-label={`5 üzerinden ${value.toLocaleString('tr-TR')} puan, ${count} değerlendirme`}>
      <Star className="size-4 fill-accent-400 text-accent-400" aria-hidden />
      <span className="font-bold text-ink-900">{value.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}</span>
      <span className="text-muted">({count})</span>
    </span>
  );
}

export function VerificationBadges({ badges, compact }: { badges: T['badges']; compact?: boolean }) {
  const items = [
    badges.identityVerified && { icon: ShieldCheck, label: 'Kimliği doğrulandı' },
    badges.educationVerified && { icon: GraduationCap, label: 'Eğitimi doğrulandı' },
    badges.experienceReviewed && { icon: BadgeCheck, label: 'Deneyimi incelendi' },
  ].filter(Boolean) as { icon: typeof ShieldCheck; label: string }[];
  if (items.length === 0) return <Badge tone="neutral">Doğrulama sürüyor</Badge>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map(({ icon: Icon, label }) => (
        <Badge key={label} tone="success" title={label}>
          <Icon aria-hidden />
          {compact ? label.split(' ')[0] : label}
        </Badge>
      ))}
    </div>
  );
}

export function TeacherCard({ teacher, className }: { teacher: T; className?: string }) {
  const t = teacher;
  return (
    <article className={cn('group relative flex flex-col rounded-xl border border-border bg-surface p-5 shadow-[var(--shadow-card)] transition-shadow hover:shadow-[var(--shadow-raised)]', className)}>
      <div className="flex items-start gap-4">
        <Avatar text={t.initials} size="lg" color={['indigo', 'teal', 'amber', 'violet', 'sky', 'rose'][t.displayName.length % 6]} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="truncate text-base font-bold text-ink-900">
              <Link href={`/ogretmen/${t.slug}`} className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none">
                {t.displayName}
              </Link>
            </h3>
            {t.badges.platformTeacher && <BadgeCheck className="size-4 shrink-0 text-brand-600" aria-label="Platform öğretmeni" />}
          </div>
          <p className="mt-0.5 line-clamp-2 text-sm text-ink-600">{t.headline}</p>
          <Rating value={t.rating} count={t.ratingCount} className="mt-1.5" />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {t.subjects.slice(0, 3).map((s) => (
          <Badge key={s.slug} tone="brand">
            {s.name}
          </Badge>
        ))}
        {t.examGoals.slice(0, 2).map((e) => (
          <Badge key={e} tone="neutral">
            {EXAM_LABELS[e] ?? e}
          </Badge>
        ))}
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-[13px] text-ink-600">
        <div className="flex items-center gap-1.5">
          <Users className="size-4 text-ink-400" aria-hidden />
          <dt className="sr-only">Deneyim</dt>
          <dd>{t.experienceYears} yıl deneyim</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <MonitorPlay className="size-4 text-ink-400" aria-hidden />
          <dt className="sr-only">Ders şekli</dt>
          <dd>{[t.offersOnline && 'Online', t.offersInPerson && 'Yüz yüze'].filter(Boolean).join(' · ')}</dd>
        </div>
        {t.educationSummary && (
          <div className="col-span-2 flex items-center gap-1.5">
            <GraduationCap className="size-4 shrink-0 text-ink-400" aria-hidden />
            <dt className="sr-only">Eğitim</dt>
            <dd className="truncate">{t.educationSummary}</dd>
          </div>
        )}
        {t.city && (
          <div className="col-span-2 flex items-center gap-1.5">
            <MapPin className="size-4 text-ink-400" aria-hidden />
            <dt className="sr-only">Şehir</dt>
            <dd>{[t.district, t.city].filter(Boolean).join(', ')}</dd>
          </div>
        )}
      </dl>

      <div className="mt-4">
        <VerificationBadges badges={t.badges} compact />
      </div>

      <div className="mt-5 flex items-end justify-between border-t border-ink-100 pt-4">
        <div>
          <p className="text-lg font-extrabold text-ink-900">
            {formatTl(t.hourlyRateKurus)}
            <span className="text-sm font-medium text-muted"> / saat</span>
          </p>
          {t.freeTrial && <p className="text-xs font-semibold text-success-700">Ücretsiz tanışma dersi</p>}
        </div>
        <span className="relative z-10 rounded-md bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700 transition-colors group-hover:bg-brand-600 group-hover:text-white">Profili incele</span>
      </div>
    </article>
  );
}
