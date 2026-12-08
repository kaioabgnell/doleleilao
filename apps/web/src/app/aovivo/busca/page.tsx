import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuctionCard, AuctioneerCard, CardSkeleton } from "@/components/aovivo/cards";
import { UpcomingSection } from "@/components/aovivo/sections";
import { Gavel } from "lucide-react";
import type { DiscoveryItem } from "@/lib/api-types";
import { searchDiscovery } from "@/lib/discovery";
import { auctionHref, cardWhen, productHref } from "@/lib/discovery-format";

export const metadata: Metadata = {
  title: { absolute: "Busca | Leilões ao vivo | Dole Leilão" },
  robots: { index: false, follow: true },
};

/** Resultados da busca (RF-V08): Itens, Leilões e Leiloeiros. Diamante primeiro, com "Patrocinado". */
export default function SearchPage({ searchParams }: PageProps<"/aovivo/busca">) {
  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 pt-6 sm:px-6 sm:pt-8">
      <Suspense fallback={<ResultsSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Results({ searchParams }: { searchParams: PageProps<"/aovivo/busca">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 80);

  if (q.length < 2) {
    return (
      <>
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight sm:text-4xl">Buscar leilões</h1>
        <p className="mt-1.5 text-dl-ink-muted">Digite pelo menos 2 letras no campo de busca, lá em cima.</p>
      </>
    );
  }

  const results = await searchDiscovery(q);
  const empty = results.items.length + results.auctions.length + results.auctioneers.length === 0;

  return (
    <>
      <nav aria-label="Você está em" className="text-sm text-dl-ink-muted">
        <Link href="/aovivo" className="underline-offset-4 hover:text-dl-ink hover:underline">
          Leilões ao vivo
        </Link>{" "}
        <span aria-hidden>/</span> Busca
      </nav>
      <h1 className="mt-2 text-[28px] leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
        {empty ? <>Nada encontrado para “{q}”</> : <>Resultados para “{q}”</>}
      </h1>

      {empty ? (
        <>
          <p className="mt-1.5 max-w-prose text-dl-ink-muted">
            Procuramos nos itens, leilões e leiloeiros que estão ao vivo ou marcados. Tente outra palavra ou veja os próximos leilões.
          </p>
          <div className="-mx-4 sm:-mx-6">
            <UpcomingSection view={{ category: null, quando: null, pages: 1 }} />
          </div>
        </>
      ) : null}

      {results.items.length > 0 ? (
        <section aria-labelledby="itens-h" className="pt-8">
          <h2 id="itens-h" className="mb-4 text-xl font-semibold tracking-tight sm:text-2xl">
            Itens
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 lg:gap-4">
            {results.items.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      ) : null}

      {results.auctions.length > 0 ? (
        <section aria-labelledby="leiloes-h" className="pt-10">
          <h2 id="leiloes-h" className="mb-4 text-xl font-semibold tracking-tight sm:text-2xl">
            Leilões
          </h2>
          <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4 lg:gap-4">
            {results.auctions.map((a) => (
              <AuctionCard key={a.id} auction={a} section="busca" inRail={false} sponsoredRail={a.sponsorship === "diamond"} />
            ))}
          </div>
        </section>
      ) : null}

      {results.auctioneers.length > 0 ? (
        <section aria-labelledby="busca-leiloeiros-h" className="pt-10">
          <h2 id="busca-leiloeiros-h" className="mb-4 text-xl font-semibold tracking-tight sm:text-2xl">
            Leiloeiros
          </h2>
          <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4 lg:gap-4 xl:grid-cols-5">
            {results.auctioneers.map((s) => (
              <AuctioneerCard key={s.slug} auctioneer={s} inRail={false} />
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}

/** Item de leilão: leva à página do produto na loja (com "Participar do leilão", T-40). */
function ItemCard({ item }: { item: DiscoveryItem }) {
  const a = item.auction;
  const href = item.product_slug ? productHref(a.store.slug, item.product_slug) : auctionHref(a.store.slug, a.slug);
  const live = a.status === "live";
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-card bg-dl-card ring-1 ring-dl-line transition-[box-shadow,translate] duration-200 ease-ui hover:-translate-y-0.5 hover:shadow-md hover:ring-dl-copper/50 focus-within:ring-2 focus-within:ring-dl-copper">
      <span className="relative block aspect-square overflow-hidden bg-dl-page">
        {item.thumb ? (
          // eslint-disable-next-line @next/next/no-img-element -- variante WebP já gerada pela API (imagens sem otimização do Next)
          <img src={item.thumb} alt="" loading="lazy" decoding="async" className="size-full object-cover transition-transform duration-300 ease-ui group-hover:scale-[1.03]" />
        ) : (
          <span className="grid size-full place-items-center text-dl-ink-muted">
            <Gavel aria-hidden className="size-6" />
          </span>
        )}
        {a.sponsorship === "diamond" ? (
          <span className="absolute top-2 left-2 rounded-full bg-dl-stage/85 px-2 py-0.5 text-[11px] font-medium text-dl-on-stage">Patrocinado</span>
        ) : null}
      </span>
      <span className="flex flex-1 flex-col gap-1 p-2.5">
        <h3 className="line-clamp-2 text-sm leading-snug font-medium text-dl-ink">
          <Link
            href={href}
            data-aovivo-auction={a.id}
            data-aovivo-source={a.sponsorship ? "sponsored" : "organic"}
            data-aovivo-kind={item.product_slug ? "product" : "auction"}
            data-aovivo-store={a.store.slug}
            data-aovivo-ref={item.product_slug ?? a.slug}
            className="outline-none after:absolute after:inset-0 after:content-['']"
          >
            {item.title}
          </Link>
        </h3>
        <span className="truncate text-xs text-dl-ink-muted">{a.store.name}</span>
        <span className={`mt-auto font-code text-xs tabular ${live ? "font-medium text-state-live" : "text-dl-ink-muted"}`}>
          {live ? "● Ao vivo" : cardWhen(a.starts_at)}
        </span>
      </span>
    </article>
  );
}

function ResultsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Carregando">
      <div className="h-9 w-72 animate-pulse rounded bg-dl-line/60" />
      <div className="mt-8 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4 lg:gap-4">
        {[0, 1, 2, 3].map((i) => (
          <CardSkeleton key={i} inRail={false} />
        ))}
      </div>
    </div>
  );
}
