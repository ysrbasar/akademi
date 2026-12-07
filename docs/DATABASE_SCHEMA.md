# Veritabanı Şeması

PostgreSQL 16 · Prisma 7 · 65 tablo · 35 enum. Kaynak: `apps/api/prisma/schema.prisma`, el yazımı kısıtlar: `apps/api/prisma/migrations/20261207045200_integrity_constraints/migration.sql`.

## Genel kurallar
- Birincil anahtarlar **UUIDv7** (zamana göre sıralı, indeks dostu); `audit_logs` için `bigserial`.
- Tablo/sütun adları `snake_case` (`@map`), Prisma modelleri `PascalCase`.
- Zamanlar `timestamptz(3)`, **UTC**. Görüntüleme `Europe/Istanbul`.
- Para **tam sayı kuruş** (`*_kurus`), para birimi `TRY` (check kısıtı).
- Kişisel/gizli alanlar uygulama katmanında AES-256-GCM ile şifreli (`*_enc` sütunları, anahtar kimliği önekli; anahtar döndürme destekli).
- Silme: kullanıcı ve öğrenci için **yumuşak silme** (`deleted_at`/`status`), finansal ve denetim kayıtları için **hiç silme yok**.

## Tablolar (alanlara göre)

### Kimlik ve hesaplar
| Tablo | Amaç |
|---|---|
| `users` | Tüm hesaplar. E-posta (küçük harf) veya kullanıcı adı zorunlu, telefon E.164, parola argon2id özeti, MFA sırrı şifreli, başarısız giriş sayacı + kilit zamanı, durum (active/suspended/deleted) |
| `user_roles` | Çoklu rol (parent, teacher, student, support, admin, super_admin); kim atadı |
| `user_sessions` | Cihaz oturumu: maskeli IP, cihaz etiketi, son görülme, MFA doğrulandı mı, iptal zamanı + nedeni |
| `refresh_tokens` | Yenileme belirtecinin **SHA-256 özeti**, aile/oturum, kullanıldı zamanı, yerine geçen (rotasyon ve yeniden kullanım tespiti) |
| `auth_tokens` | E-posta doğrulama / parola sıfırlama tek kullanımlık belirteç özetleri, son kullanma |
| `user_preferences` | Bildirim kanalı tercihleri |
| `user_consents` | KVKK/ticari ileti izinleri — **yalnızca eklenir** (trigger), sürüm + kaynak + maskeli IP |
| `onboarding_progress` | Kullanıcı × tur: adım, durum |

### Veli ve öğrenci
| Tablo | Amaç |
|---|---|
| `parent_profiles` | Veli profili |
| `student_profiles` | Öğrenci: ad, isteğe bağlı soyad, doğum tarihi, sınıf, hedef, okul türü, not, bağlı giriş hesabı (`user_id`, isteğe bağlı) |
| `student_guardians` | Öğrenci ↔ veli (birden fazla veli desteklenir), birincil veli işareti |
| `student_learning_goals`, `student_subjects` | Hedefler ve ders ilgileri (Faz 3) |

### Öğretmen
| Tablo | Amaç |
|---|---|
| `teacher_profiles` | Slug, başlık, tanıtım, yöntem, deneyim, il/ilçe, ders şekli, saatlik ücret, deneme ücreti, ders süreleri, rozet bayrakları, puan istatistikleri, **ranking_score**, yayın durumu |
| `teacher_educations` | Eğitim geçmişi, doğrulandı mı |
| `teacher_verifications` | 6 adım: email, phone, identity, education, additional, admin_approval × durum + herkese açık not + iç not |
| `teacher_documents` | Belge meta verisi, depo anahtarı (şifreli), inceleme durumu (Faz 2) |
| `teacher_subjects`, `teacher_grade_levels`, `teacher_exam_goals` | Verdiği dersler/seviyeler/hedefler |
| `teacher_student_relations` | Öğretmen–öğrenci ilişkisi ve kaynağı (platform / öğretmenin getirdiği → %4 komisyon) |

### Katalog
`categories`, `subjects`, `grade_levels`, `learning_outcomes` (kazanımlar).

### Takvim ve rezervasyon
| Tablo | Amaç |
|---|---|
| `availability_rules` | Haftalık müsaitlik (gün 1–7, dakika aralığı) |
| `availability_exceptions` | Tatil/izin/ek müsaitlik |
| `bookings` | Rezervasyon: öğretmen, öğrenci, ödeyen veli, tür (deneme/ders/paket), başlangıç-bitiş, fiyat anlık görüntüsü, durum |
| `booking_status_history` | Durum geçişleri — **yalnızca eklenir** |
| `trial_assessments` | Tanışma dersi sonrası seviye ve plan önerisi |
| `lesson_sessions`, `lesson_attendance` | Gerçekleşen ders ve katılım |
| `lesson_notes` | Ders sonrası özet; yapay zekâ taslağı ve öğretmen onay durumu ayrı |
| `homework`, `homework_submissions` | Ödev ve teslim |

