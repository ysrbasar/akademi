# Entegrasyonlar

**İlke:** Hiçbir entegrasyon taklit edilmez. Anahtar yoksa özellik arayüzde “Yapılandırılmadı” olarak görünür ve ilgili işlem `503 INTEGRATION_NOT_CONFIGURED` döner. Test/sandbox modları arayüzde açıkça **“Test modu”** etiketiyle gösterilir. Gerçek anahtarlar koda veya depoya yazılmaz; yalnızca ortam değişkenleriyle verilir (bkz. `apps/api/.env.example`).

## Durum tablosu (Faz 1 sonu)

| Entegrasyon | Durum | Faz | Ortam değişkenleri |
|---|---|---|---|
| E-posta (SMTP) | ✔ Hazır. Geliştirmede `dev` modu (gönderim yok, `/api/dev/outbox`), üretimde `smtp` zorunlu | 1 | `EMAIL_PROVIDER`, `EMAIL_FROM`, `SMTP_*` |
| Zoom | ☐ Yapılandırılmadı | 5 | `ZOOM_ACCOUNT_ID`, `ZOOM_CLIENT_ID`, `ZOOM_CLIENT_SECRET`, `ZOOM_WEBHOOK_SECRET_TOKEN` |
| WhatsApp Cloud API | ☐ Yapılandırılmadı (şablonlar seed'de **pasif**) | 5 | `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN` |
| SMS / telefon OTP | ☐ Sağlayıcı seçilecek | 5 | — |
| Ödeme (iyzico / PayTR / Stripe) | ☐ `PAYMENT_PROVIDER=none` | 6 | Sağlayıcıya göre |
| Belge deposu (S3/MinIO) | ☐ docker-compose'da MinIO hazır | 2 | `S3_*` (Faz 2'de eklenecek) |
| Yapay zekâ özetleri | ☐ | 7 | — |

## Zoom (Faz 5)
- **Server-to-Server OAuth** uygulaması (kullanıcı başına OAuth yok). Belirteç sunucuda önbelleğe alınır.
- Rezervasyon `confirmed` olunca toplantı oluşturulur; `zoom_meetings` tablosunda toplantı kimliği, katılım bağlantısı (şifreli), başlangıç.
- **Bulut kaydı varsayılan kapalı** (`auto_recording: none`); bekleme odası açık; katılım bağlantısı yalnızca rezervasyonun tarafları (öğretmen, öğrenci, veli) için API'den döner.
- Webhook: `x-zm-signature` HMAC doğrulaması, URL doğrulama olayı, olay kimliğiyle idempotency (`zoom_webhook_events`). Katılım olaylarından `lesson_attendance`.

## WhatsApp Cloud API (Faz 5)
- Yalnızca **resmi Meta WhatsApp Business Cloud API**; resmi olmayan kütüphane/otomasyon kullanılmaz.
- Gönderim yalnızca onaylı şablonlarla (`whatsapp_templates`: ders hatırlatma 24 sa/1 sa, rezervasyon onayı, ödeme alındı, ders özeti hazır vb. — 12 şablon seed'de pasif).
- **Açık rıza:** işlem ve pazarlama izinleri ayrı (`whatsapp_consents`, eklemeli). İzni olmayana gönderilmez; “DUR” yanıtı izni geri alır.
- Webhook: `X-Hub-Signature-256` (App Secret ile HMAC), doğrulama belirteci, teslim/okundu durumları `whatsapp_messages`'a.
- Kuyruk: `notification_jobs` + yeniden deneme, oran sınırı.

## Ödeme adaptörü (Faz 6)
```ts
interface PaymentProvider {
  createCheckout(input: { bookingIds: string[]; amountKurus: number; payer: PayerInfo; idempotencyKey: string }): Promise<{ redirectUrl: string; providerRef: string }>;
  verifyPayment(providerRef: string): Promise<{ status: 'succeeded' | 'failed' | 'pending'; amountKurus: number; feeKurus?: number }>;
  verifyWebhook(rawBody: Buffer, headers: Record<string, string>): WebhookEvent; // imza doğrulanmazsa hata
  refund(providerRef: string, amountKurus: number, idempotencyKey: string): Promise<RefundResult>;
}
```
- Kart verisi Odak sunucularına **hiç gelmez** (sağlayıcının barındırılan ödeme sayfası / 3D Secure).
- Ödeme başarısı yalnızca **sunucuda** doğrulanır: imzalı webhook + `verifyPayment` sorgusu; istemciden gelen “başarılı” bilgisine güvenilmez.
- Webhook olayları `payment_webhook_events` (sağlayıcı + olay kimliği benzersiz) ile idempotent işlenir.
- Komisyon `commission_rules` kademelerinden hesaplanır ve `payment_transactions`'a anlık görüntü olarak yazılır (sonradan değiştirilemez).

## E-posta
- Şablonlar: `apps/api/src/infrastructure/mail/templates.ts` (doğrulama, parola sıfırlama, parola değişti uyarısı).
- `dev` modu yalnızca geliştirme/test; üretimde açılış doğrulaması reddeder.
