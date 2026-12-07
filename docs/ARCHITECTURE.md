# Mimari

## 1. Genel bakış

```
 Tarayıcı ──HTTPS──►  Next.js (apps/web, :3000)
                        │  SSR/ISR herkese açık sayfalar (serverGet → API)
                        │  /api/*  ──rewrite──►  NestJS API (apps/api, :4000)
                        │                         │
                        │                         ├─ PostgreSQL 16 (Prisma 7, adapter-pg)
                        │                         ├─ Redis (Faz 4+: kuyruk, hız sınırlama)
                        │                         ├─ S3 uyumlu depo (Faz 2: belgeler)
                        │                         └─ Dış servis adaptörleri (Faz 5–6: Zoom, WhatsApp, ödeme, e-posta)
```

- **Aynı kaynak:** Tarayıcı API'ye yalnızca Next.js üzerinden (`/api/*` rewrite) ulaşır. Böylece çerezler birinci taraf olur, CORS yüzeyi küçülür, `SameSite=Strict` kullanılabilir.
- **Modüler monolit:** API tek dağıtım birimi; içeride modüller (`auth`, `users`, `access`, `teachers`, `students`, `catalog`, `onboarding`, `admin`, `public`, `audit`, `health`) birbirine yalnızca servis arayüzleriyle bağlı. Ölçek gerekirse modül sınırından ayrılabilir.
- **Ortak paket:** `@odak/shared` zod şemaları, roller, para/komisyon/rezervasyon durum makinesi ve telefon/zaman yardımcılarını içerir; hem web formları hem API doğrulaması aynı şemayı kullanır.

## 2. Dizin yapısı

```
ozel-ders/
├─ packages/shared/src       roles, money, commission, booking, phone, time, schemas, errors (+ vitest)
├─ apps/api
│  ├─ prisma/                schema.prisma, migrations/, seed.ts
│  ├─ src/config/env.ts      ortam doğrulaması (üretim kuralları dahil)
│  ├─ src/infrastructure/    database, security (jwt, totp, crypto, password, privacy), mail
│  ├─ src/common/            guard'lar (auth, csrf), decorator'lar, filtreler, pipe'lar, hatalar
│  ├─ src/modules/           iş modülleri
│  └─ test/                  e2e testleri (gerçek PostgreSQL, ayrı test veritabanı)
└─ apps/web
   ├─ src/app/               (marketing) herkese açık, (auth) kimlik, (app) paneller
   ├─ src/components/ui      tasarım sistemi
   ├─ src/components/layout  site başlığı/altbilgisi, PanelShell
   ├─ src/components/onboarding  merkezi tur sistemi
   ├─ src/components/panel   panel bileşenleri (öğrenci listesi, faz rozetli kartlar)
   ├─ src/lib/onboarding/tours.ts  tur içerikleri (tek kaynak)
   └─ e2e/                   Playwright testleri
```

## 3. İstek yaşam döngüsü (API)

1. `RequestIdMiddleware` → her isteğe `x-request-id`.
2. `helmet` (sıkı CSP; Swagger yalnızca geliştirmede ve ayrı CSP ile).
3. `ThrottlerGuard` → IP başına genel sınır, hassas uç noktalarda daha sıkı.
4. `AuthGuard` → erişim belirtecini (HttpOnly çerez) doğrular, **oturumu her istekte veritabanında kontrol eder** (iptal anında etkili), rol ve MFA kurallarını uygular (`@Public`, `@Roles`, `@AllowWithoutMfa`).
5. `CsrfGuard` → durum değiştiren isteklerde çift gönderimli belirteç + `Origin` kontrolü.
6. `ZodPipe` → gövde/sorgu doğrulaması (Türkçe alan hataları).
7. Servis → `AccessPolicyService` ile **sahiplik kontrolü** (ör. veli yalnızca kendi öğrencisi; yetkisiz erişim 404 döner, kaynağın varlığı sızdırılmaz).
8. `AuditService` → kritik işlemler kişisel veri maskelenmiş olarak `audit_logs` tablosuna.
9. `HttpExceptionFilter` → tek tip hata gövdesi `{ statusCode, code, message, fieldErrors?, requestId }`; Prisma benzersizlik/kısıt ihlalleri anlamlı Türkçe mesajlara çevrilir.

## 4. Web mimarisi

