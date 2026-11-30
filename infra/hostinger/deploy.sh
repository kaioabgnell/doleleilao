#!/usr/bin/env bash
# Deploy da API na Hostinger. Roda no servidor, chamado pelo GitHub Actions (.github/workflows/deploy.yml)
# depois do CI verde na main, com o repositório já no commit do deploy:
#   cd ~/apps/doleleilao && git fetch origin && git checkout -f <sha> && bash infra/hostinger/deploy.sh
# O site (Next.js) é publicado pela própria Hostinger a partir do branch `producao` (ver README.md).
set -euo pipefail

APP_DIR="${APP_DIR:-$HOME/apps/doleleilao}"
PHP="${PHP_BIN:-/opt/alt/php84/usr/bin/php}"
COMPOSER="${COMPOSER_PHAR:-/usr/local/bin/composer2.phar}"
API_DIR="$APP_DIR/apps/api"

cd "$API_DIR"
echo "==> API em $(git rev-parse --short HEAD)"

"$PHP" "$COMPOSER" install --no-dev --optimize-autoloader --no-interaction --no-progress

# As fotos ficam em storage/app/public e saem por /storage (link dentro de public/).
[ -L public/storage ] || "$PHP" artisan storage:link

"$PHP" artisan migrate --force
"$PHP" artisan optimize
# Código novo no relógio e na fila já: o supervisor.sh (iniciado pelo cron) relança cada um em 1 s.
# O relógio termina a volta em andamento (SIGTERM) e o worker termina o trabalho atual.
"$PHP" artisan queue:restart
pkill -TERM -u "$(id -un)" -f "^$PHP artisan auction:clock" || true

APP_URL="$(grep -E '^APP_URL=' .env | tail -n 1 | cut -d= -f2- | tr -d '"')"
echo "==> Saúde: $APP_URL/api/v1/health"
for attempt in 1 2 3 4 5; do
  if curl -fsS --max-time 10 "$APP_URL/api/v1/health"; then
    echo
    echo "==> API no ar"
    exit 0
  fi
  sleep 3
done
echo "!! A API não respondeu ao health check" >&2
exit 1
