import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type {
  DiscoveryAuction,
  DiscoveryAuctioneer,
  DiscoveryPage,
  DiscoveryResults,
  DiscoverySummary,
  MarketCategoryKey,
} from "./api-types";
import { api } from "./api";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000/api/v1";

/**
 * Dados da página Ao vivo (D-67). As listas ficam 30 s no cache do site com a tag `aovivo`, que a
 * API descarta quando algo dela muda (patrocínio, lote, loja). `expire` curto: as seções são
 * montadas na hora do pedido (com esqueleto), não no build. A busca não entra no cache: vai com o
 * IP de quem busca (limite por pessoa na API).
 */
async function cached<T>(path: string): Promise<T | null> {
  const response = await fetch(`${API_URL}${path}`, { headers: { Accept: "application/json" } }).catch(() => null);
  if (!response?.ok) return null;
  return (await response.json()) as T;
}

export type DiscoveryWhen = "today" | "week";

export async function getDiscoverySummary(): Promise<DiscoverySummary | null> {
  "use cache";
  cacheTag("aovivo");
  cacheLife({ stale: 30, revalidate: 30, expire: 120 });
  return cached<DiscoverySummary>("/discovery/summary");
}

/** Anúncios patrocinados (só Diamante, em rodízio). `total` conta todos, para o "Ver todos". */
export async function getSponsored(category: MarketCategoryKey | null, limit = 12): Promise<{ data: DiscoveryAuction[]; total: number }> {
  "use cache";
  cacheTag("aovivo");
  cacheLife({ stale: 30, revalidate: 30, expire: 120 });
  const query = new URLSearchParams({ limit: String(limit) });
  if (category) query.set("category", category);
  const result = await cached<{ data: DiscoveryAuction[]; total?: number }>(`/discovery/sponsored?${query}`);
  return { data: result?.data ?? [], total: result?.total ?? result?.data.length ?? 0 };
}

export async function getDiscoveryAuctions(
  status: "live" | "upcoming",
  filters: { when?: DiscoveryWhen | null; category?: MarketCategoryKey | null; cursor?: string | null; limit?: number } = {},
): Promise<DiscoveryPage<DiscoveryAuction>> {
  "use cache";
  cacheTag("aovivo");
  cacheLife({ stale: 30, revalidate: 30, expire: 120 });
  const query = new URLSearchParams({ status });
  if (filters.when) query.set("when", filters.when);
  if (filters.category) query.set("category", filters.category);
  if (filters.cursor) query.set("cursor", filters.cursor);
  if (filters.limit) query.set("limit", String(filters.limit));
  return (await cached<DiscoveryPage<DiscoveryAuction>>(`/discovery/auctions?${query}`)) ?? { data: [], total: 0, next_cursor: null };
}

export async function getDiscoveryAuctioneers(cursor: string | null = null, limit = 24): Promise<DiscoveryPage<DiscoveryAuctioneer>> {
  "use cache";
  cacheTag("aovivo");
  cacheLife({ stale: 30, revalidate: 30, expire: 120 });
  const query = new URLSearchParams({ limit: String(limit) });
  if (cursor) query.set("cursor", cursor);
  return (await cached<DiscoveryPage<DiscoveryAuctioneer>>(`/discovery/auctioneers?${query}`)) ?? { data: [], total: 0, next_cursor: null };
}

/** Resultados da busca (RF-V08). Fora do cache: cada pessoa conta no próprio limite. */
export async function searchDiscovery(q: string): Promise<DiscoveryResults> {
  const result = await api<DiscoveryResults>(`/discovery/search?q=${encodeURIComponent(q)}`);
  return result.ok ? result.data : { items: [], auctions: [], auctioneers: [] };
}
