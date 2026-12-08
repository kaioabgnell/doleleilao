import { NextResponse, type NextRequest } from "next/server";
import type { DiscoveryResults } from "@/lib/api-types";
import { api } from "@/lib/api";

/** Sugestões da busca da página Ao vivo (RF-V07): até 3 itens, leilões e leiloeiros, a partir de 2 letras. */
export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return NextResponse.json({ items: [], auctions: [], auctioneers: [] } satisfies DiscoveryResults);

  const result = await api<DiscoveryResults>(`/discovery/suggest?q=${encodeURIComponent(q)}`);
  if (!result.ok) return NextResponse.json({ items: [], auctions: [], auctioneers: [] }, { status: result.status === 429 ? 429 : 200 });

  // O navegador guarda cada termo por 60 s (voltar a digitar o mesmo não pede de novo).
  return NextResponse.json(result.data, { headers: { "Cache-Control": "private, max-age=60" } });
}
