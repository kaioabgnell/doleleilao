/**
 * Servidor do site na Hostinger (app Node.js, configuração "Outro", arquivo de entrada
 * `apps/web/server.hostinger.mjs`; infra/hostinger/README.md). Faz o mesmo que `next start`, na
 * porta que a hospedagem passar em PORT (número ou socket). Fora da Hostinger, use `npm run dev`.
 */
import { createServer } from "node:http";
import next from "next";

process.env.DOLE_SHARED_HOSTING ??= "1";
process.env.NEXT_TELEMETRY_DISABLED ??= "1";

const port = process.env.PORT ?? "3000";
// Endereço público do site. Atrás do LiteSpeed (que cuida do HTTPS e fala com o Node por socket) o Next
// não descobre sozinho onde está: sem isto, as rotas do site se achavam em https://localhost:3000 (o
// "Sair" redirecionava para lá e a checagem de mesma origem recusava os envios do painel com 403).
const site = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000");
const app = next({
  dev: false,
  dir: import.meta.dirname,
  hostname: site.hostname,
  port: Number(site.port || (site.protocol === "https:" ? 443 : 80)),
});
const handle = app.getRequestHandler();

await app.prepare();
createServer((request, response) => handle(request, response)).listen(/^\d+$/.test(port) ? Number(port) : port, () => {
  console.log(`> Dole Leilão (site) ouvindo em ${port}`);
});
