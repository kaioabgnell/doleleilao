#!/usr/bin/env bash
# Tarefas contínuas da API na hospedagem compartilhada (sem Supervisor). Um cron no hPanel, a cada minuto:
#   * * * * * /bin/bash $HOME/apps/doleleilao/infra/hostinger/cron.sh
#
# - agendador do Laravel (lembretes, alertas, limpezas);
# - relógio dos leilões: roda 60 s e sai; o cron seguinte espera o anterior terminar (flock) e continua,
#   então há sempre um relógio rodando. Dois relógios ao mesmo tempo também seriam seguros (SKIP LOCKED);
# - worker da fila (e-mails, fotos): mesma ideia do relógio.
set -u

APP_DIR="${APP_DIR:-$HOME/apps/doleleilao}"
PHP="${PHP_BIN:-/opt/alt/php84/usr/bin/php}"
LOCKS="$HOME/.doleleilao"

cd "$APP_DIR/apps/api" || exit 1
mkdir -p "$LOCKS"

"$PHP" artisan schedule:run > /dev/null 2>&1 &

flock -w 20 "$LOCKS/clock.lock" \
  "$PHP" artisan auction:clock --max-seconds=60 --quiet > /dev/null 2>&1 &

flock -w 20 "$LOCKS/queue.lock" \
  "$PHP" artisan queue:work --max-time=60 --sleep=1 --tries=3 --quiet > /dev/null 2>&1 &

wait
