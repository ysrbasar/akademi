#!/usr/bin/env bash
# Odak — tek komutla yerel kurulum ve çalıştırma.
# Gerekenler: Docker, Node.js 22+. (pnpm yoksa corepack ile otomatik etkinleşir.)
# Kullanım:  cd ozel-ders && bash scripts/kurulum.sh
set -euo pipefail
cd "$(dirname "$0")/.."

say() { printf '\n\033[1;34m▶ %s\033[0m\n' "$1"; }
fail() { printf '\n\033[1;31m✖ %s\033[0m\n' "$1"; exit 1; }

command -v docker >/dev/null || fail "Docker bulunamadı. https://docs.docker.com/get-docker/ adresinden kurun."
command -v node >/dev/null || fail "Node.js bulunamadı. https://nodejs.org adresinden 22 veya üstünü kurun."
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 22 ] || fail "Node.js 22 veya üstü gerekli (şu an: $(node -v))."
if ! command -v pnpm >/dev/null; then say "pnpm etkinleştiriliyor"; corepack enable && corepack prepare pnpm@10.28.0 --activate; fi

say "Veritabanı başlatılıyor (Docker)"
docker compose up -d postgres
for i in $(seq 1 30); do docker compose exec -T postgres pg_isready -U ozelders -d ozelders >/dev/null 2>&1 && break; sleep 1; done
docker compose exec -T postgres psql -U ozelders -d ozelders -tc "SELECT 1 FROM pg_database WHERE datname='ozelders_test'" | grep -q 1 \
  || docker compose exec -T postgres createdb -U ozelders ozelders_test

if [ ! -f apps/api/.env ]; then
  say "Ortam dosyası oluşturuluyor (gizli anahtarlar bu bilgisayarda üretilir)"
  JWT=$(node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))")
  KEY=$(node -e "console.log('v1:'+require('crypto').randomBytes(32).toString('base64'))")
  ADMIN_PW="Yonetici-$(node -e "console.log(require('crypto').randomBytes(6).toString('hex'))")"
  sed -e "s#^JWT_ACCESS_SECRET=.*#JWT_ACCESS_SECRET=$JWT#" \
      -e "s#^DATA_ENCRYPTION_KEYS=.*#DATA_ENCRYPTION_KEYS=$KEY#" \
      -e "s#^SEED_ADMIN_EMAIL=.*#SEED_ADMIN_EMAIL=yonetici@odak.local#" \
      -e "s#^SEED_ADMIN_PASSWORD=.*#SEED_ADMIN_PASSWORD=$ADMIN_PW#" \
      -e "s#^SEED_DEMO=.*#SEED_DEMO=true#" \
      apps/api/.env.example > apps/api/.env
fi
[ -f apps/web/.env.local ] || cp apps/web/.env.example apps/web/.env.local

say "Paketler kuruluyor"
pnpm install
say "Derleniyor"
pnpm build:shared
pnpm --filter @odak/api build
say "Veritabanı tabloları ve demo veri"
pnpm db:migrate
pnpm db:seed
pnpm --filter @odak/web build

ADMIN_PW=$(grep '^SEED_ADMIN_PASSWORD=' apps/api/.env | cut -d= -f2-)
cat <<MSG

✅ Kurulum tamam. Uygulama başlıyor → http://localhost:3000  (durdurmak için Ctrl+C)

  Veli      : veli@demo.odak.local   /  Demo-Parola-2026
  Öğrenci   : ece.demo               /  Demo-Parola-2026
  Yönetici  : yonetici@odak.local    /  $ADMIN_PW   (ilk girişte iki adımlı doğrulama kurulur)
  E-postalar: gönderilmez, http://localhost:4000/api/dev/outbox adresinde görünür

MSG

trap 'kill 0' EXIT
pnpm --filter @odak/api start &
pnpm --filter @odak/web start &
wait
