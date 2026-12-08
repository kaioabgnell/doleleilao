import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { SeenSection } from "@/components/aovivo/seen-section";
import {
  AuctioneersSection,
  AuctioneersSkeleton,
  Chips,
  ChipsSkeleton,
  parseView,
  SellerCta,
  TopSections,
  TopSectionsSkeleton,
  UpcomingSection,
  UpcomingSkeleton,
} from "@/components/aovivo/sections";
import type { MarketCategoryKey } from "@/lib/api-types";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * As seções da página (RF-V04), na ordem do celular. A casca (título, topo) sai na hora; cada
 * seção espera os próprios dados atrás de um esqueleto do mesmo tamanho.
 */
export function AovivoSections({
  title,
  intro,
  hero,
  category,
  searchParams,
}: {
  title: string;
  intro: string;
  /** Abertura no lugar do título (só em `/aovivo`); o título vira o h1 dela. */
  hero?: ReactNode;
  category: MarketCategoryKey | null;
  searchParams: SearchParams;
}) {
  return (
    <>
      {hero}
      <div id="leiloes" className={`mx-auto w-full max-w-[1280px] scroll-mt-16 px-4 sm:px-6 ${hero ? "pt-6" : "pt-6 sm:pt-8"}`}>
        {hero ? (
          <h2 className="sr-only">{title}</h2>
        ) : (
          <>
            <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-balance sm:text-4xl">{title}</h1>
            <p className="mt-1.5 max-w-prose text-dl-ink-muted">{intro}</p>
          </>
        )}
        <div className={hero ? "" : "mt-5"}>
          <Suspense fallback={<ChipsSkeleton />}>
            <ChipsFor category={category} searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
      <Suspense fallback={<TopSectionsSkeleton />}>
        <TopFor category={category} searchParams={searchParams} />
      </Suspense>
      <SeenSection />
      <Suspense fallback={<UpcomingSkeleton />}>
        <UpcomingFor category={category} searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<AuctioneersSkeleton />}>
        <AuctioneersSection />
      </Suspense>
      <SellerCta />
    </>
  );
}

// As seções usam a hora atual ("Hoje", "Começa em…"): montadas na hora do pedido, nunca no pré-render.
async function ChipsFor({ category, searchParams }: { category: MarketCategoryKey | null; searchParams: SearchParams }) {
  await connection();
  return <Chips view={parseView(await searchParams, category)} />;
}

async function TopFor({ category, searchParams }: { category: MarketCategoryKey | null; searchParams: SearchParams }) {
  await connection();
  return <TopSections view={parseView(await searchParams, category)} />;
}

async function UpcomingFor({ category, searchParams }: { category: MarketCategoryKey | null; searchParams: SearchParams }) {
  await connection();
  return <UpcomingSection view={parseView(await searchParams, category)} />;
}
