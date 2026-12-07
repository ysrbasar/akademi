# Odak — Özel Ders Platformu

Türkiye için veli, öğretmen ve öğrenciyi güvenle buluşturan; öğrenci gelişimini ölçülebilir hâle getiren özel ders pazaryeri.

> **Durum:** Faz 1 tamamlandı (kurulum, tasarım sistemi, veritabanı, kimlik doğrulama, RBAC, profiller, ana sayfa, öğretmen arama, üç panel + panel turu, yönetim temel ekranları). Rezervasyon, Zoom, WhatsApp ve ödeme sonraki fazlarda; arayüzde “Faz N” rozetiyle açıkça işaretlidir, sahte veri veya sahte entegrasyon yoktur.

## En kolay yol: tek komut
Docker ve Node.js 22+ kurulu bir bilgisayarda (Windows'ta WSL veya Git Bash içinde):
```bash
cd ozel-ders
bash scripts/kurulum.sh
```
Betik veritabanını başlatır, gizli anahtarları üretir, kurar, demo veriyi yükler ve uygulamayı http://localhost:3000 adresinde açar. Giriş bilgilerini sonunda ekrana yazar.

## Hızlı başlangıç (elle)
```bash
docker compose up -d postgres
docker compose exec postgres createdb -U ozelders ozelders_test
pnpm install
cp apps/api/.env.example apps/api/.env          # gizli anahtarları üretin (dosyadaki komutlar)
cp apps/web/.env.example apps/web/.env.local
pnpm build:shared && pnpm db:migrate && pnpm db:seed
pnpm dev:api    # :4000
pnpm dev:web    # :3000
```

## Yapı
| Paket | İçerik |
|---|---|
| `packages/shared` | Zod şemaları, roller, para (kuruş), komisyon, rezervasyon durum makinesi |
| `apps/api` | NestJS 11 + Prisma 7 + PostgreSQL 16 (modüler monolit) |
| `apps/web` | Next.js 16 + React 19 + Tailwind 4 |

## Belgeler
- [Proje planı](docs/PROJECT_PLAN.md) — analiz, kullanıcı yolculukları, ekran haritası, fazlar
- [Mimari](docs/ARCHITECTURE.md) · [Veritabanı](docs/DATABASE_SCHEMA.md) · [Güvenlik](docs/SECURITY.md) · [API](docs/API_SPEC.md)
- [Entegrasyonlar](docs/INTEGRATIONS.md) · [Kurulum ve dağıtım](docs/DEPLOYMENT.md) · [Kullanıcı rehberleri](docs/USER_GUIDES.md)

## Testler
```bash
pnpm --filter @odak/shared test     # 38 birim testi
pnpm --filter @odak/api test        # 70 test (birim + gerçek PostgreSQL ile e2e)
pnpm --filter @odak/web test:e2e    # 6 Playwright testi (masaüstü + mobil), çalışan sunucular gerekir
```
