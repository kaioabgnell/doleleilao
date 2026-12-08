import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDiscoverySummary } from "@/lib/discovery";
import { MARKET_CATEGORIES, marketCategory } from "@/lib/market-categories";
import { AovivoSections } from "@/components/aovivo/aovivo-sections";

/** As 12 categorias são fixas (D-69): a casca de cada uma sai pronta no build. */
export function generateStaticParams() {
  return MARKET_CATEGORIES.map((c) => ({ categoria: c.key }));
}

/** Categoria sem leilão (aberta pelo endereço): a página mostra o aviso e fica fora do Google. */
async function hasAuctions(key: string): Promise<boolean> {
  const summary = await getDiscoverySummary();
  return summary?.categories.some((c) => c.key === key) ?? true;
}

export async function generateMetadata({ params }: PageProps<"/aovivo/[categoria]">): Promise<Metadata> {
  const { categoria } = await params;
  const category = marketCategory(categoria);
  if (!category) return {};
  return {
    title: { absolute: `Leilões de ${category.name.toLowerCase()} ao vivo | Dole Leilão` },
    description: `Leilões de ${category.name.toLowerCase()} acontecendo agora e os próximos, de várias lojas. Entre e dê seu lance pelo celular.`,
    alternates: { canonical: `/aovivo/${category.key}` },
    robots: (await hasAuctions(category.key)) ? undefined : { index: false, follow: true },
  };
}

export default async function CategoryPage({ params, searchParams }: PageProps<"/aovivo/[categoria]">) {
  const { categoria } = await params;
  const category = marketCategory(categoria);
  if (!category) notFound();
  return (
    <AovivoSections
      title={category.name}
      intro={`Leilões de ${category.name.toLowerCase()} ao vivo e os próximos, de várias lojas.`}
      category={category.key}
      searchParams={searchParams}
    />
  );
}
