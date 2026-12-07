# Odak — Proje Planı

> Türkiye için veli, öğretmen ve öğrenciyi güvenle buluşturan, öğrenci gelişimini ölçülebilir hâle getiren özel ders pazaryeri.
> Bu belge; analiz, kullanıcı yolculukları, ekran haritası, görev listesi ve faz planını içerir. Son güncelleme: Faz 1 sonu.

## 1. Mevcut depo analizi

- Depo (`finansal-oyun`) kökünde, bu projeyle **ilgisi olmayan** bir çocuk finans oyunu PWA'sı (Vite) bulunuyor. Ona dokunulmadı.
- Özel ders platformu, kökten bağımsız bir pnpm monoreposu olarak `ozel-ders/` altında kuruldu. Ortak bağımlılık veya yapılandırma paylaşılmıyor; ileride ayrı depoya taşınması tek klasör taşımaktan ibaret.

## 2. Teknoloji kararları (özet)

| Katman | Seçim | Gerekçe |
|---|---|---|
| Web | Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, Radix | SEO için SSR/ISR, erişilebilir primitive'ler, tek dil |
| API | NestJS 11 (CommonJS), modüler monolit | Modül sınırları net, guard/pipe modeli RBAC'a uygun; mikroservis karmaşası yok |
| Veritabanı | PostgreSQL 16 + Prisma 7 | İlişkisel bütünlük, exclusion constraint (çakışmasız rezervasyon), trigger ile eklemeli tablolar |
| Ortak | `@odak/shared` (zod şemaları, para/komisyon/rezervasyon kuralları) | İstemci ve sunucu aynı doğrulama kurallarını kullanır |
| Kuyruk/önbellek | Redis (Faz 4+) | Hatırlatma işleri, dağıtık hız sınırlama |
| Belge deposu | S3 uyumlu (MinIO yerelde) (Faz 2) | Öğretmen belgeleri herkese kapalı, imzalı URL ile |

Ayrıntı: [ARCHITECTURE.md](ARCHITECTURE.md).

## 3. Roller

| Rol | Kimdir | Kayıt |
|---|---|---|
| `parent` | Veli; ödeme ve öğrenci hesaplarının sahibi | Kendi kaydolur |
| `teacher` | Öğretmen | Kendi kaydolur, doğrulama + yönetici onayıyla yayına girer |
| `student` | Öğrenci (çoğunlukla 18 yaş altı) | **Yalnızca veli oluşturur**; kullanıcı adıyla giriş, e-posta gerekmez |
| `support` | Destek ekibi | Süper yönetici atar; iletişim bilgilerini maskeli görür |
| `admin` | Operasyon yöneticisi | Süper yönetici atar; MFA zorunlu |
| `super_admin` | Sistem sahibi | Seed ile oluşturulur; MFA zorunlu; rol yönetimi yalnızca onda |

## 4. Kullanıcı yolculukları

### 4.1 Veli
1. Ana sayfada ders + sınıf seçip arar veya “Ücretsiz kayıt ol”.
2. Kayıt (rol seçimi → ad, e-posta, parola, KVKK/koşullar onayı, isteğe bağlı pazarlama izni). Yarım kalan kayıt taslağı (parola hariç) tarayıcı oturumunda tutulur.
3. Veli paneli açılır, **panel turu** otomatik başlar (atlanabilir, yardım menüsünden yeniden başlatılabilir, ilerleme veritabanında).
4. Öğrenci profili ekler (ad, doğum tarihi, sınıf, hedef). İsterse öğrenciye kullanıcı adı + parola tanımlar.
5. Öğretmen arar, filtreler, karşılaştırır, profil inceler. *(Faz 1 ✔)*
6. Tanışma dersi planlar → ödeme → Zoom bağlantısı → ders → öğretmen onaylı özet → gelişim karnesi. *(Faz 4–7)*

### 4.2 Öğretmen
1. “Öğretmen ol” sayfası → kayıt (rol: öğretmen).
2. Öğretmen paneli: profil tamamlanma yüzdesi, eksik alanlar, 6 adımlı doğrulama durumu. *(Faz 1 ✔)*
3. Profil düzenleme: başlık, tanıtım, yöntem, deneyim, ücret, ders şekli, il/ilçe, dersler/seviyeler/hedefler. *(Faz 1 ✔)*
4. Belge yükleme, kimlik/eğitim doğrulama, yönetici onayı → yayın. *(Faz 2)*
5. Takvim, rezervasyon onayı, Zoom, ders sonrası özet, kazançlar. *(Faz 4–7)*

