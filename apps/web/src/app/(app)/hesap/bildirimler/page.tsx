'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PhaseBadge } from '@/components/ui/coming-soon';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { applyApiError } from '@/hooks/use-form-errors';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

interface Prefs {
  notifyEmail: boolean;
  notifyWhatsapp: boolean;
  notifySms: boolean;
}
interface Consent {
  type: string;
  granted: boolean;
  version: string;
  updatedAt: string;
}

function Switch({ checked, onChange, disabled, label, id }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; label: string; id: string }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn('relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50', checked ? 'bg-brand-600' : 'bg-ink-200')}
    >
      <span className={cn('inline-block size-5 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-[22px]' : 'translate-x-0.5')} />
    </button>
  );
}

function Row({ id, title, desc, children, extra }: { id: string; title: string; desc: string; children: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-4">
      <div>
        <label htmlFor={id} className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink-900">
          {title} {extra}
        </label>
        <p className="mt-0.5 text-[13px] text-muted">{desc}</p>
      </div>
      {children}
    </div>
  );
}

const CONSENTS: { type: string; title: string; desc: string; phase?: number }[] = [
  { type: 'whatsapp_transactional', title: 'WhatsApp ile işlem bildirimleri', desc: 'Ders hatırlatmaları, rezervasyon ve ödeme bildirimleri. Yalnızca resmi WhatsApp Business altyapısıyla gönderilir.', phase: 5 },
  { type: 'whatsapp_marketing', title: 'WhatsApp ile kampanya mesajları', desc: 'Kampanya ve duyurular. İstediğiniz zaman kapatabilirsiniz.', phase: 5 },
  { type: 'marketing_email', title: 'E-posta ile kampanya ve duyurular', desc: 'Yeni özellikler ve kampanyalar hakkında e-posta.' },
  { type: 'ai_processing', title: 'Yapay zekâ destekli ders özetleri', desc: 'Öğretmenin ders notlarından yapay zekâ ile özet taslağı hazırlanması. Özetler öğretmen onayı olmadan gönderilmez.', phase: 7 },
];

export default function NotificationsPage() {
  const qc = useQueryClient();
  const prefs = useQuery({ queryKey: ['prefs'], queryFn: () => api.get<Prefs>('/users/me/preferences') });
  const consents = useQuery({ queryKey: ['consents'], queryFn: () => api.get<{ items: Consent[] }>('/users/me/consents') });

  const savePrefs = useMutation({
    mutationFn: (p: Prefs) => api.put<Prefs>('/users/me/preferences', p),
    onSuccess: (p) => {
      qc.setQueryData(['prefs'], p);
      toast.success('Bildirim tercihleriniz kaydedildi.');
    },
    onError: (err) => applyApiError(err),
  });
  const saveConsent = useMutation({
    mutationFn: (b: { type: string; granted: boolean }) => api.post<{ items: Consent[] }>('/users/me/consents', b),
    onSuccess: (r, b) => {
      qc.setQueryData(['consents'], r);
      toast.success(b.granted ? 'İzniniz kaydedildi.' : 'İzniniz geri alındı.');
    },
    onError: (err) => applyApiError(err),
  });

  const granted = (type: string) => consents.data?.items.find((c) => c.type === type)?.granted ?? false;

  return (
    <div className="space-y-6">
      <PageHeader title="Bildirimler ve izinler" description="Hangi kanaldan bildirim alacağınızı ve verdiğiniz izinleri buradan yönetirsiniz. Her değişiklik tarih ve sürüm bilgisiyle kayıt altına alınır." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card data-tour="notifications">
          <CardHeader>
            <div>
              <CardTitle>Bildirim kanalları</CardTitle>
              <CardDescription>Güvenlik bildirimleri (parola sıfırlama gibi) her zaman e-posta ile gönderilir.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-ink-100 pt-2 sm:pt-2">
            {prefs.isLoading || !prefs.data ? (
              <Skeleton className="h-32" />
            ) : (
              <>
                <Row id="p-email" title="E-posta" desc="Rezervasyon, ders ve ödeme bildirimleri.">
                  <Switch id="p-email" label="E-posta bildirimleri" checked={prefs.data.notifyEmail} disabled={savePrefs.isPending} onChange={(v) => savePrefs.mutate({ ...prefs.data!, notifyEmail: v })} />
                </Row>
                <Row id="p-wa" title="WhatsApp" desc="Telefon numarası ve WhatsApp izni gerekir." extra={<PhaseBadge phase={5} />}>
                  <Switch id="p-wa" label="WhatsApp bildirimleri" checked={prefs.data.notifyWhatsapp} disabled={savePrefs.isPending} onChange={(v) => savePrefs.mutate({ ...prefs.data!, notifyWhatsapp: v })} />
                </Row>
                <Row id="p-sms" title="SMS" desc="Yalnızca kritik hatırlatmalar için." extra={<PhaseBadge phase={5} />}>
                  <Switch id="p-sms" label="SMS bildirimleri" checked={prefs.data.notifySms} disabled={savePrefs.isPending} onChange={(v) => savePrefs.mutate({ ...prefs.data!, notifySms: v })} />
                </Row>
              </>
            )}
            <Alert tone="info" className="mt-2">
              WhatsApp ve SMS gönderimi henüz etkin değil; tercihiniz kaydedilir ve entegrasyon açıldığında uygulanır.
            </Alert>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>İzinlerim (KVKK)</CardTitle>
              <CardDescription>Ticari ileti ve isteğe bağlı veri işleme izinleri. İstediğiniz zaman geri alabilirsiniz.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-ink-100 pt-2 sm:pt-2">
            {consents.isLoading ? (
              <Skeleton className="h-40" />
            ) : (
              CONSENTS.map((c) => (
                <Row key={c.type} id={`c-${c.type}`} title={c.title} desc={c.desc} extra={c.phase ? <PhaseBadge phase={c.phase} /> : undefined}>
                  <Switch id={`c-${c.type}`} label={c.title} checked={granted(c.type)} disabled={saveConsent.isPending} onChange={(v) => saveConsent.mutate({ type: c.type, granted: v })} />
                </Row>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
