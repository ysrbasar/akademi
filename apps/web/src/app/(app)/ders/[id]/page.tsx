'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CircleDot, Clock, MessageSquare, Mic, MicOff, NotebookPen, PhoneOff, Send, Star, Video, VideoOff } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { DemoNote, DemoOnly } from '@/components/demo/demo-only';
import { joinState, money, StatusBadge, when, type BookingView } from '@/components/demo/lessons';
import { Alert } from '@/components/ui/alert';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { applyApiError } from '@/hooks/use-form-errors';
import { useSession } from '@/hooks/use-session';
import { api, ApiError } from '@/lib/api';
import type { ChatMessage } from '@/lib/demo/lesson-types';
import { cn, initials } from '@/lib/utils';

export default function LessonPage() {
  return (
    <DemoOnly phase={4} title="Ders odası">
      <Lesson />
    </DemoOnly>
  );
}

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
function dur(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h ? `${h} sa ${m} dk` : `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function Lesson() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const key = ['demo-booking', id];
  const q = useQuery({ queryKey: key, queryFn: () => api.get<BookingView>(`/demo/bookings/${id}`), retry: false });
  const [inCall, setInCall] = useState(false);
  const set = (b: BookingView) => {
    qc.setQueryData(key, b);
    void qc.invalidateQueries({ queryKey: ['demo-bookings'] });
  };

  if (q.isLoading) return <Skeleton className="h-96" />;
  if (q.error)
    return <Alert tone="danger">{q.error instanceof ApiError ? q.error.message : 'Ders yüklenemedi.'}</Alert>;
  const b = q.data!;
  if (inCall && b.status === 'confirmed') return <CallRoom b={b} onLeave={() => setInCall(false)} onUpdate={set} />;
  return <LessonDetail b={b} onJoin={() => setInCall(true)} onUpdate={set} />;
}

function LessonDetail({ b, onJoin, onUpdate }: { b: BookingView; onJoin: () => void; onUpdate: (b: BookingView) => void }) {
  const now = useNow();
  const r = b.viewerRole;
  const join = joinState(b, now);
  const start = new Date(b.startAt).getTime();
  const [cancelOpen, setCancelOpen] = useState(false);
  const approve = useMutation({ mutationFn: () => api.post<BookingView>(`/demo/bookings/${b.id}/approve`), onSuccess: onUpdate, onError: (e) => applyApiError(e) });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">{b.isTrial ? 'Tanışma dersi' : 'Online ders'}</p>
          <h1 className="mt-1 text-2xl font-extrabold sm:text-[28px]">{b.subject.name}</h1>
          <p className="mt-1 text-muted">{when(b.startAt)} · {b.durationMin} dk</p>
        </div>
        <div className="shrink-0"><StatusBadge b={b} /></div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          {b.status === 'confirmed' && (
            <Card className="border-brand-200 bg-brand-50/40">
              <CardContent className="flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center">
                <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-600 text-white"><Video className="size-7" /></span>
                <div className="flex-1">
                  {join === 'open' ? (
                    <p className="text-lg font-bold">Ders odası açık</p>
                  ) : join === 'early' ? (
                    <p className="text-lg font-bold">Derse {dur(start - now)} kaldı</p>
                  ) : (
                    <p className="text-lg font-bold">Ders süresi doldu</p>
                  )}
                  <p className="text-sm text-muted">Ders odası, başlangıçtan 15 dakika önce açılır. Kayıt varsayılan olarak kapalıdır.</p>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Button size="lg" onClick={onJoin}><Video /> {join === 'open' ? 'Derse katıl' : 'Ders odasını aç'}</Button>
                  {join !== 'open' && <span className="text-center text-xs text-muted">Demo: saati beklemeden açabilirsiniz</span>}
                </div>
              </CardContent>
            </Card>
          )}

          {b.status === 'draft' && r === 'teacher' && (
            <Card>
              <CardHeader><CardTitle>Tanışma dersi talebi</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-ink-700">{b.parentName}, {b.studentName} ({b.studentGrade}) için 20 dakikalık ücretsiz tanışma dersi istiyor.</p>
                <div className="flex flex-wrap gap-2">
                  <Button loading={approve.isPending} onClick={() => approve.mutate()}>Onayla</Button>
                  <DeclineButton b={b} onUpdate={onUpdate} />
                </div>
              </CardContent>
            </Card>
          )}
          {b.status === 'draft' && r !== 'teacher' && <Alert tone="info">Öğretmen talebi onayladığında ders kesinleşir ve size bildirim gelir.</Alert>}
          {b.status === 'cancelled' && b.cancelReason && <Alert tone="warning" title="Ders iptal edildi">{b.cancelReason}</Alert>}

          {b.status === 'completed' && <SummaryCard b={b} onUpdate={onUpdate} />}
          {b.status === 'completed' && r === 'parent' && <ReviewCard b={b} onUpdate={onUpdate} />}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Katılımcılar</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center gap-3"><Avatar text={initials(...(b.teacherName.split(' ') as [string, string]))} /><div><p className="font-semibold">{b.teacherName}</p><p className="text-muted">Öğretmen</p></div></div>
              <div className="flex items-center gap-3"><Avatar color="emerald" text={initials(...(b.studentName.split(' ') as [string, string]))} /><div><p className="font-semibold">{b.studentName}</p><p className="text-muted">Öğrenci · {b.studentGrade}</p></div></div>
              {b.topic && <p className="rounded-lg bg-ink-50 p-3"><span className="font-semibold">Konu:</span> {b.topic}</p>}
            </CardContent>
          </Card>
          {(b.payment || b.teacherEarning) && (
            <Card>
              <CardHeader><CardTitle>Ücret</CardTitle></CardHeader>
              <CardContent className="text-sm">
                {b.payment && <p>{money(b.payment.amountKurus)} · {b.payment.status === 'refunded' ? 'İade edildi' : 'Ödendi (demo)'}</p>}
                {b.teacherEarning && <p>Net kazancınız: <strong>{money(b.teacherEarning.netKurus)}</strong></p>}
              </CardContent>
            </Card>
          )}
          {['draft', 'pending_payment', 'confirmed'].includes(b.status) && (r === 'parent' || r === 'teacher') && (
            <Button variant="outline" className="w-full" onClick={() => setCancelOpen(true)}>Dersi iptal et</Button>
          )}
          <Button asChild variant="ghost" className="w-full">
            <Link href={r === 'teacher' ? '/panel/ogretmen/rezervasyonlar' : r === 'student' ? '/panel/ogrenci/program' : r === 'parent' ? '/panel/veli/dersler' : '/yonetim/rezervasyonlar'}>Tüm dersler</Link>
          </Button>
        </div>
      </div>
      <CancelDialog b={b} open={cancelOpen} onOpenChange={setCancelOpen} onUpdate={onUpdate} />
    </div>
  );
}

function DeclineButton({ b, onUpdate }: { b: BookingView; onUpdate: (b: BookingView) => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const m = useMutation({ mutationFn: () => api.post<BookingView>(`/demo/bookings/${b.id}/decline`, { reason }), onSuccess: (x) => { setOpen(false); onUpdate(x); }, onError: (e) => applyApiError(e) });
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>Uygun değilim</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Talebi geri çevir" description="Veliye kısa bir açıklama iletilir.">
          <Field label="Açıklama" htmlFor="decline-reason"><Textarea id="decline-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ör. Bu hafta doluyum, gelecek hafta için tekrar talep edebilirsiniz." /></Field>
          <div className="mt-4 flex justify-end gap-2"><Button variant="outline" onClick={() => setOpen(false)}>Vazgeç</Button><Button loading={m.isPending} onClick={() => m.mutate()}>Gönder</Button></div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function CancelDialog({ b, open, onOpenChange, onUpdate }: { b: BookingView; open: boolean; onOpenChange: (o: boolean) => void; onUpdate: (b: BookingView) => void }) {
  const [reason, setReason] = useState('');
  const m = useMutation({ mutationFn: () => api.post<BookingView>(`/demo/bookings/${b.id}/cancel`, { reason }), onSuccess: (x) => { onOpenChange(false); onUpdate(x); }, onError: (e) => applyApiError(e) });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Dersi iptal et" description={b.payment ? 'Dersten 24 saat öncesine kadar yapılan iptallerde ödeme tamamen iade edilir.' : undefined}>
        <Field label="İptal nedeni" htmlFor="cancel-reason"><Textarea id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <div className="mt-4 flex justify-end gap-2"><Button variant="outline" onClick={() => onOpenChange(false)}>Vazgeç</Button><Button variant="danger" loading={m.isPending} onClick={() => m.mutate()}>İptal et</Button></div>
      </DialogContent>
    </Dialog>
  );
}

function SummaryCard({ b, onUpdate }: { b: BookingView; onUpdate: (b: BookingView) => void }) {
  const r = b.viewerRole;
  const toggle = useMutation({
    mutationFn: (v: { hwId: string; done: boolean }) => api.post<BookingView>(`/demo/bookings/${b.id}/homework/${v.hwId}`, { done: v.done }),
    onSuccess: onUpdate,
    onError: (e) => applyApiError(e),
  });
  if (!b.summary)
    return (
      <Card>
        <CardHeader><CardTitle><NotebookPen className="mr-2 inline size-5" />Ders özeti</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted">
          {r === 'teacher' ? (
            <div className="space-y-3"><p>Bu ders için henüz özet yazmadınız.</p><Button asChild><Link href={`/panel/ogretmen/ozetler?ders=${b.id}`}>Özet yaz</Link></Button></div>
          ) : (
            'Öğretmen ders özetini onayladığında burada görünecek.'
          )}
        </CardContent>
      </Card>
    );
  const s = b.summary;
  return (
    <Card>
      <CardHeader>
        <CardTitle><NotebookPen className="mr-2 inline size-5" />Ders özeti</CardTitle>
        <div className="flex gap-2">
          {s.aiAssisted && <Badge tone="accent" title="Taslak yapay zekâ ile hazırlandı, öğretmen düzenleyip onayladı.">Yapay zekâ destekli · öğretmen onaylı</Badge>}
          {s.status === 'draft' && <Badge tone="warning">Taslak · veliye gönderilmedi</Badge>}
        </div>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div className="flex flex-wrap gap-1.5">{s.topics.map((t) => <Badge key={t} tone="brand">{t}</Badge>)}</div>
        <p className="whitespace-pre-line text-ink-800">{s.notes}</p>
        {s.homework.length > 0 && (
          <div>
            <h3 className="mb-2 font-bold">Ödevler</h3>
            <ul className="space-y-2">
              {s.homework.map((h) => (
                <li key={h.id} className="flex items-start gap-3 rounded-lg border border-ink-100 p-3">
                  {r === 'student' || r === 'parent' ? (
                    <Checkbox id={`hw-${h.id}`} checked={h.done} onCheckedChange={(v) => toggle.mutate({ hwId: h.id, done: v === true })} />
                  ) : (
                    <CircleDot className={cn('mt-0.5 size-4', h.done ? 'text-success-600' : 'text-ink-300')} />
                  )}
                  <label htmlFor={`hw-${h.id}`} className="flex-1">
                    <span className={cn('font-medium', h.done && 'text-muted line-through')}>{h.title}</span>
                    <span className="block text-xs text-muted">Son teslim: {when(h.dueAt)} {h.done && '· Tamamlandı'}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}
        {r === 'teacher' && (
          <Button asChild variant="outline"><Link href={`/panel/ogretmen/ozetler?ders=${b.id}`}>{s.status === 'draft' ? 'Özeti düzenle ve onayla' : 'Özeti düzenle'}</Link></Button>
        )}
      </CardContent>
    </Card>
  );
}

function ReviewCard({ b, onUpdate }: { b: BookingView; onUpdate: (b: BookingView) => void }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const m = useMutation({ mutationFn: () => api.post<BookingView>(`/demo/bookings/${b.id}/review`, { rating, comment }), onSuccess: onUpdate, onError: (e) => applyApiError(e) });
  if (b.review)
    return (
      <Card>
        <CardHeader><CardTitle>Değerlendirmeniz</CardTitle></CardHeader>
        <CardContent className="text-sm">
          <p className="flex gap-0.5 text-accent-500">{Array.from({ length: 5 }, (_, i) => <Star key={i} className={cn('size-4', i < b.review!.rating ? 'fill-current' : 'text-ink-200')} />)}</p>
          <p className="mt-2 text-ink-800">{b.review.comment}</p>
        </CardContent>
      </Card>
    );
  return (
    <Card>
      <CardHeader><CardTitle>Dersi değerlendirin</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-1" role="radiogroup" aria-label="Puan">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} role="radio" aria-checked={rating === n} aria-label={`${n} yıldız`} onClick={() => setRating(n)} className="text-accent-500">
              <Star className={cn('size-7', n <= rating ? 'fill-current' : 'text-ink-200')} />
            </button>
          ))}
        </div>
        <Textarea aria-label="Yorum" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Ders nasıl geçti? Diğer velilere yardımcı olacak bir yorum yazın." />
        <Button loading={m.isPending} onClick={() => m.mutate()}>Gönder</Button>
      </CardContent>
    </Card>
  );
}

function CallRoom({ b, onLeave, onUpdate }: { b: BookingView; onLeave: () => void; onUpdate: (b: BookingView) => void }) {
  const router = useRouter();
  const { user } = useSession();
  const qc = useQueryClient();
  const now = useNow();
  const [joinedAt] = useState(() => Date.now());
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(true);
  const [text, setText] = useState('');
  const [endOpen, setEndOpen] = useState(false);
  const isTeacher = b.viewerRole === 'teacher';
  const chatKey = ['demo-chat', b.id];
  const chat = useQuery({ queryKey: chatKey, queryFn: () => api.get<{ items: ChatMessage[] }>(`/demo/bookings/${b.id}/chat`), refetchInterval: 3000 });
  const send = useMutation({
    mutationFn: () => api.post<ChatMessage>(`/demo/bookings/${b.id}/chat`, { text }),
    onSuccess: () => { setText(''); void qc.invalidateQueries({ queryKey: chatKey }); },
    onError: (e) => applyApiError(e),
  });
  const complete = useMutation({
    mutationFn: () => api.post<BookingView>(`/demo/bookings/${b.id}/complete`),
    onSuccess: (x) => { onUpdate(x); router.push(`/panel/ogretmen/ozetler?ders=${b.id}`); },
    onError: (e) => applyApiError(e),
  });
  const me = isTeacher ? b.teacherName : b.viewerRole === 'student' ? b.studentName : `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim();
  const other = isTeacher ? b.studentName : b.teacherName;
  const remaining = new Date(b.startAt).getTime() + b.durationMin * 60_000 - now;

  return (
    <div className="space-y-4">
      <DemoNote>Bu bir ders odası taslağıdır: kamera ve mikrofon kullanılmaz, görüntülü görüşme kurulmaz. Gerçek sürümde ders Zoom üzerinden yapılır ve kayıt varsayılan olarak kapalıdır.</DemoNote>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col overflow-hidden rounded-2xl bg-ink-900 text-white lg:h-[520px]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3 text-sm">
            <span className="font-semibold">{b.subject.name} · {b.topic ?? 'Ders'}</span>
            <span className="flex items-center gap-3 text-white/70">
              <span className="flex items-center gap-1"><Clock className="size-4" /> {dur(now - joinedAt)}</span>
              <span>{remaining > 0 ? `Kalan ${dur(remaining)}` : 'Süre doldu'}</span>
              <span className="rounded bg-white/10 px-2 py-0.5 text-xs">Kayıt kapalı</span>
            </span>
          </div>
          <div className="grid flex-1 content-center gap-3 p-4 sm:grid-cols-2">
            {[{ name: other, label: isTeacher ? 'Öğrenci' : 'Öğretmen', on: true, talking: true }, { name: me || 'Siz', label: 'Siz', on: cam, talking: false }].map((p) => (
              <div key={p.label} className={cn('relative grid aspect-video place-items-center rounded-xl bg-gradient-to-br from-ink-700 to-ink-800', p.talking && 'ring-2 ring-success-500')}>
                {p.on ? (
                  <span className="grid size-20 place-items-center rounded-full bg-brand-600 text-2xl font-bold">{initials(...(p.name.split(' ') as [string, string]))}</span>
                ) : (
                  <VideoOff className="size-10 text-white/40" />
                )}
                <span className="absolute bottom-2 left-2 rounded bg-black/50 px-2 py-0.5 text-xs">{p.name} · {p.label}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 border-t border-white/10 px-4 py-3">
            <button onClick={() => setMic((v) => !v)} aria-pressed={!mic} aria-label={mic ? 'Mikrofonu kapat' : 'Mikrofonu aç'} className={cn('grid size-11 place-items-center rounded-full', mic ? 'bg-white/10 hover:bg-white/20' : 'bg-danger-600')}>{mic ? <Mic className="size-5" /> : <MicOff className="size-5" />}</button>
            <button onClick={() => setCam((v) => !v)} aria-pressed={!cam} aria-label={cam ? 'Kamerayı kapat' : 'Kamerayı aç'} className={cn('grid size-11 place-items-center rounded-full', cam ? 'bg-white/10 hover:bg-white/20' : 'bg-danger-600')}>{cam ? <Video className="size-5" /> : <VideoOff className="size-5" />}</button>
            <Button variant="danger" onClick={onLeave}><PhoneOff /> Ayrıl</Button>
            {isTeacher && <Button variant="accent" onClick={() => setEndOpen(true)}>Dersi bitir</Button>}
          </div>
        </div>
        <Card className="flex h-[520px] flex-col">
          <CardHeader className="pb-3"><CardTitle><MessageSquare className="mr-2 inline size-5" />Ders sohbeti</CardTitle></CardHeader>
          <div className="flex-1 space-y-3 overflow-y-auto border-t border-ink-100 p-4 text-sm" aria-live="polite">
            {chat.data?.items.length === 0 && <p className="text-muted">Henüz mesaj yok.</p>}
            {chat.data?.items.map((m) => (
              <div key={m.id} className={cn('max-w-[85%] rounded-xl px-3 py-2', m.userId === user?.id ? 'ml-auto bg-brand-600 text-white' : 'bg-ink-100')}>
                <p className="text-xs font-semibold opacity-80">{m.name}</p>
                <p>{m.text}</p>
              </div>
            ))}
          </div>
          <form className="flex gap-2 border-t border-ink-100 p-3" onSubmit={(e) => { e.preventDefault(); if (text.trim()) send.mutate(); }}>
            <Input aria-label="Mesaj" value={text} onChange={(e) => setText(e.target.value)} placeholder="Mesaj yazın" maxLength={500} />
            <Button type="submit" size="icon" aria-label="Gönder" loading={send.isPending}><Send /></Button>
          </form>
        </Card>
      </div>
      <Dialog open={endOpen} onOpenChange={setEndOpen}>
        <DialogContent title="Dersi bitir" description="Ders tamamlandı olarak işaretlenir ve ders özeti ekranına geçersiniz. Özet, siz onaylamadan veliye gönderilmez.">
          <div className="mt-4 flex justify-end gap-2"><Button variant="outline" onClick={() => setEndOpen(false)}>Vazgeç</Button><Button loading={complete.isPending} onClick={() => complete.mutate()}>Bitir ve özet yaz</Button></div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
