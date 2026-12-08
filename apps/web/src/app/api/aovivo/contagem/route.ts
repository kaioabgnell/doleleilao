import { getDiscoverySummary } from "@/lib/discovery";

/**
 * Faixa da home estática (RF-V16): quantos leilões estão ao vivo e marcados. Pedido depois do
 * `load`, como o "Ir para o painel" (D-51); vem do mesmo cache de 30 s da página Ao vivo.
 */
export async function GET() {
  const summary = await getDiscoverySummary();
  const counts = summary?.counts ?? { live: 0, today: 0, week: 0, total: 0 };
  return Response.json({ live: counts.live, total: counts.total }, { headers: { "Cache-Control": "public, max-age=30" } });
}
