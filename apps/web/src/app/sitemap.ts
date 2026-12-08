import type { MetadataRoute } from "next";
import { getDiscoverySummary } from "@/lib/discovery";
import { SITE_URL } from "@/lib/site-url";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Página Ao vivo (RF-V17): a página, os leiloeiros e só as categorias com pelo menos 1 leilão.
  const summary = await getDiscoverySummary();
  const categories = (summary?.categories ?? []).map((c) => ({ url: `${SITE_URL}/aovivo/${c.key}`, changeFrequency: "hourly" as const, priority: 0.6 }));
  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/aovivo`, changeFrequency: "hourly", priority: 0.9 },
    { url: `${SITE_URL}/aovivo/leiloeiros`, changeFrequency: "daily", priority: 0.7 },
    ...categories,
    { url: `${SITE_URL}/cadastro`, changeFrequency: "yearly", priority: 0.6 },
    { url: `${SITE_URL}/privacidade`, changeFrequency: "yearly", priority: 0.3 },
  ];
}
