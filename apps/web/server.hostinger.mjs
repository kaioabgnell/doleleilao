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
const app = next({ dev: false, dir: import.meta.dirname });
const handle = app.getRequestHandler();

await app.prepare();
createServer((request, response) => handle(request, response)).listen(/^\d+$/.test(port) ? Number(port) : port, () => {
  console.log(`> Dole Leilão (site) ouvindo em ${port}`);
});