- **Herkese açık sayfalar** sunucu bileşenleri; veriyi `serverGet` ile API'den alır, ISR ile önbelleğe alır (ana sayfa 60 sn). SEO için metadata, JSON-LD, sitemap, robots.
- **Paneller** istemci bileşenleri; TanStack Query ile veri, react-hook-form + zod ile formlar.
- **`api` istemcisi:** CSRF belirtecini otomatik alır/ekler; 401'de tek seferlik (single-flight) yenileme dener; CSRF hatasında belirteci tazeleyip bir kez yeniden dener.
- **PanelShell:** oturum yoksa `/giris?next=…`, rol uyuşmazsa kullanıcının kendi paneline, MFA kurulumu zorunlu personeli `/hesap/guvenlik`'e yönlendirir. Masaüstünde kenar menü; mobilde üst çubuk + çekmece + alt hızlı menü. Henüz geliştirilmemiş bölümler tıklanamaz ve “Faz N” rozetiyle gösterilir.

## 5. Merkezi panel turu (onboarding) sistemi

- **Tek kaynak:** `src/lib/onboarding/tours.ts` → `parent` (10 adım), `teacher` (10), `student` (7). Her adım bir `data-tour="…"` hedefini, başlık ve açıklamayı tanımlar.
- **Tek motor:** `OnboardingProvider` + `TourOverlay`. Rol → tur eşlemesi `tourForRoles`. Ana panel sayfasında, durum `not_started` veya `in_progress` ise otomatik başlar; kaldığı adımdan devam eder.
- **Kalıcılık:** `GET /api/onboarding`, `PUT /api/onboarding/:tourKey` → `onboarding_progress` tablosu (adım, durum: in_progress/completed/skipped). Kullanıcı yalnızca kendi rolünün turuna yazabilir (sunucuda kontrol).
- **Arayüz:** masaüstünde hedefi vurgulayan spot + açılır kutu; mobilde alttan açılan sayfa. Klavye (←/→/Esc), ilerleme çubuğu, “Atla”, “Bitir”. Hedef görünür değilse adım ortalanmış kart olarak gösterilir.
- **Yeniden başlatma:** panel başlığındaki yardım menüsü → “Panel turunu başlat”.

## 6. Şeffaf öğretmen sıralama puanı (0–1000)

Ücretli öne çıkarma **yoktur**. Puan yalnızca ölçülebilir sinyallerden hesaplanır (`apps/api/src/modules/teachers/ranking.ts`), profil/ders/değerlendirme değiştiğinde yeniden hesaplanır ve `ranking_score` sütununda tutulur.

| Bileşen | Puan |
|---|---|
| Kimlik doğrulandı / eğitim doğrulandı / deneyim incelendi | 150 / 150 / 50 |
| Değerlendirme (Bayes ortalaması: önsel 4,0, ağırlık 5) / 5 × 300 — değerlendirmesi olmayana 120 | ≤ 300 |
| Tamamlanan ders (100'de tavan) | ≤ 150 |
| Deneyim yılı (10'da tavan) | ≤ 50 |
| Profil tamamlanma oranı × 150 | ≤ 150 |

Arama sıralamaları: `onerilen` (puan), `puan` (değerlendirme), `fiyat_artan`, `fiyat_azalan`, `deneyim`. Sayfalama keyset (imleç = base64 `[değer, id]`), böylece derin sayfalarda tutarlı ve hızlı.

## 7. Para ve zaman

- Tüm tutarlar **tam sayı kuruş** (`*_kurus` sütunları, `Kurus` tipi). Yüzde hesapları baz puan (bps) ile ve yarım yukarı yuvarlamayla (`applyBps`). Komisyon kademeleri: 1. ders %20, 2–5 %15, 6–20 %12, 21+ %10; öğretmenin getirdiği öğrenci %4 (`commission_rules` tablosu yönetilebilir).
- Tüm zamanlar veritabanında **UTC `timestamptz`**; arayüzde `Europe/Istanbul` ile biçimlenir.

## 8. Ölçeklenme notları
- Hız sınırlama şu an bellek içi; birden fazla API örneğinde Redis deposuna geçilecek (`@nest-lab/throttler-storage-redis` veya eşdeğeri).
- Bildirim/hatırlatma işleri `notification_jobs` tablosu + Redis tabanlı işçi (Faz 4).
- Okuma ağırlıklı herkese açık sayfalar ISR ile; arama sorguları indekslerle (`teacher_profiles(is_published, ranking_score)` vb.).
