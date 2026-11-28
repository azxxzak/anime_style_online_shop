#!/usr/bin/env bash
# Сервер дээр өдөр бүр cron-оор ажиллана (DEPLOY.md): Postgres-ийн dump болон зургийн архив, 14 хоног хадгална.
#   crontab: 30 3 * * * $HOME/anime-shop/deploy/backup.sh >> $HOME/backups/backup.log 2>&1
set -euo pipefail
cd "$(dirname "$0")"
OUT="${BACKUP_DIR:-$HOME/backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
mkdir -p "$OUT"
TS="$(date +%Y%m%d-%H%M)"

docker compose exec -T db pg_dump -U shop -d shop -Fc > "$OUT/db-$TS.dump.tmp"
mv "$OUT/db-$TS.dump.tmp" "$OUT/db-$TS.dump"
docker compose exec -T app tar -C /data/media -czf - . > "$OUT/media-$TS.tar.gz.tmp"
mv "$OUT/media-$TS.tar.gz.tmp" "$OUT/media-$TS.tar.gz"

find "$OUT" -maxdepth 1 \( -name 'db-*.dump' -o -name 'media-*.tar.gz' \) -mtime +"$KEEP_DAYS" -delete
echo "$(date '+%F %T') backup: db-$TS.dump, media-$TS.tar.gz"
