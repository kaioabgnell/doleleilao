# Produção na Hostinger (hospedagem compartilhada)

Decisão em [D-64](../../specs/10-decisoes.md). O Dole Leilão roda num plano **Premium Web Hosting** da Hostinger (CloudLinux, sem root), e não num VPS. Este guia explica o que roda onde, como o deploy funciona e o que fazer quando algo muda.

## O que roda onde

| Peça | Onde | Como |
|---|---|---|
| Site (Next.js) | `doleleilao.com.br`, app Node.js da Hostinger | Publicado pela própria Hostinger a partir do branch `producao`. Build: `npm run build:hostinger`. Servidor: `apps/web/server.hostinger.mjs` |
| API (Laravel) | `api.doleleilao.com.br` (passa pela CDN da Hostinger) | Código em `~/apps/doleleilao` (clone do repositório). A pasta do subdomínio (`~/domains/doleleilao.com.br/public_html/api`) é um link para `apps/api/public` |
| Banco | MariaDB 11.8 da Hostinger | Banco `uXXXXXXXXX_doleleilao`, usuário `uXXXXXXXXX_userdoleleilao` |
| WebSocket | **Pusher** (cluster `sa1`, São Paulo) | Substitui o Reverb, que precisa de processo contínuo. O cliente do site é o mesmo (protocolo Pusher) |
| Relógio dos leilões, fila, agendador | `infra/hostinger/supervisor.sh`, iniciado pelo cron do hPanel | O supervisor fica sempre ligado e relança cada processo assim que ele sai. O cron só o sobe de novo se ele morrer |
| Cache, fila, sessão | Banco (cache e fila) e arquivo (sessão) | Não há Redis na hospedagem compartilhada |
| Presença na loja (D-60) | Cache em arquivo (`PRESENCE_STORE=file`) | Fora do banco, como pede a D-60 |
| Fotos | `apps/api/storage/app/public`, servidas em `api.doleleilao.com.br/storage` | Ficam fora do Git e sobrevivem aos deploys |

## Deploy (push na `main`)

```
git push origin main
  → CI (.github/workflows/ci.yml): tokens, typecheck, ESLint, build, Pint, PHPStan, Deptrac,
    testes da API no MySQL 8.4 e no MariaDB 11.8
  → só com o CI verde, Deploy (.github/workflows/deploy.yml):
      1. SSH no servidor: checkout do commit testado + infra/hostinger/deploy.sh
         (composer install, migrations, cache de config/rotas, reinício da fila, health check)
      2. git push do commit para o branch `producao`
  → a Hostinger vê o push em `producao`, faz o build do site e publica (2 a 3 minutos)
```

Teste quebrado não vai para o ar. Para rodar o deploy de novo sem push: **Actions → Deploy → Run workflow**.

O deploy só roda com a variável do repositório `DEPLOY_ENABLED=true`. Ele precisa destes **secrets** (Settings → Secrets and variables → Actions). O repositório é público, então nada que identifica o servidor fica no código:

| Secret | Valor |
|---|---|
| `HOSTINGER_HOST` | IP do servidor (hPanel → Avançado → Acesso SSH) |
| `HOSTINGER_PORT` | `65002` |
| `HOSTINGER_USER` | `uXXXXXXXXX` |
| `HOSTINGER_SSH_KEY` | Chave privada só do deploy (a pública fica em `~/.ssh/authorized_keys` do servidor) |
| `HOSTINGER_KNOWN_HOSTS` | Saída de `ssh-keyscan -p 65002 <IP>` |

Se o IP do servidor mudar (troca de data center, por exemplo), atualize `HOSTINGER_HOST` e `HOSTINGER_KNOWN_HOSTS`.

## Configuração do app Node.js (hPanel)

Sites → doleleilao.com.br → configurações de build:

| Campo | Valor |
|---|---|
| Repositório / branch | `kaioabgnell/doleleilao`, branch **`producao`** |
| Configuração predefinida | **Outro** |
| Versão do Node | 24.x |
| Diretório raiz | `./` (o site usa os pacotes do monorepo, que só existem a partir da raiz) |
| Comando de construção | `npm run build:hostinger` |
| Diretório de saída | vazio |
| Arquivo de entrada | `apps/web/server.hostinger.mjs` |

Variáveis de ambiente do app (usadas no build e no servidor; as `NEXT_PUBLIC_*` entram no build):

| Variável | Valor |
|---|---|
| `API_URL` | `https://api.doleleilao.com.br/api/v1` |
| `NEXT_PUBLIC_SITE_URL` | `https://doleleilao.com.br` |
| `NEXT_PUBLIC_REVERB_APP_KEY` | chave (`key`) do app no Pusher |
| `NEXT_PUBLIC_REVERB_HOST` | `ws-sa1.pusher.com` |
| `NEXT_PUBLIC_REVERB_PORT` | `443` |
| `NEXT_PUBLIC_REVERB_SCHEME` | `https` |
| `REVALIDATE_SECRET` | o mesmo da API |
| `BFF_SECRET` | o mesmo da API |
| `DOLE_SHARED_HOSTING` | `1` |

Os nomes `NEXT_PUBLIC_REVERB_*` ficaram por compatibilidade: o cliente fala o protocolo Pusher, e o Pusher é só outro servidor desse protocolo.

