import { Prisma } from '../../generated/prisma/client';

export function isUniqueViolation(err: unknown, field?: string): boolean {
  if (!(err instanceof Prisma.PrismaClientKnownRequestError) || err.code !== 'P2002') return false;
  if (!field) return true;
  const target = JSON.stringify(err.meta ?? {});
  return target.includes(field);
}

/** PostgreSQL exclusion constraint (23P01) — ör. çakışan rezervasyon. */
export function isExclusionViolation(err: unknown, constraint?: string): boolean {
  const text = String((err as { message?: string })?.message ?? '') + JSON.stringify((err as { meta?: unknown })?.meta ?? {});
  const is = text.includes('23P01') || text.includes('exclusion constraint') || text.includes('no_overlap');
  return is && (!constraint || text.includes(constraint));
}
