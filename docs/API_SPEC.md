# API Belirtimi (Faz 1)

Temel yol: `/api`. Geliştirmede etkileşimli OpenAPI arayüzü: `http://localhost:4000/api/docs` (üretimde kapalı).

## Ortak kurallar

- **Kimlik doğrulama:** HttpOnly çerezler (`odak_at` erişim, `odak_rt` yenileme). Tarayıcı istemcisi API'ye Next.js üzerinden aynı kaynaktan ulaşır.
- **CSRF:** `GET /api/auth/csrf` ile alınan belirteç, durum değiştiren her istekte `x-csrf-token` başlığında gönderilir; `Origin` site adresi olmalıdır.
- **Biçim:** JSON. Para tam sayı **kuruş**, zaman ISO-8601 **UTC**.
- **Hata gövdesi:**
  ```json
  { "statusCode": 400, "code": "VALIDATION_ERROR", "message": "Bilgileri kontrol edin.", "fieldErrors": { "email": ["Geçerli bir e-posta girin."] }, "requestId": "…" }
  ```
  Kodlar: `VALIDATION_ERROR` 400, `UNAUTHENTICATED` 401, `MFA_REQUIRED` 401 (girişte kod istenir), `FORBIDDEN` 403, `CSRF_INVALID` 403, `MFA_SETUP_REQUIRED` 403, `NOT_FOUND` 404, `CONFLICT` 409, `ACCOUNT_LOCKED` 423, `RATE_LIMITED` 429, `INTERNAL_ERROR` 500, `INTEGRATION_NOT_CONFIGURED` 503.
- **Sayfalama:** imleç tabanlı; yanıt `{ items, nextCursor }`, sonraki sayfa için `?cursor=`.
- **Yetki işaretleri:** 🌐 herkese açık · 🔑 oturum · 👪 veli · 🎓 öğretmen · 🧒 öğrenci · 🛡 personel (MFA zorunlu)

## Kimlik — `/api/auth`

| Yöntem | Yol | Yetki | Açıklama |
|---|---|---|---|
| GET | `/csrf` | 🌐 | CSRF belirteci (çerez + gövde) |
| POST | `/register` | 🌐 | `{ role: parent\|teacher, firstName, lastName, email, password, acceptTerms: true, marketingConsent? }` → 201 `{ user }` + çerezler. Öğretmende profil + doğrulama adımları oluşur |
| POST | `/login` | 🌐 | `{ identifier (e-posta/kullanıcı adı), password, mfaCode? }` → `{ user }` veya `401 MFA_REQUIRED`; kilitte `423` |
| POST | `/refresh` | 🌐 (yenileme çerezi) | Rotasyon; yeniden kullanımda oturum iptal |
| POST | `/logout` | 🔑 | Oturumu sunucuda iptal eder, çerezleri siler |
| GET | `/me` | 🔑 | Oturum kullanıcısı: `{ id, firstName, lastName, email, username, emailVerified, roles, mfaEnabled, mfaVerified, mfaSetupRequired, homePath }` |
| POST | `/verify-email` | 🌐 | `{ token }` |
| POST | `/resend-verification` | 🔑 | Doğrulama e-postasını yeniden gönderir |
| POST | `/forgot-password` | 🌐 | `{ email }` — her durumda aynı yanıt |
| POST | `/reset-password` | 🌐 | `{ token, password }` — tüm oturumları kapatır |
| POST | `/change-password` | 🔑 (öğrenci hariç) | `{ currentPassword, newPassword }` — diğer oturumları kapatır |
| GET | `/sessions` | 🔑 | Açık oturumlar `{ items: [{ id, deviceLabel, ipMasked, createdAt, lastSeenAt, current }] }` |
| DELETE | `/sessions/:id` | 🔑 | Başka bir oturumu kapatır (yalnızca kendi) |
| POST | `/sessions/revoke-others` | 🔑 | Bu cihaz dışındakileri kapatır |
| POST | `/mfa/setup` | 🔑 | `{ secret, otpauthUri }` (bekleyen sır şifreli saklanır) |
| POST | `/mfa/enable` | 🔑 | `{ code }` → yeni oturum + `{ user }` |
| POST | `/mfa/disable` | 🔑 (personel hariç) | `{ password, code }` |

## Kullanıcı — `/api/users/me`

| Yöntem | Yol | Yetki | Açıklama |
|---|---|---|---|
| GET | `/` | 🔑 | Hesap ayrıntısı |
| PATCH | `/` | 🔑 (öğrenci hariç) | `{ firstName?, lastName?, phone? (TR cep, null ile silinir) }` |
| GET/PUT | `/preferences` | 🔑 (PUT öğrenci hariç) | `{ notifyEmail, notifyWhatsapp, notifySms }`; WhatsApp/SMS için telefon şart |
| GET | `/consents` | 🔑 | Her türün son durumu |
| POST | `/consents` | 🔑 (öğrenci hariç) | `{ type: marketing_email\|whatsapp_transactional\|whatsapp_marketing\|ai_processing, granted }` — eklemeli kayıt |