### 4.3 Öğrenci
1. Velinin verdiği kullanıcı adı + parola ile giriş.
2. Sade öğrenci paneli + öğrenciye özel tur. *(Faz 1 ✔)*
3. Ders programı, “Derse katıl”, ödevler, notlar, gelişim. *(Faz 4–7)*
- Öğrenci ödeme yapamaz, özel mesajlaşamaz, hesap ayarlarını/parolasını değiştiremez (sunucuda zorunlu).

### 4.4 Yönetim
1. Süper yönetici girişte MFA kurmak zorunda; kurulmadan panel açılmaz.
2. Genel bakış (kullanıcı, öğretmen, rezervasyon sayıları, entegrasyon durumu), kullanıcı arama/askıya alma, denetim kayıtları. *(Faz 1 ✔)*
3. Öğretmen onay kuyruğu, rezervasyon/ödeme/iade yönetimi, komisyon ayarları, WhatsApp şablonları, raporlar. *(Faz 2–8)*

## 5. Ekran haritası

Durum: ✔ Faz 1'de tamamlandı · ◐ iskelet/faz rozetli · ☐ planlandı

```
Herkese açık
├─ /                         ✔ Ana sayfa (arama, kategoriler, sınav yolları, öne çıkan öğretmenler, nasıl çalışır, gerçek yorumlar, güvenlik, SSS, JSON-LD)
├─ /ogretmenler              ✔ Öğretmen arama (URL senkron filtreler, sonsuz kaydırma, mobil filtre çekmecesi)
├─ /ogretmen/[slug]          ✔ Öğretmen profili (SSR, rozetler, eğitim, yorumlar, JSON-LD) — rezervasyon CTA'sı Faz 4 olarak işaretli
├─ /ogretmen-ol              ✔ Öğretmen tanıtım sayfası
├─ /yasal/[slug]             ◐ Kullanım koşulları, KVKK, çerez — “hukuki inceleme bekleyen taslak” olarak işaretli
├─ /ders/[ders]/[il]         ☐ SEO landing (Faz 8, seo_pages tablosu hazır)
└─ /robots.txt, /sitemap.xml ✔

Kimlik
├─ /giris                    ✔ (MFA adımı, güvenli ?next= yönlendirmesi)
├─ /kayit                    ✔ (rol seçimi, taslak, parola gücü)
├─ /sifremi-unuttum          ✔
├─ /sifre-sifirla            ✔
└─ /eposta-dogrula           ✔

Veli paneli (/panel/veli)
├─ Ana sayfa                 ✔ Öğrenciler, yaklaşan dersler◐, gelişim◐, ödemeler◐
├─ /ogrenciler               ✔ Öğrenci CRUD, giriş oluştur/parola yenile/kapat
├─ Derslerim                 ☐ Faz 4
├─ Gelişim karnesi           ☐ Faz 7
└─ Ödemeler                  ☐ Faz 6

Öğretmen paneli (/panel/ogretmen)
├─ Ana sayfa                 ✔ İstatistik, tamamlanma, doğrulama adımları; belgeler◐ takvim◐ talepler◐ kazanç◐
├─ /profil                   ✔ Temel bilgiler + dersler/seviyeler/hedefler
├─ Takvim / Rezervasyonlar   ☐ Faz 4
├─ Ders özetleri             ☐ Faz 7
└─ Kazançlarım               ☐ Faz 6

Öğrenci paneli (/panel/ogrenci)   ✔ Profil kartı; sıradaki ders◐, program◐, ödev◐, notlar◐, gelişim◐

Hesap (/hesap)
├─ /profil                   ✔ Ad, soyad, telefon
├─ /guvenlik                 ✔ Parola, MFA (QR), açık oturumlar
└─ /bildirimler              ✔ Kanal tercihleri, KVKK izinleri (sürümlü, eklemeli kayıt)

Yönetim (/yonetim)
├─ Genel bakış               ✔
├─ /kullanicilar             ✔ Arama, filtre, askıya alma (gerekçeli)
├─ /denetim                  ✔ Denetim kayıtları (yalnızca admin/super_admin)
├─ Öğretmen onayları         ☐ Faz 2
├─ Rezervasyonlar            ☐ Faz 4
└─ Finans                    ☐ Faz 6
```

## 6. Faz planı

