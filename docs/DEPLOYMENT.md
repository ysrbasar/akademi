# Kurulum ve Dağıtım

## Gereksinimler
Node.js ≥ 22, pnpm 10, PostgreSQL 16 (btree_gist eklentisi), isteğe bağlı Redis 7 ve MinIO (docker-compose ile).

## Yerel geliştirme
```bash
cd ozel-ders
docker compose up -d postgres redis        # veya yerel PostgreSQL
docker compose exec postgres createdb -U ozelders ozelders_test   # API testleri için
pnpm install
cp apps/api/.env.example apps/api/.env      # JWT_ACCESS_SECRET ve DATA_ENCRYPTION_KEYS üretin (dosyadaki komutlar)
cp apps/web/.env.example apps/web/.env.local
pnpm build:shared
pnpm db:migrate
pnpm db:seed                                # SEED_DEMO=true ise demo veri
pnpm dev:api                                # http://localhost:4000  (OpenAPI: /api/docs)
pnpm dev:web                                # http://localhost:3000
```
Demo hesaplar (yalnızca `SEED_DEMO=true`, geliştirme): veli `veli@demo.odak.local`, öğrenci kullanıcı adı `ece.demo`, öğretmenler `*@demo.odak.local`; parola `Demo-Parola-2026`. Süper yönetici `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` ile oluşur ve ilk girişte MFA kurulumu zorunludur.

## Testler
```bash
pnpm --filter @odak/shared test            # birim (vitest)
pnpm --filter @odak/api test               # birim + e2e (jest; ayrı test veritabanı: ozelders_test)
# Playwright: önce API ve web'i production modunda başlatın
pnpm --filter @odak/api build && pnpm --filter @odak/api start
pnpm --filter @odak/web build && pnpm --filter @odak/web start
E2E_ADMIN_EMAIL=… E2E_ADMIN_PASSWORD=… pnpm --filter @odak/web test:e2e
```
API testleri test veritabanına `migrate deploy` + seed uygular ve her testten önce verileri `TRUNCATE` ile temizler. Test veritabanı URL'i `apps/api/test/setup-env.ts` içindedir.

## Üretim
- **Uygulamalar:** API (`node dist/main.js`) ve web (`next start`) ayrı süreçler/konteynerler; web, `API_INTERNAL_URL` ile API'ye iç ağdan erişir. Dışarıya yalnızca web (ve webhooks için API'nin `/api/webhooks/*` yolu) açılır.
- **Zorunlu ayarlar:** `NODE_ENV=production`, `COOKIE_SECURE=true`, `EMAIL_PROVIDER=smtp`, güçlü rastgele `JWT_ACCESS_SECRET`, `DATA_ENCRYPTION_KEYS`; uygulama bu kurallar sağlanmazsa başlamaz.
- **Migration:** dağıtım adımında `prisma migrate deploy` (`odak_migrator` rolüyle). Uygulama `odak_app` rolüyle çalışır (bkz. DATABASE_SCHEMA.md).
- **Ters vekil:** TLS sonlandırma, HSTS, `TRUST_PROXY` doğru sayıda; gerçek istemci IP'si maskeleme ve hız sınırlama için gerekli.
- **Gözlem:** `/api/health/live` (liveness), `/api/health/ready` (readiness, DB). Loglar istek kimliğiyle (`x-request-id`).
- **Yedek:** PostgreSQL günlük şifreli yedek + PITR; geri yükleme düzenli denenmeli.
- **Ölçek:** birden fazla API örneğinde Redis tabanlı hız sınırlama zorunlu (Faz 8).
- **Gizli bilgiler:** ortam değişkenleri bir sır yöneticisinden (ör. bulut sağlayıcının secret manager'ı) enjekte edilir; anahtar döndürme için `DATA_ENCRYPTION_KEYS`'e yeni anahtar eklenip `DATA_ENCRYPTION_ACTIVE_KEY` değiştirilir.
