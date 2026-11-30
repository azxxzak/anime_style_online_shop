#!/usr/bin/env bash
# Production (Vercel + Neon) дээрх ажилтны нууц үгийг шинээр тавина. shop/ хавтаснаас ажиллуулна:
#   scripts/reset-admin-password.sh
# Vercel-ийн production env-ийг түр файлд татаж, ажилласны дараа устгана.
set -euo pipefail
cd "$(dirname "$0")/.."

tmp=$(mktemp)
trap 'rm -f "$tmp"' EXIT
vercel env pull "$tmp" --environment production --yes >/dev/null

set -a
# shellcheck disable=SC1090
. "$tmp"
set +a

# Нууц үгийн hash-д PAYLOAD_SECRET хэрэглэгддэггүй; Vercel дээр sensitive тул татагддаггүй
DATABASE_URL="$DATABASE_URL_UNPOOLED" PAYLOAD_SECRET="${PAYLOAD_SECRET:-reset-only}" \
  pnpm -s payload run src/reset-admin-password.ts