O `NEXT_PUBLIC_SITE_URL` também diz ao Next o endereço público dele (`server.hostinger.mjs`). Atrás do LiteSpeed, sem isso, as rotas do site se achavam em `https://localhost:3000`: o "Sair" redirecionava para lá, e os envios do painel (logo, banners) levavam 403 na checagem de mesma origem.

Segredos da API (banco, Pusher, Sequenzy) ficam só no `.env` da API **no servidor** (`~/apps/doleleilao/apps/api/.env`), não nas variáveis do app Node.js. Depois de mudar: `php artisan optimize && php artisan queue:restart`.

## Por que o build é diferente aqui

A conta aceita só cerca de 75 processos e threads ao mesmo tempo, e o servidor mostra 64 núcleos. O Turbopack abre processos auxiliares do Node para o CSS, e cada processo do Node abre threads conforme o número de núcleos, então o build estoura o limite (`uv_thread_create`, `EAGAIN`). O `build-site.sh` resolve assim:

- usa o **webpack** (`next build --webpack`), e o Tailwind passa pelo PostCSS, o mesmo caminho do desenvolvimento;
- prende o build a 2 núcleos (`taskset -c 0,1`);
- usa 1 worker na geração das páginas (`DOLE_SHARED_HOSTING=1` → `experimental.cpus = 1`);
- desliga a otimização de imagens do Next (o `sharp` abriria dezenas de threads). As fotos dos produtos já saem otimizadas da API (T-13).

## Cron (hPanel → Avançado → Cron Jobs)

Um só, a cada minuto:

```
* * * * * /bin/bash $HOME/apps/doleleilao/infra/hostinger/cron.sh
```

Como o cron da Hostinger se comporta (medido em 30/11/2026): ele **não dispara de novo enquanto houver processo vivo da execução anterior**, mesmo desligado com `setsid`, e não mata processos longos. Por isso não dá para revezar processos de 60 s pelo cron: sobrava ~1 minuto sem relógio a cada volta. O desenho que funciona:

- `cron.sh` sobe o `supervisor.sh` com trava (`flock -n`). Com ele vivo, o cron fica quieto;
- o `supervisor.sh` mantém três laços: relógio (`auction:clock --max-seconds=600`), fila (`queue:work --max-time=600`) e agendador (`schedule-loop.sh`, que roda o `schedule:run` na virada de cada minuto). Cada processo sai depois de 10 min e é relançado em 1 s, já com o código do último deploy;
- o `deploy.sh` pede para o relógio e o worker saírem na hora (SIGTERM / `queue:restart`), e o supervisor relança;
- se o supervisor morrer, o cron o sobe de novo no minuto seguinte. Mudou o `supervisor.sh`? Encerre o atual (`pkill -f '[s]upervisor.sh'`) para o cron subir a versão nova.

Para ver o que está rodando: `ps -eo etimes,args | grep -E '[s]upervisor|[a]rtisan'`.

## Primeira instalação da API (uma vez, por SSH)

```bash
git clone https://github.com/kaioabgnell/doleleilao.git ~/apps/doleleilao
cd ~/apps/doleleilao/apps/api
cp ../../infra/hostinger/api.env.example .env      # e preencher as senhas
/opt/alt/php84/usr/bin/php /usr/local/bin/composer2.phar install --no-dev -o
/opt/alt/php84/usr/bin/php artisan key:generate
bash ../../infra/hostinger/deploy.sh                # migrations, cache, link das fotos, health
# subdomínio → public da API (guardar o que a Hostinger criou)
mv ~/domains/doleleilao.com.br/public_html/api ~/domains/doleleilao.com.br/public_html/api.hostinger
ln -s ~/apps/doleleilao/apps/api/public ~/domains/doleleilao.com.br/public_html/api
```

No servidor use sempre o PHP 8.4 (`/opt/alt/php84/usr/bin/php`): o `php` padrão do terminal é 8.3. No site da API, quem escolhe o 8.4 é o `apps/api/public/.htaccess` (`AddHandler application/x-lsphp84`, só no LiteSpeed). Sem ele, o subdomínio roda no 8.3 da conta e a API responde 500.

A pasta do subdomínio (`public_html/api`) fica **dentro** da pasta do site. Sem cuidado, `doleleilao.com.br/api/...` (login, painel, CEP, revalidação: rotas do Next.js) cairia no Laravel. Por isso o `.htaccess` da API só manda para o `index.php` os pedidos do host `api.*` (e `localhost`). Os outros não acham arquivo e seguem para o Next.js.

O cron do hPanel pode rodar antes das migrations da primeira instalação: o relógio registra erros de "tabela não existe" até o banco ficar pronto. Depois disso, o log fica limpo.

## Limites desta hospedagem

- **Pusher gratuito:** 100 conexões simultâneas e 200 mil mensagens por dia. Acima disso, plano pago do Pusher, ou um VPS com o Reverb.
- **CPU, memória e processos** da conta são compartilhados com o outro site do plano (meloandsantos.com).
- A meta da Fase 8 (5 lotes × 500 pessoas) pede um VPS. Para voltar ao desenho original ([04](../../specs/04-arquitetura.md#hospedagem-e-infraestrutura-v1)) basta configuração: `BROADCAST_CONNECTION=reverb`, Redis em cache, fila e presença, e Supervisor no lugar do cron. O código é o mesmo.
