#!/usr/bin/env bash
# Cron do hPanel, a cada minuto:
#   * * * * * /bin/bash $HOME/apps/doleleilao/infra/hostinger/cron.sh
#
# Sobe o supervisor.sh (relógio dos leilões, fila e agendador sempre ligados) se ele não estiver rodando.
# Com ele vivo, a trava faz este script sair na hora (e a Hostinger nem dispara o cron, veja supervisor.sh).
set -u

APP_DIR="${APP_DIR:-$HOME/apps/doleleilao}"
LOCKS="$HOME/.doleleilao"
mkdir -p "$LOCKS"

exec flock -n "$LOCKS/supervisor.lock" /bin/bash "$APP_DIR/infra/hostinger/supervisor.sh"
