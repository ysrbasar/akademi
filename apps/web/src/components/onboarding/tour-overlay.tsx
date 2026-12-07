'use client';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import type { TourStep } from '@/lib/onboarding/tours';
import { cn } from '@/lib/utils';

interface Props {
  title: string;
  steps: TourStep[];
  index: number;
  onPrev: () => void;
  onNext: () => void;
  onSkip: () => void;
  onPause: () => void;
  onFinish: () => void;
}

type Rect = { top: number; left: number; width: number; height: number };
const PAD = 8;
const CARD_W = 360;

function findTarget(target?: string): HTMLElement | null {
  if (!target) return null;
  const all = Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`));
  // Görünür olan ilk öğe (mobilde gizlenen masaüstü öğeleri atlanır).
  return all.find((el) => el.offsetParent !== null && el.getBoundingClientRect().width > 0) ?? null;
}

/**
 * Öğretici katmanı: hedef öğeyi vurgular (spotlight) ve yanında açıklama kartı gösterir.
 * Mobilde kart alttan açılan sayfa olarak gösterilir. Klavye: ← → ile gezinme, Esc ile duraklatma.
 */
export function TourOverlay({ title, steps, index, onPrev, onNext, onSkip, onPause, onFinish }: Props) {
  const step = steps[index]!;
  const isLast = index === steps.length - 1;
  const [rect, setRect] = useState<Rect | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const [cardH, setCardH] = useState(0);

  const measure = useCallback(() => {
    setIsMobile(window.innerWidth < 640);
    const el = findTarget(step.target);
    if (!el) return setRect(null);
    const r = el.getBoundingClientRect();
    setRect({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 });
  }, [step.target]);

  useLayoutEffect(() => {
    const el = findTarget(step.target);
    if (el) {
      el.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      const t = setTimeout(measure, 350);
      measure();
      return () => clearTimeout(t);
    }
    measure();
  }, [step.target, measure]);

  useEffect(() => {
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [measure]);

  useEffect(() => {
    cardRef.current?.focus();
  }, [index]);

  // Kartın yüksekliği adımdaki metne göre değişir; konum hesabı için ölçülür.
  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setCardH(el.offsetHeight));
    ro.observe(el);
    setCardH(el.offsetHeight);
    return () => ro.disconnect();
  }, [index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onPause();
      if (e.key === 'ArrowRight') (isLast ? onFinish : onNext)();
      if (e.key === 'ArrowLeft' && index > 0) onPrev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, isLast, onFinish, onNext, onPause, onPrev]);

  // Kart konumu (masaüstü): kartın gerçek yüksekliği ölçülür; hedefi örtmeyen ilk konum seçilir
  // (alt → üst → sağ → sol). Hiçbiri sığmazsa ekranın sağ alt köşesine yerleşir.
  let cardStyle: React.CSSProperties = {};
  if (!isMobile && rect) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const h = cardH || 260;
    const M = 12;
    const clampTop = (t: number) => Math.min(Math.max(M, t), Math.max(M, vh - h - M));
    const clampLeft = (l: number) => Math.min(Math.max(M, l), Math.max(M, vw - CARD_W - M));
    const bottom = rect.top + rect.height;
    const right = rect.left + rect.width;
    if (bottom + M + h <= vh - M) cardStyle = { top: bottom + M, left: clampLeft(rect.left) };
    else if (rect.top - M - h >= M) cardStyle = { top: rect.top - M - h, left: clampLeft(rect.left) };
    else if (right + M + CARD_W <= vw - M) cardStyle = { top: clampTop(rect.top), left: right + M };
    else if (rect.left - M - CARD_W >= M) cardStyle = { top: clampTop(rect.top), left: rect.left - M - CARD_W };
    else cardStyle = { top: vh - h - M, left: vw - CARD_W - M };
    cardStyle.width = CARD_W;
  }

  return (
    <div className="fixed inset-0 z-[60]" role="presentation">
      {/* Karartma + spotlight */}
      {rect ? (
        <div
          aria-hidden
          className="pointer-events-none fixed rounded-xl ring-2 ring-brand-400 transition-all duration-200"
          style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height, boxShadow: '0 0 0 9999px rgb(21 24 50 / 0.55)' }}
        />
      ) : (
        <div aria-hidden className="fixed inset-0 bg-ink-900/55" />
      )}
      <div className="fixed inset-0" onClick={onPause} aria-hidden />

      <div
        ref={cardRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tur-baslik"
        aria-describedby="tur-metin"
        className={cn(
          'fixed z-[61] bg-surface shadow-[var(--shadow-raised)] outline-none animate-slide-up',
          isMobile ? 'inset-x-0 bottom-0 rounded-t-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]' : 'rounded-2xl p-5',
          !isMobile && !rect && 'left-1/2 top-1/2 w-[420px] -translate-x-1/2 -translate-y-1/2',
        )}
        style={cardStyle}
      >
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs font-semibold text-brand-600">
            {title} · {index + 1}/{steps.length}
          </p>
          <button type="button" onClick={onSkip} className="-mr-1 -mt-1 rounded-md p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700" aria-label="Turu atla">
            <X className="size-4" />
          </button>
        </div>
        <h2 id="tur-baslik" className="mt-1.5 text-lg font-bold">{step.title}</h2>
        <p id="tur-metin" aria-live="polite" className="mt-1.5 text-sm leading-relaxed text-ink-600">{step.body}</p>
        <div className="mt-4 flex gap-1" aria-hidden>
          {steps.map((_, i) => (
            <span key={i} className={cn('h-1.5 flex-1 rounded-full', i <= index ? 'bg-brand-500' : 'bg-ink-100')} />
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={onSkip}>Atla</Button>
          <div className="flex gap-2">
            {index > 0 && (
              <Button variant="outline" size="sm" onClick={onPrev}>
                <ArrowLeft /> Geri
              </Button>
            )}
            {isLast ? (
              <Button size="sm" onClick={onFinish}><Check /> Bitir</Button>
            ) : (
              <Button size="sm" onClick={onNext}>İleri <ArrowRight /></Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
