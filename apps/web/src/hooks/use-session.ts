'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { api, ApiError } from '@/lib/api';
import type { SessionUser } from '@/lib/types';

export const SESSION_KEY = ['session'] as const;

/** Oturum bilgisi. Giriş yapılmamışsa `user` null olur (hata fırlatmaz). */
export function useSession() {
  const q = useQuery({
    queryKey: SESSION_KEY,
    queryFn: async () => {
      try {
        return (await api.get<{ user: SessionUser }>('/auth/me')).user;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },
    staleTime: 60_000,
  });
  return { user: q.data ?? null, isLoading: q.isLoading, error: q.error, refetch: q.refetch };
}

export function useSetSession() {
  const qc = useQueryClient();
  return useCallback((user: SessionUser | null) => qc.setQueryData(SESSION_KEY, user), [qc]);
}

export function useLogout() {
  const qc = useQueryClient();
  const router = useRouter();
  return useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      qc.clear();
      router.replace('/giris?cikis=1');
    }
  }, [qc, router]);
}
