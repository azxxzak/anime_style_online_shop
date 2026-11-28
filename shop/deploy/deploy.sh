#!/usr/bin/env bash
# Кодыг сервер рүү хуулж, image-ийг дахин build хийгээд асаана. Локал компьютерээс ажиллуулна:
#   deploy/deploy.sh ubuntu@1.2.3.4
# Серверийн deploy/.env, өгөгдөл (Postgres, зураг) хөндөгдөхгүй.
set -euo pipefail
HOST="${1:?Хэрэглээ: deploy/deploy.sh user@server}"
DIR="${REMOTE_DIR:-anime-shop}"
cd "$(dirname "$0")/.."

rsync -az --delete \
  --exclude node_modules --exclude .next --exclude /.env --exclude '/.env.*' \
  --exclude '*.db' --exclude '*.db-*' --exclude /media --exclude /backups \
  --exclude /deploy/.env --exclude test-results --exclude playwright-report \
  --exclude tsconfig.tsbuildinfo --exclude .DS_Store \
  ./ "$HOST:$DIR/"

ssh "$HOST" "cd $DIR/deploy && test -f .env || { echo 'Сервер дээр $DIR/deploy/.env алга (.env.example-ээс хуулж бөглөнө)'; exit 1; } \
  && docker compose up -d --build && docker image prune -f >/dev/null && docker compose ps"