| Faz | Kapsam | Durum |
|---|---|---|
| **1** | Kurulum, tasarım sistemi, veritabanı şeması, kimlik doğrulama, RBAC, profiller, ana sayfa, öğretmen arama/profil, üç panel + merkezi tur, hesap ve yönetim temel ekranları, testler | ✔ Tamamlandı |
| 2 | Öğretmen belge yükleme (S3, şifreli, imzalı URL), doğrulama iş akışı, yönetici onay kuyruğu, fotoğraf/video, eğitim bilgileri, telefon doğrulama altyapısı | Sırada |
| 3 | Öğrenci hedefleri/dersleri, veli için öneri motoru (sınıf+hedef+ders eşleşmesi), favoriler, öğretmen karşılaştırma | |
| 4 | Müsaitlik kuralları + istisnalar, tanışma dersi ve ders rezervasyonu (çakışmasız), iptal/erteleme politikası, durum geçmişi, Redis + iş kuyruğu, hatırlatmalar | |
| 5 | Zoom Server-to-Server OAuth (kayıt varsayılan kapalı), WhatsApp Cloud API (şablonlar, izin, webhook imza doğrulaması), SMS/telefon OTP | |
| 6 | Ödeme adaptörü (iyzico/PayTR/Stripe — sağlayıcıdan bağımsız), sunucu tarafı doğrulama, webhook idempotency, kademeli komisyon, hakediş, iade, fatura | |
| 7 | Ders sonrası özet (öğretmen girişi + yapay zekâ taslağı + öğretmen onayı), ödev, kazanım takibi, gelişim karnesi, değerlendirmeler | |
| 8 | KVKK: veri dökümü/silme talepleri, saklama süreleri; nonce tabanlı CSP, RLS, Redis tabanlı hız sınırlama, SEO landing sayfaları, performans, gözlemlenebilirlik | |

## 7. Görev listesi

### Faz 1 — tamamlanan
- [x] Monorepo (pnpm), TypeScript sıkı mod, ortak paket
- [x] Tasarım sistemi: renk/tipografi/gölge token'ları, Button, Input, Select, Textarea, Field, Card, Badge, Alert, Avatar, Dialog (mobilde alttan sayfa, sağ çekmece), Dropdown, Accordion, Checkbox, Skeleton, EmptyState, PageHeader, StatCard, PhaseBadge
- [x] 65 tablolu veritabanı şeması + bütünlük kısıtları (çakışma engelleyen exclusion constraint, check'ler, eklemeli tablolar için trigger)
- [x] Seed: kategoriler, dersler, sınıf seviyeleri, komisyon kuralları, WhatsApp şablonları (pasif), özellik bayrakları, süper yönetici, demo veri (yalnızca geliştirme)
- [x] Kimlik: kayıt, giriş, kilitleme, yenileme belirteci rotasyonu + yeniden kullanım tespiti, çıkış, oturum listesi/kapatma, e-posta doğrulama, parola sıfırlama/değiştirme, TOTP MFA
- [x] RBAC + sahiplik kontrolü (IDOR → 404), CSRF, güvenlik başlıkları, hız sınırlama, denetim kaydı
- [x] Veli → öğrenci profilleri ve öğrenci girişleri
- [x] Öğretmen profili, tamamlanma, doğrulama adımları, şeffaf sıralama puanı, arama (keyset sayfalama)
- [x] Merkezi panel turu sistemi (3 tur, veritabanında ilerleme, atla/devam/yeniden başlat, mobil uyumlu)
- [x] Yönetim: istatistikler, kullanıcılar, denetim kayıtları
- [x] Testler: 38 birim (shared) + 70 API (birim + e2e, gerçek PostgreSQL) + 6 Playwright (masaüstü + mobil)

### Faz 2 — sıradaki işler
- [ ] S3 depolama adaptörü (MinIO yerelde), sunucu tarafı MIME/boyut doğrulama, virüs taraması kancası
- [ ] `teacher_documents`: yükleme, şifreli anahtar, yalnızca yetkili personel için kısa ömürlü imzalı URL, erişim denetim kaydı
- [ ] Doğrulama iş akışı: öğretmen “incelemeye gönder” → yönetici onay/ret/düzeltme notu → rozetler → yayın
- [ ] Yönetim: öğretmen onay kuyruğu ekranı
- [ ] Profil fotoğrafı (yeniden boyutlandırma), tanıtım videosu bağlantısı, eğitim bilgileri CRUD
- [ ] Telefon doğrulama arayüzü (sağlayıcı Faz 5'te; o zamana kadar “yapılandırılmadı”)
- [ ] Süper yönetici için rol yönetimi arayüzü (API hazır)

## 8. Bilinen sınırlamalar (Faz 1)
- E-posta gönderimi geliştirmede `dev` modunda: e-postalar gönderilmez, `/api/dev/outbox` üzerinden görüntülenir (üretimde bu mod reddedilir).
- Hız sınırlama bellek içi; çok sunuculu kurulumda Redis deposuna geçilecek (Faz 8, bkz. SECURITY.md).
- Web tarafında rota koruması istemcide (PanelShell) yapılır; asıl yetki her istekte API'de doğrulanır. Edge proxy'de çerez varlığı kontrolü bilinçli olarak yapılmadı (erişim belirteci 15 dk'da düşer, yenileme çerezi yalnızca `/api/auth` yoluna gider).
- Yasal metinler taslaktır; yayından önce hukuki inceleme gerekir.
