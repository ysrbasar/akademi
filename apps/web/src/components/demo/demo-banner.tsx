'use client';
import { useQueryClient } from '@tanstack/react-query';
import { FlaskConical, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/dialog';
import { DEMO_MODE } from '@/lib/api';

/**
 * Demo sürümünde her sayfanın üstünde görünür: bunun gerçek hizmet olmadığını açıkça söyler
 * ve tarayıcıda tutulan demo verisini sıfırlamayı sağlar.
 */
export function DemoBanner() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  if (!DEMO_MODE) return null;
  return (
    <div role="note" className="relative z-[60] bg-amber-100 text-amber-950 border-b border-amber-300">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-sm">
        <FlaskConical className="size-4 shrink-0" aria-hidden />
        <p className="min-w-0 flex-1">
          <strong>Demo sürümü.</strong> <span className="sm:hidden">Veriler yalnızca bu tarayıcıda; ödeme ve Zoom yok.</span>
          <span className="hidden sm:inline">Sunucu ve veritabanı yok: yaptığınız değişiklikler yalnızca bu tarayıcıda saklanır. E-posta, ödeme, Zoom ve WhatsApp gönderimi yapılmaz.</span>
        </p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-md border border-amber-400 bg-amber-50 px-2.5 py-1 font-semibold hover:bg-white"
        >
          <RotateCcw className="size-3.5" aria-hidden /> <span className="sm:hidden">Sıfırla</span><span className="hidden sm:inline">Demoyu sıfırla</span>
        </button>
      </div>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Demo verileri sıfırlansın mı?"
        description="Bu tarayıcıda yaptığınız tüm değişiklikler silinir, demo hesapları ilk hâline döner ve oturumunuz kapanır."
        confirmLabel="Sıfırla"
        tone="danger"
        onConfirm={() => {
          void import('@/lib/demo/server').then(({ resetDemo }) => {
            resetDemo();
            qc.clear();
            window.location.assign('/');
          });
        }}
      />
    </div>
  );
}
