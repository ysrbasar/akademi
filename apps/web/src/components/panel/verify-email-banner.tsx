'use client';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { applyApiError } from '@/hooks/use-form-errors';
import { useSession } from '@/hooks/use-session';
import { api } from '@/lib/api';

/** E-postası doğrulanmamış kullanıcılara (öğrenciler hariç) gösterilir. */
export function VerifyEmailBanner() {
  const { user } = useSession();
  const resend = useMutation({
    mutationFn: () => api.post<{ message?: string }>('/auth/resend-verification'),
    onSuccess: (r) => toast.success(r?.message ?? 'Doğrulama bağlantısı e-posta adresinize gönderildi.'),
    onError: (err) => applyApiError(err),
  });
  if (!user || user.emailVerified || !user.email) return null;
  return (
    <Alert
      tone="warning"
      title="E-posta adresinizi doğrulayın"
      action={
        <Button size="sm" variant="outline" loading={resend.isPending} onClick={() => resend.mutate()}>
          Bağlantıyı tekrar gönder
        </Button>
      }
    >
      {user.email} adresine bir doğrulama bağlantısı gönderdik. Doğrulama, ders rezervasyonu ve ödeme gibi işlemler için gereklidir.
    </Alert>
  );
}
