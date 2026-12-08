"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Gavel } from "lucide-react";
import type { SeenFound } from "@/lib/api-types";
import { auctionHref, cardWhen, productHref } from "@/lib/discovery-format";
import { clearSeen, readSeen } from "@/lib/seen";
import { Rail } from "./rail";

/**
 * "Procurados por você" (RF-V11, T-45): os últimos leilões e produtos abertos neste aparelho que
 * ainda estão agendados ou ao vivo. O espaço já vem reservado pelo `<html data-seen>` (sem pulo).
 */
export function SeenSection() {
  const [found, setFound] = useState<SeenFound[] | null>(null);

  useEffect(() => {
    const refs = readSeen().map(({ kind, store, id }) => ({ kind, store, id }));
    if (refs.length === 0) return;
    const controller = new AbortController();
    fetch("/api/aovivo/procurados", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refs }),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? (res.json() as Promise<{ data: SeenFound[] }>) : { data: [] }))
      .then(({ data }) => {
        setFound(data);
        if (data.length === 0) delete document.documentElement.dataset.seen;
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  function clear() {
    clearSeen();
    setFound([]);
  }

  if (found !== null && found.length === 0) return null;

  return (
    <section aria-labelledby="procurados-h" className="aovivo-seen mx-auto w-full max-w-[1280px] px-4 pt-8 sm:px-6">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 id="procurados-h" className="text-lg font-semibold tracking-tight sm:text-xl">
          Procurados por você
        </h2>
        <button
          type="button"
          onClick={clear}
          className="inline-flex min-h-11 items-center px-1 text-sm font-medium text-dl-copper underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-dl-copper"
        >
          Limpar
        </button>
      </div>
      {found === null ? (
        <div className="flex gap-3 overflow-hidden" aria-busy="true" aria-label="Carregando">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="w-[120px] shrink-0">
              <div className="aspect-square animate-pulse rounded-card bg-dl-line/60" />
              <div className="mt-2 h-3.5 w-24 animate-pulse rounded bg-dl-line/60" />
              <div className="mt-1.5 h-3 w-16 animate-pulse rounded bg-dl-line/60" />
            </div>
          ))}
        </div>
      ) : (
        <Rail label="Procurados por você">
          {found.map((f) => (
            <MiniCard key={`${f.kind}:${f.store}:${f.id}`} found={f} />
          ))}
        </Rail>
      )}
    </section>
  );
}

function MiniCard({ found }: { found: SeenFound }) {
  const href = found.kind === "product" ? productHref(found.store, found.id) : auctionHref(found.store, found.id);
  const live = found.auction.status === "live";
  return (
    <Link
      href={href}
      data-aovivo-auction={found.auction.id}
      data-aovivo-source={found.auction.sponsorship ? "sponsored" : "organic"}
      data-aovivo-kind={found.kind}
      data-aovivo-store={found.store}
      data-aovivo-ref={found.id}
      className="group w-[120px] shrink-0 snap-start rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dl-copper"
    >
      <span className="relative block aspect-square overflow-hidden rounded-card bg-dl-card ring-1 ring-dl-line">
        {found.thumb ? (
          // eslint-disable-next-line @next/next/no-img-element -- variante WebP já gerada pela API (imagens sem otimização do Next)
          <img src={found.thumb} alt="" loading="lazy" decoding="async" className="size-full object-cover transition-transform duration-300 ease-ui group-hover:scale-[1.03]" />
        ) : (
          <span className="grid size-full place-items-center text-dl-ink-muted">
            <Gavel aria-hidden className="size-6" />
          </span>
        )}
      </span>
      <span className="mt-2 line-clamp-2 text-sm leading-snug font-medium text-dl-ink group-hover:text-dl-copper">{found.title}</span>
      <span className={`mt-0.5 block font-code text-xs tabular ${live ? "font-medium text-state-live" : "text-dl-ink-muted"}`}>
        {live ? "● Ao vivo" : cardWhen(found.auction.starts_at)}
      </span>
    </Link>
  );
}
