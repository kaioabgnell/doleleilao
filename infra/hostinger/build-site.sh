#!/usr/bin/env bash
# Build do site na Hostinger: é o "comando de construção" do app Node.js (`npm run build:hostinger`).
# A conta limita processos e threads (CloudLinux) e o servidor mostra 64 núcleos, então:
# - webpack em vez do Turbopack (o Turbopack abre processos auxiliares do Node que a conta recusa);
# - tudo preso a 2 núcleos (taskset), para os pools de threads do Node e do SWC nascerem pequenos;
# - 1 worker na coleta das páginas (DOLE_SHARED_HOSTING=1 → experimental.cpus = 1, next.config.ts).
set -euo pipefail

export DOLE_SHARED_HOSTING=1
export NEXT_TELEMETRY_DISABLED=1

pin=()
if command -v taskset > /dev/null 2>&1; then
  pin=(taskset -c 0,1)
fi

npm run build -w @doleleilao/design-tokens
${pin[@]+"${pin[@]}"} npm run build:webpack -w web
