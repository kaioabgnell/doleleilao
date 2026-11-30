#!/usr/bin/env bash
# Agendador do Laravel sem depender do cron pontual (relançado pelo supervisor.sh).
# Espera a virada do minuto e roda o schedule:run, N vezes. A instância seguinte começa logo depois da
# última volta desta e também espera a próxima virada, então nenhum minuto roda duas vezes nem fica sem.
# Uso: schedule-loop.sh <voltas>
set -u

APP_DIR="${APP_DIR:-$HOME/apps/doleleilao}"
PHP="${PHP_BIN:-/opt/alt/php84/usr/bin/php}"
turns="${1:-3}"

cd "$APP_DIR/apps/api" || exit 1

for _ in $(seq 1 "$turns"); do
  sleep $((60 - 10#$(date +%S)))
  "$PHP" artisan schedule:run > /dev/null 2>&1
done
