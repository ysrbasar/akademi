# Güvenlik

Öncelik sırası: **güvenlik → kullanıcı deneyimi → temel akışlar → entegrasyonlar → performans.** Platform çocuklara ait veri işlediği için varsayılan tutum “en az yetki, en az veri”dir.

## 1. Kimlik doğrulama

| Konu | Uygulama |
|---|---|
| Parola saklama | argon2id (memory-hard). Düz metin veya geri çevrilebilir biçimde asla saklanmaz. |
| Parola kuralı | En az 10 karakter, harf + rakam, yaygın parola listesi reddi; istemcide güç göstergesi |
| Erişim belirteci | HS256 JWT (sabit başlık, `iss`/`aud` doğrulaması, algoritma karışıklığına kapalı), **15 dk**, HttpOnly çerez `odak_at` (üretimde `__Host-` önekli, Secure, SameSite=Lax, path=/) |
| Yenileme belirteci | Opak rastgele değer; veritabanında yalnızca **SHA-256 özeti**. Her kullanımda **rotasyon**. Kullanılmış belirteç 10 sn tolerans dışında yeniden gelirse → **çalıntı kabul edilir, oturumun tamamı iptal edilir**. Çerez `odak_rt`: HttpOnly, SameSite=Strict, `path=/api/auth` (üretimde `__Secure-`) |
| Oturum iptali | `AuthGuard` her istekte oturumu veritabanından doğrular → çıkış, parola değişikliği, askıya alma, rol değişikliği **anında** etkili |
| Hesap kilitleme | 5 başarısız denemede 15 dk kilit (yapılandırılabilir); hata mesajları hesabın varlığını sızdırmaz |
| Parola sıfırlama | Tek kullanımlık, süreli, özeti saklanan belirteç; yanıt her durumda aynı (e-posta numaralandırmasına kapalı); sıfırlama tüm oturumları kapatır |
| E-posta doğrulama | Tek kullanımlık süreli belirteç; doğrulanmamış hesaplara panelde uyarı |
| MFA | TOTP (RFC 6238). `support/admin/super_admin` için **zorunlu**: MFA kurulmadan yalnızca `@AllowWithoutMfa` uç noktaları (kurulum, oturum listesi) açılır. Yönetici hesaplarında kapatılamaz. Etkinleştirmede diğer oturumlar kapatılır. Sır AES-256-GCM ile şifreli |
| Öğrenci hesapları | E-posta yok; kullanıcı adı + veli belirlediği parola. Öğrenci kendi ayarlarını, izinlerini, parolasını **değiştiremez** (sunucuda 403); veli girişi kapatınca oturumlar düşer |

## 2. Yetkilendirme (RBAC + sahiplik)

- Rol kontrolü: `@Roles(...)` (guard). Yönetim API'si ayrı denetleyicide; personel rolleri + MFA şartı.
- Görev ayrımı: `support` iletişim bilgilerini **maskeli** görür, durum değiştiremez, denetim kayıtlarını göremez; rol atama yalnızca `super_admin`; yöneticiler kendi hesap durumunu/rolünü değiştiremez; admin hesaplarını yalnızca super_admin askıya alabilir.
- **Sahiplik kontrolü** her kaynakta `AccessPolicyService` ile: veli yalnızca `student_guardians` ile bağlı olduğu öğrenciye, öğretmen yalnızca kendi profiline erişir. Yetkisiz erişim **404** döner (IDOR denemelerinde kaynağın varlığı sızdırılmaz). E2E testlerle doğrulanır.
- Öğretmene öğrenci verisi minimum: ad + soyadın baş harfi, sınıf, hedef. Veli notları öğrenci hesabına gösterilmez.

## 3. İstek güvenliği

| Tehdit | Önlem |
|---|---|
| CSRF | Çift gönderimli belirteç (`odak_csrf` çerezi + `x-csrf-token` başlığı, sabit zamanlı karşılaştırma) **ve** `Origin`/`Referer` kontrolü; tüm durum değiştiren isteklerde |
| XSS | React kaçışlama; `dangerouslySetInnerHTML` yalnızca sunucuda üretilen QR SVG ve JSON-LD için; sıkı CSP (API: `default-src 'none'`), web: `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'` |
| Clickjacking | `X-Frame-Options: DENY`, `frame-ancestors 'none'` |
| Açık yönlendirme | `?next=` yalnızca site içi yollar (`safe-redirect.ts`) |
| Kaba kuvvet / kötüye kullanım | Genel + uç nokta bazlı hız sınırlama (giriş, kayıt, parola sıfırlama, MFA daha sıkı) |
| Girdi doğrulama | Tüm gövde/sorgu zod ile; UUID parametreleri `ParseUUIDPipe`; ORM parametreli sorgular |
| Bilgi sızıntısı | Tek tip hata gövdesi; üretimde yığın izi yok; `x-powered-by` kapalı; Swagger yalnızca geliştirmede |
| Taşıma | Üretimde HTTPS zorunlu, HSTS (preload), Secure çerezler |

