'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useSession } from '@/hooks/use-session';
import { api } from '@/lib/api';
import { TOURS, tourForRoles, type TourKey } from '@/lib/onboarding/tours';
import { TourOverlay } from './tour-overlay';

interface Progress {
  tourKey: TourKey;
  stepIndex: number;
  status: 'not_started' | 'in_progress' | 'completed' | 'skipped';
  completedSteps: number[];
}

interface Ctx {
  tourKey: TourKey | null;
  start: (fromBeginning?: boolean) => void;
  progress: Progress | undefined;
}

const OnboardingContext = createContext<Ctx>({ tourKey: null, start: () => undefined, progress: undefined });
export const useOnboarding = () => useContext(OnboardingContext);

/**
 * Merkezi onboarding motoru. Rolüne uygun turu seçer, ilk girişte kendiliğinden başlatır,
 * her adımı veritabanına kaydeder (kaldığı yerden devam), atla / yeniden başlat destekler.
 */
export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const { user } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const qc = useQueryClient();
  const tourKey = user ? tourForRoles(user.roles) : null;
  const [active, setActive] = useState(false);
  const [step, setStep] = useState(0);

  const progressQ = useQuery({
    queryKey: ['onboarding'],
    queryFn: () => api.get<{ items: Progress[] }>('/onboarding'),
    enabled: !!tourKey,
  });
  const progress = progressQ.data?.items.find((p) => p.tourKey === tourKey);

  const save = useMutation({
    mutationFn: (body: { stepIndex: number; status: Progress['status'] }) => api.put<Progress>(`/onboarding/${tourKey}`, body),
    onSuccess: (p) => qc.setQueryData<{ items: Progress[] }>(['onboarding'], (old) => ({ items: [...(old?.items ?? []).filter((x) => x.tourKey !== p.tourKey), p] })),
  });

  const tour = tourKey ? TOURS[tourKey] : null;

  // İlk girişte (veya yarıda bırakılmışsa) ana panelde kendiliğinden başlat.
  useEffect(() => {
    if (!tour || !progress || active) return;
    if (pathname !== tour.home) return;
    if (progress.status === 'not_started' || progress.status === 'in_progress') {
      setStep(Math.min(progress.stepIndex, tour.steps.length - 1));
      const t = setTimeout(() => setActive(true), 600);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tour, progress?.status, pathname]);

  const start = useCallback(
    (fromBeginning = true) => {
      if (!tour) return;
      const s = fromBeginning ? 0 : (progress?.stepIndex ?? 0);
      setStep(s);
      if (pathname !== tour.home) router.push(tour.home);
      setTimeout(() => setActive(true), pathname !== tour.home ? 700 : 0);
      save.mutate({ stepIndex: s, status: 'in_progress' });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tour, progress?.stepIndex, pathname],
  );

  const go = useCallback(
    (next: number) => {
      setStep(next);
      save.mutate({ stepIndex: next, status: 'in_progress' });
    },
    [save],
  );

  const value = useMemo(() => ({ tourKey, start, progress }), [tourKey, start, progress]);

  return (
    <OnboardingContext.Provider value={value}>
      {children}
      {active && tour && (
        <TourOverlay
          title={tour.title}
          steps={tour.steps}
          index={step}
          onPrev={() => go(Math.max(0, step - 1))}
          onNext={() => go(Math.min(tour.steps.length - 1, step + 1))}
          onSkip={() => {
            setActive(false);
            save.mutate({ stepIndex: step, status: 'skipped' });
          }}
          onPause={() => setActive(false)}
          onFinish={() => {
            setActive(false);
            save.mutate({ stepIndex: tour.steps.length - 1, status: 'completed' });
          }}
        />
      )}
    </OnboardingContext.Provider>
  );
}