## Veli → öğrenciler — `/api/parents/me/students` 👪

| Yöntem | Yol | Açıklama |
|---|---|---|
| GET | `/` | `{ items: Student[] }` |
| POST | `/` | `{ firstName, lastName?, birthDate (YYYY-AA-GG), gradeLevel, examGoal, schoolType?, notes? }` (en fazla 10 öğrenci) |
| GET | `/:id` | Tek öğrenci (sahiplik yoksa 404) |
| PATCH | `/:id` | Kısmi güncelleme |
| DELETE | `/:id` | Yumuşak silme; bağlı giriş kapatılır |
| POST | `/:id/login` | `{ username, password }` öğrenci girişi oluşturur |
| PUT | `/:id/login/password` | `{ password }` yeni parola; girişi yeniden açar, oturumları kapatır |
| POST | `/:id/login/disable` | Girişi kapatır, oturumları düşürür |

`Student`: `{ id, firstName, lastName, birthDate, age, gradeLevel, examGoal, schoolType, notes, avatarColor, login: { username, active } | null, createdAt }`

## Öğrenci — `/api/students` 🧒
| GET | `/me` | `{ id, firstName, gradeLevel, gradeLevelName, examGoal, avatarColor }` (veli notları dönmez) |
|---|---|---|

## Öğretmenler — `/api/teachers`

| Yöntem | Yol | Yetki | Açıklama |
|---|---|---|---|
| GET | `/` | 🌐 | Arama. Sorgu: `q, subject (slug), grade, exam, mode (online\|yuz_yuze), city, minPrice, maxPrice (kuruş), minExperience, verifiedOnly, sort (onerilen\|puan\|fiyat_artan\|fiyat_azalan\|deneyim), cursor, limit ≤ 30` → `{ items: TeacherCard[], nextCursor }` |
| GET | `/:slug` | 🌐 | Yayındaki profil + son yorumlar; görüntülenme sayısını artırır |
| GET | `/me/profile` | 🎓 | Kendi profili: tamamlanma `{ percent, missing[] }`, doğrulama adımları, rozetler, istatistik |
| PUT | `/me/profile` | 🎓 | `{ headline, bio, experienceYears, teachingStyle?, city?, district?, offersOnline, offersInPerson, hourlyRateKurus (≥ 10 000) }` |
| PUT | `/me/teaching` | 🎓 | `{ subjectIds[] (≤ 15), gradeLevels[], examGoals[] }` |

Herkese açık yanıtlar kişisel veri içermez: ad “Ad S.” biçiminde, e-posta/telefon yok.

## Katalog, ana sayfa, tur
| Yöntem | Yol | Yetki | Açıklama |
|---|---|---|---|
| GET | `/api/catalog` | 🌐 | Kategoriler + dersler, sınıf seviyeleri, hedefler |
| GET | `/api/public/home` | 🌐 | Öne çıkan öğretmenler, sayılar, popüler dersler, son yorumlar |
| GET | `/api/onboarding` | 🔑 | Rolüne uygun turların ilerlemesi |
| PUT | `/api/onboarding/:tourKey` | 🔑 | `{ stepIndex, status: in_progress\|completed\|skipped }` — yalnızca kendi rolünün turu |

## Yönetim — `/api/admin` 🛡

| Yöntem | Yol | Rol | Açıklama |
|---|---|---|---|
| GET | `/stats` | support, admin, super_admin | Kullanıcı/öğretmen/rezervasyon sayıları, entegrasyon durumu |
| GET | `/users` | support (maskeli), admin, super_admin | `q, role, status, cursor, limit` |
| PATCH | `/users/:id/status` | admin, super_admin | `{ status: active\|suspended, reason }`; askıya almada oturumlar kapanır |
| POST | `/users/:id/roles` | super_admin | `{ role, action: grant\|revoke, reason }`; oturumlar yenilenir |
| GET | `/audit-logs` | admin, super_admin | `action, actorUserId, entityId, cursor, limit`; görüntüleme de kayda geçer |

## Sağlık
| GET | `/api/health/live` | 🌐 | Süreç ayakta |
|---|---|---|---|
| GET | `/api/health/ready` | 🌐 | Veritabanı bağlantısı |
| GET | `/api/dev/outbox` | yalnızca geliştirme | `dev` e-posta modunda gönderilen e-postalar |

## Planlanan (Faz 2+)
`/api/teachers/me/documents`, `/api/admin/verifications`, `/api/availability`, `/api/bookings`, `/api/payments` + `/api/webhooks/{provider}`, `/api/webhooks/zoom`, `/api/webhooks/whatsapp`, `/api/lessons/:id/notes`, `/api/progress`, `/api/reviews`.
