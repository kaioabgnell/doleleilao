import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuctionCard, CardSkeleton } from "@/components/aovivo/cards";
import { getSponsored } from "@/lib/discovery";
import { marketCategory } from "@/lib/market-categories";

export const metadata: Metadata = {
  title: { absolute: "Anúncios patrocinados | Leilões ao vivo | Dole Leilão" },
  description: "Leilões em destaque de várias lojas, ao vivo e agendados. Entre e dê seu lance pelo celular.",
  alternates: { canonical: "/aovivo/patrocinados" },
  // Lista de anúncios que muda a cada 30 s: fora do Google.
  robots: { index: false, follow: true },
};

/** Até onde a lista vai (limite da API). */
const MAX = 60;

/** "Ver todos" de Anúncios patrocinados: todos os Diamante agendados e ao vivo, em grade. */
export default function SponsoredPage({ searchParams }: PageProps<"/aovivo/patrocinados">) {
  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 pt-6 sm:px-6 sm:pt-8">
      <nav aria-label="Você está em" className="text-sm text-dl-ink-muted">
        <Link href="/aovivo" className="underline-offset-4 hover:text-dl-ink hover:underline">
          Leilões ao vivo
        </Link>{" "}
        <span aria-hidden>/</span> Anúncios patrocinados
      </nav>
      <h1 className="mt-2 text-[28px] leading-tight font-semibold tracking-tight sm:text-4xl">Anúncios patrocinados</h1>
      <p className="mt-1.5 max-w-prose text-dl-ink-muted">Leilões em destaque: o leiloeiro pagou para aparecer aqui. Ao vivo e agendados, de várias lojas.</p>
      <Suspense fallback={<GridSkeleton />}>
        <Sponsored searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Sponsored({ searchParams }: { searchParams: PageProps<"/aovivo/patrocinados">["searchParams"] }) {
  await connection(); // "Começa em…" usa a hora atual
  const sp = await searchParams;
  const category = typeof sp.categoria === "string" ? marketCategory(sp.categoria) : null;
  const { data } = await getSponsored(category?.key ?? null, MAX);

  if (data.length === 0) {
    return (
      <p className="mt-8 text-dl-ink-muted">
        Nenhum leilão patrocinado agora.{" "}
        <Link href="/aovivo" className="font-medium text-dl-copper underline-offset-4 hover:underline">
          Ver todos os leilões
        </Link>
      </p>
    );
  }

  return (
    <div className="mt-6 grid grid-cols-1 gap-3 pb-4 min-[480px]:grid-cols-2 lg:grid-cols-3 lg:gap-4">
      {data.map((a, i) => (
        <AuctionCard key={a.id} auction={a} section="pat-todos" priority={i < 3} sponsoredRail inRail={false} />
      ))}
    </div>
  );
}

function GridSkeleton() {
  return (
    <div aria-busy="true" aria-label="Carregando" className="mt-6 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3 lg:gap-4">
      {Array.from({ length: 6 }, (_, i) => (
        <CardSkeleton key={i} inRail={false} />
      ))}
    </div>
  );
}
