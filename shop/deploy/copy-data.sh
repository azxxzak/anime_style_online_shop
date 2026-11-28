#!/usr/bin/env bash
# Локал SQLite-ийн бараа, ангилал, тохиргоо, ажилтан, зургийг сервер рүү НЭГ УДАА хуулна (анхны deploy-ийн дараа шууд).
#   deploy/copy-data.sh ubuntu@1.2.3.4              # захиалга, хэрэглэгчгүй
#   deploy/copy-data.sh ubuntu@1.2.3.4 --with-orders
# Серверийн Postgres хоосон байх ёстой (үгүй бол скрипт зогсоно).
set -euo pipefail
HOST="${1:?Хэрэглээ: deploy/copy-data.sh user@server [--with-orders]}"
shift
DIR="${REMOTE_DIR:-anime-shop}"
PORT="${TUNNEL_PORT:-55433}"
cd "$(dirname "$0")/.."

remote_env() { ssh "$HOST" "grep -E '^$1=' $DIR/deploy/.env | head -1 | cut -d= -f2-"; }
PW="$(remote_env POSTGRES_PASSWORD)"
[ -n "$PW" ] || { echo "Сервер дээрх POSTGRES_PASSWORD-ийг уншиж чадсангүй"; exit 1; }

# Postgres зөвхөн серверийн 127.0.0.1-д нээлттэй тул SSH tunnel-ээр холбогдоно
SOCK="$(mktemp -u /tmp/shop-tunnel.XXXXXX)"
ssh -M -S "$SOCK" -fN -o ExitOnForwardFailure=yes -L "$PORT:127.0.0.1:5432" "$HOST"
trap 'ssh -S "$SOCK" -O exit "$HOST" 2>/dev/null || true' EXIT

TARGET_DATABASE_URL="postgres://shop:$PW@127.0.0.1:$PORT/shop" pnpm -s copy-to-postgres "$@"

if [ -n "$(remote_env S3_BUCKET)" ]; then
  echo "Сервер R2/S3 ашиглаж байна: зургийг S3_* утгуудтай 'pnpm copy-to-postgres --media-only'-оор хуулна уу."
else
  echo "Зургийг серверийн media volume руу хуулж байна..."
  COPYFILE_DISABLE=1 tar --no-xattrs -C media -cf - . | ssh "$HOST" "cd $DIR/deploy && docker compose exec -T app tar -C /data/media -xf -"
  echo "Зураг хуулагдлаа."
fi
