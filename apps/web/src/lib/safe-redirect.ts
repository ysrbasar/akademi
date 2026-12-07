/** Açık yönlendirme (open redirect) saldırısına karşı yalnızca site içi yollara izin verir. */
export function safeNext(next: string | null | undefined, fallback: string): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\') || next.includes('://')) return fallback;
  return next;
}