## 4. Veri koruma ve KVKK

- **Alan şifreleme:** AES-256-GCM, anahtar kimliği önekli şifreli metin (`v1:...`), çoklu anahtar ile **döndürme** (`DATA_ENCRYPTION_KEYS`, `DATA_ENCRYPTION_ACTIVE_KEY`). MFA sırları, ileride belge anahtarları ve hassas notlar.
- **Maskeleme:** IP adresleri maskeli saklanır (IPv4 son oktet, IPv6 /48); denetim kaydı meta verisinde parola, belirteç, e-posta, telefon gibi alanlar otomatik redakte edilir.
- **Rıza kayıtları:** `user_consents` eklemeli, sürümlü (`CONSENT_VERSION`), kaynak ve maskeli IP ile. Kayıtta koşullar/KVKK beyanı zorunlu, pazarlama izni varsayılan **kapalı**. Öğrenci profili oluşturan veli için veli rızası kaydı.
- **WhatsApp:** yalnızca resmi Cloud API; işlem ve pazarlama izinleri ayrı ve açık rıza ile (Faz 5).
- **Zoom:** bulut kaydı **varsayılan kapalı**; açılması tüm tarafların açık rızasını gerektirecek (Faz 5).
- **Yapay zekâ:** ders özetleri yalnızca öğretmen onayından sonra veliye gider; `ai_processing` izni ayrı (Faz 7).
- **Ödeme:** kart verisi **asla** saklanmaz veya sunucudan geçmez; ödeme doğrulaması yalnızca sunucuda, imzalı webhook + sağlayıcı sorgusu ile; idempotent olay işleme (Faz 6).
- **Saklama/silme:** kullanıcı ve öğrenci yumuşak silinir; finansal kayıtlar yasal süre boyunca korunur. Veri dökümü ve silme talebi ekranları Faz 8.

## 5. Denetim kaydı

Giriş/çıkış/başarısız giriş, kilitlenme, parola ve MFA değişiklikleri, oturum iptali, yenileme belirteci yeniden kullanımı, öğrenci oluşturma/silme/giriş işlemleri, rıza değişiklikleri, öğretmen profil güncellemeleri, yönetici işlemleri (kullanıcı arama, durum/rol değişikliği, **denetim kaydını görüntüleme dahil**) `audit_logs` tablosuna istek kimliğiyle yazılır. Tablo veritabanı trigger'ı ile **yalnızca eklenebilir**.

## 6. Güvenlik testleri (otomatik)

`apps/api/test/*.e2e-spec.ts` ve `src/**/*.spec.ts`:
- JWT kurcalama, yanlış algoritma, süre aşımı; şifreleme/şifre çözme ve anahtar döndürme; TOTP penceresi
- Kilitleme, hesap numaralandırmaya kapalı yanıtlar
- Yenileme rotasyonu ve **çalıntı belirteç yeniden kullanımında oturumun düşmesi**, çalınan erişim belirtecinin çıkıştan sonra 401 alması
- CSRF eksik/yanlış belirteç ve yabancı Origin reddi
- IDOR: başka velinin öğrencisine okuma/yazma/silme → 404
- Rol sınırları (öğretmen → veli uç noktaları 403, öğrenci → ayarlar 403), MFA zorunluluğu
- Eklemeli tabloların UPDATE/DELETE reddi, çakışan rezervasyonun veritabanında reddi

## 7. Faz 8 güvenlik işleri
- Nonce tabanlı CSP (`'unsafe-inline'` stillerin kaldırılması) ve `strict-dynamic`.
- PostgreSQL RLS: öğrenci/veli verisi tablolarında oturum değişkeni (`app.user_id`) ile ikinci savunma katmanı.
- Redis tabanlı dağıtık hız sınırlama + IP itibar kontrolü.
- Bağımlılık taraması (CI'da `pnpm audit`, Dependabot), SAST, gizli bilgi taraması.
- Belge yüklemede virüs taraması, içerik türü sniffing'i, imzalı kısa ömürlü URL'ler (Faz 2'de başlar).
- Yedekleme şifreleme ve geri yükleme tatbikatı; olay müdahale planı.

## 8. Güvenlik açığı bildirimi
Güvenlik açıklarını herkese açık kanallardan değil, ekibin belirleyeceği güvenlik e-posta adresinden bildirin (yayın öncesi `security.txt` eklenecek).
