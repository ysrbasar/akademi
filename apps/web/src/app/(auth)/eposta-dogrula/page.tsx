'use client';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { useSession } from '@/hooks/use-session';
import { api, ApiError } from '@/lib/api';

function Verify() {
  const token = useSearchParams().get('token');
  const { user, refetch } = useSession();
  const [state, setState] = useState<'loading' | 'ok' | 'error'>(token ? 'loading' : 'error');
  const [message, setMessage] = useState('Doğrulama bağlantısı eksik.');
  const ran = useRef(false);

  useEffect(() => {
    if (!token || ran.current) return;
    ran.current = true;
    api
      .post('/auth/verify-email', { token })
      .then(() => {
        setState('ok');
        void refetch();
      })
      .catch((err: unknown) => {
        setState('error');
        setMessage(err instanceof ApiError ? err.message : 'Doğrulama yapılamadı.');
      });
  }, [token, refetch]);

  if (state === 'loading') return <EmptyState icon={Loader2} title="E-postanız doğrulanıyor…" description="Bu işlem birkaç saniye sürebilir." />;
  if (state === 'ok') return <EmptyState icon={CheckCircle2} title="E-posta adresiniz doğrulandı" description="Teşekkürler! Hesabınızı kullanmaya devam edebilirsiniz." action={<Button asChild><Link href={user?.homePath ?? '/giris'}>{user ? 'Panelime git' : 'Giriş yap'}</Link></Button>} />;
  return <EmptyState icon={XCircle} title="Doğrulama başarısız" description={`${message} Giriş yaptıktan sonra panelinizden yeni bağlantı isteyebilirsiniz.`} action={<Button asChild variant="outline"><Link href={user?.homePath ?? '/giris'}>Devam et</Link></Button>} />;
}

export default function VerifyEmailPage() {
  return <Suspense><Verify /></Suspense>;
}
