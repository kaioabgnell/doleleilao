#!/usr/bin/env bash
# "Supervisor" da hospedagem compartilhada: mantém o relógio dos leilões, o worker da fila e o agendador
# sempre ligados, relançando cada um assim que ele sai. Quem o inicia é o cron.sh (com trava: só um por vez).
#
# Por que assim (medido em 30/11/2026): o cron da Hostinger não dispara de novo enquanto houver processo
# vivo da execução anterior, mesmo desligado com setsid. Revezar instâncias pelo cron deixava ~1 min sem
# relógio a cada volta. Com um supervisor que não termina, o cron só volta a agir se ele morrer, e aí o
# sobe de novo no minuto seguinte.
#
# Cada filho roda alguns minutos e sai: o processo novo carrega o código do último deploy. O deploy também
# pede para os filhos saírem na hora (deploy.sh); o supervisor relança em 1 s.
set -u

APP_DIR="${APP_DIR:-$HOME/apps/doleleilao}"
PHP="${PHP_BIN:-/opt/alt/php84/usr/bin/php}"
TURN=600   # segundos de cada processo filho antes de ser trocado por um novo

cd "$APP_DIR/apps/api" || exit 1

keep() {
  while true; do
    "$@" > /dev/null 2>&1 < /dev/null
    sleep 1
  done
}

keep "$PHP" artisan auction:clock --max-seconds="$TURN" --quiet &
keep "$PHP" artisan queue:work --max-time="$TURN" --sleep=1 --tries=3 --quiet &
keep /bin/bash "$APP_DIR/infra/hostinger/schedule-loop.sh" 10 &

wait