### Ödeme ve finans
| Tablo | Amaç |
|---|---|
| `payment_transactions` | Sağlayıcı bağımsız ödeme kaydı; brüt, komisyon oranı/tutarı, sağlayıcı kesintisi, öğretmen neti (negatif olamaz, check) — komisyon kırılımı bir kez yazılınca **tutar ve kırılım değiştirilemez** (trigger) |
| `payment_webhook_events` | Ham olay + imza doğrulama sonucu, **idempotency** (sağlayıcı olay kimliği benzersiz) |
| `refunds`, `payouts`, `invoices` | İade, öğretmen ödemesi, fatura |
| `commission_rules` | Kademeli oranlar (bps), geçerlilik aralığı |
| `commissions` | Ders bazında hesaplanan komisyon — **yalnızca eklenir** |
| `teacher_earnings` | Hakediş; satırlar silinemez, tutar ve taraflar değiştirilemez — düzeltme ters kayıtla (trigger) |

### Entegrasyonlar
`zoom_meetings`, `zoom_webhook_events`, `whatsapp_contacts`, `whatsapp_consents` (yalnızca eklenir), `whatsapp_templates`, `whatsapp_messages`, `whatsapp_webhook_events`, `notification_jobs` (bekleyen işler için kısmi indeks), `notifications`.

### Gelişim ve değerlendirme
`progress_reports`, `progress_metrics`, `student_assessments`, `assessment_results`, `learning_progress`, `reviews` (yalnızca tamamlanmış rezervasyona bağlı; yayın durumu), `favorites`.

### Destek ve sistem
`support_tickets`, `support_messages`, `audit_logs` (**yalnızca eklenir**), `system_settings`, `feature_flags`, `seo_pages`.

## Bütünlük kısıtları (veritabanı düzeyinde)

| Kısıt | Ne sağlar |
|---|---|
| `bookings_teacher_no_overlap`, `bookings_student_no_overlap` | `btree_gist` **exclusion constraint**: aynı öğretmenin veya aynı öğrencinin `pending_payment / confirmed / rescheduled` durumundaki rezervasyonları zaman olarak çakışamaz. Uygulama hatası veya yarış koşulu olsa bile çift rezervasyon imkânsız. |
| `bookings_time_range_chk` | Bitiş > başlangıç, en fazla 4 saat |
| `users_login_identifier_chk` | E-posta veya kullanıcı adından biri zorunlu |
| `users_email_lower_chk`, `users_username_lower_chk` | Küçük harf zorunlu (benzersizlik büyük/küçük harf duyarsız) |
| `users_phone_e164_chk` | Telefon E.164 biçimi |
| `teacher_*_chk` | Slug biçimi, deneyim 0–60, ücret aralığı, puan 0–5, en az bir ders şekli, ders süreleri 15–240 dk |
| `payment_breakdown_chk` | Ödeme kırılımındaki tutarlar negatif olamaz, oran 0–10000 bps |
| `commission_rule_*_chk` | Oran 0–10000 bps, kademe aralığı ve geçerlilik tutarlı |
| `odak_forbid_mutation` trigger | `audit_logs`, `booking_status_history`, `commissions`, `user_consents`, `whatsapp_consents` için UPDATE/DELETE engellenir |
| `teacher_earnings_guard` | Hakediş satırı silinemez; tutar/taraf değiştirilemez (yalnızca durum güncellenir) |
| `payment_snapshot_guard` | Komisyon kırılımı yazılmış ödemenin tutarı ve kırılımı değiştirilemez |

## Migration ve seed
```bash
pnpm --filter @odak/api db:migrate     # prisma migrate deploy
pnpm --filter @odak/api db:seed        # referans veri + (env ile) süper yönetici + (SEED_DEMO=true) demo veri
```
Seed idempotent'tir (upsert). Demo veri üretimde (`NODE_ENV=production`) asla yüklenmez; demo hesapların e-postaları `@demo.odak.local` alan adındadır.

## Üretim veritabanı rolleri (öneri)
- `odak_migrator`: şema sahibi, yalnızca CI/CD migration adımında.
- `odak_app`: uygulama; tablolarda SELECT/INSERT/UPDATE/DELETE, şema değişikliği yok. Eklemeli tablolarda trigger'a ek olarak UPDATE/DELETE yetkisi de geri alınabilir.
- `odak_readonly`: raporlama/analitik, yalnızca SELECT, kişisel veri içeren sütunlar için görünüm (view) üzerinden.
- Satır düzeyi güvenlik (RLS) Faz 8'de değerlendirilecek (bkz. SECURITY.md).
