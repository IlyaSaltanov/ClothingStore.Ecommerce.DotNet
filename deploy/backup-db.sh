#!/usr/bin/env bash
set -euo pipefail

# Резервная копия PostgreSQL магазина. Запускайте из корня репозитория.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ ! -f .env ]]; then
  echo "Нет файла .env" >&2
  exit 1
fi

set -a
# shellcheck disable=SC1091
source .env
set +a

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_DIR="${BACKUP_DIR:-$ROOT/backups}"
mkdir -p "$OUT_DIR"
OUT_FILE="$OUT_DIR/clothingstore-$STAMP.sql.gz"

docker compose -f docker-compose.yml -f docker-compose.server.yml exec -T postgres \
  pg_dump -U "${POSTGRES_USER:-postgres}" -d "${POSTGRES_DB:-clothingstore}" \
  | gzip > "$OUT_FILE"

echo "Сохранено: $OUT_FILE"
