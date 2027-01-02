#!/usr/bin/env bash
set -euo pipefail

# Явное применение миграций. При обычном старте API делает это само.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

docker compose -f docker-compose.yml -f docker-compose.server.yml exec -T api \
  curl -fsS http://127.0.0.1:8080/health

echo "API отвечает. Миграции применяются при старте контейнера api."
echo "Если нужно повторить только миграции, перезапустите сервис:"
echo "  docker compose -f docker-compose.yml -f docker-compose.server.yml restart api"
