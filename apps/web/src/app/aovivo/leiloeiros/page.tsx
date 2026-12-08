import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuctioneerCard } from "@/components/aovivo/cards";
import { getDiscoveryAuctioneers } from "@/lib/discovery";

export const metadata: Metadata = {
  title: { absolute: "Leiloeiros | Leilões ao vivo | Dole Leilão" },
  description: "Lojas que fazem leilão ao vivo na Dole Leilão: quem está ao vivo agora, quem tem leilão marcado e quantos itens cada uma já vendeu.",
  alternates: { canonical: "/aovivo/leiloeiros" },
};

const PAGE = 24;

/** Todos os leiloeiros listados (RF-V14), 24 por vez com "Ver mais". O patrocínio não muda a ordem. */
export default function AuctioneersPage({ searchParams }: PageProps<"/aovivo/leiloeiros">) {
  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 pt-6 sm:px-6 sm:pt-8">
      <nav aria-label="Você está em" className="text-sm text-dl-ink-muted">
        <Link href="/aovivo" className="underline-offset-4 hover:text-dl-ink hover:underline">
          Leilões ao vivo
        </Link>{" "}
        <span aria-hidden>/</span> Leiloeiros
      </nav>
      <h1 className="mt-2 text-[28px] leading-tight font-semibold tracking-tight sm:text-4xl">Leiloeiros</h1>
      <p className="mt-1.5 max-w-prose text-dl-ink-muted">Quem está ao vivo aparece primeiro, depois quem tem leilão marcado.</p>
      <Suspense fallback={<GridSkeleton />}>
        <Auctioneers searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Auctioneers({ searchParams }: { searchParams: PageProps<"/aovivo/leiloeiros">["searchParams"] }) {
  await connection(); // "Próximo: sáb, 19/12" usa a data de hoje
  const sp = await searchParams;
  const pages = typeof sp.mais === "string" ? Math.min(10, Math.max(1, Number.parseInt(sp.mais, 10) || 1)) : 1;
  const all = [];
  let cursor: string | null = null;
  let more = false;
  for (let i = 0; i < pages; i++) {
    const page = await getDiscoveryAuctioneers(cursor, PAGE);
    all.push(...page.data);
    cursor = page.next_cursor;
    more = cursor !== null;
    if (!more) break;
  }

  if (all.length === 0) {
    return <p className="mt-8 text-dl-ink-muted">Nenhum leiloeiro por aqui ainda.</p>;
  }

  return (
    <>
      <div className="mt-6 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4 lg:gap-4 xl:grid-cols-5">
        {all.map((s) => (
          <AuctioneerCard key={s.slug} auctioneer={s} inRail={false} />
        ))}
      </div>
      {more ? (
        <div className="mt-6 flex justify-center">
          <Link
            href={`/aovivo/leiloeiros?mais=${pages + 1}`}
            scroll={false}
            className="inline-flex min-h-11 items-center rounded-full border border-dl-line bg-dl-card px-6 text-sm font-semibold text-dl-ink transition-colors duration-150 hover:border-dl-copper hover:text-dl-copper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dl-copper"
          >
            Ver mais leiloeiros
          </Link>
        </div>
      ) : null}
    </>
  );
}

function GridSkeleton() {
  return (
    <div aria-busy="true" aria-label="Carregando" className="mt-6 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4 lg:gap-4 xl:grid-cols-5">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="h-[196px] animate-pulse rounded-card bg-dl-line/60" />
      ))}
    </div>
  );
}
