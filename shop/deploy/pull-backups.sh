#!/usr/bin/env bash
# Серверийн backup-уудыг локал компьютерт татна (сервер устсан ч өгөгдөл үлдэнэ). Долоо хоногт нэг ажиллуулахад болно.
#   deploy/pull-backups.sh ubuntu@1.2.3.4
set -euo pipefail
HOST="${1:?Хэрэглээ: deploy/pull-backups.sh user@server}"
cd "$(dirname "$0")/.."
mkdir -p backups
rsync -az "$HOST:backups/" backups/
ls -lh backups | tail -5
