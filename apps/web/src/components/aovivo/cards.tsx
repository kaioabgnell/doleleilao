import Link from "next/link";
import { Gavel } from "lucide-react";
import type { DiscoveryAuction, DiscoveryAuctioneer } from "@/lib/api-types";
import { auctionHref, cardWhen, liveLine, memberSince, plural } from "@/lib/discovery-format";
import { LiveBadge, LiveDot, SponsoredLabel, SponsorTag, StoreLogo, VerifiedBadge } from "./badges";
import { StartsIn } from "./starts-in";

type Source = "sponsored" | "organic";

/** Atributos lidos pelo `ClickTracker` (T-46): conta o clique e guarda em "Procurados por você". */
function trackAttrs(auction: DiscoveryAuction, source?: Source) {
  return {
    "data-aovivo-auction": auction.id,
    "data-aovivo-source": source ?? (auction.sponsorship ? "sponsored" : "organic"),
    "data-aovivo-kind": "auction",
    "data-aovivo-store": auction.store.slug,
    "data-aovivo-ref": auction.slug,
  };
}

function Cover({ auction, priority, className, responsive = false }: { auction: DiscoveryAuction; priority?: boolean; className: string; responsive?: boolean }) {
  const img = "size-full object-cover transition-transform duration-300 ease-ui group-hover:scale-[1.03]";
  return (
    <span className={`relative block overflow-hidden bg-dl-page ${className}`}>
      {auction.cover ? (
        <picture>
          {/* Linha no celular (96 px): a miniatura; card no computador: a foto do card. */}
          {responsive ? <source media="(min-width: 1024px)" srcSet={auction.cover.url} /> : null}
          <img
            src={responsive ? auction.cover.thumb : auction.cover.url}
            alt=""
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            decoding="async"
            className={img}
          />
        </picture>
      ) : (
        <span className="grid size-full place-items-center text-dl-ink-muted">
          <Gavel aria-hidden className="size-7" />
        </span>
      )}
    </span>
  );
}

/** Data e hora, contagem regressiva nas próximas 24 h ou "Ao vivo · item 3 de 10". */
function When({ auction, tone = "light" }: { auction: DiscoveryAuction; tone?: "light" | "stage" }) {
  if (auction.status === "live") {
    return (
      <span className={`font-code text-xs font-medium tabular ${tone === "stage" ? "text-dl-lime" : "text-state-live"}`}>
        {liveLine(auction.current_position, auction.items_count)}
      </span>
    );
  }
  return (
    <time dateTime={auction.starts_at} className={`font-code text-xs ${tone === "stage" ? "text-dl-on-stage-muted" : "text-dl-ink-muted"}`}>
      <StartsIn iso={auction.starts_at} fallback={cardWhen(auction.starts_at)} />
    </time>
  );
}

function StoreLine({ auction, tone = "light" }: { auction: DiscoveryAuction; tone?: "light" | "stage" }) {
  return (
    <span className={`flex min-w-0 items-center gap-1.5 text-xs ${tone === "stage" ? "text-dl-on-stage-muted" : "text-dl-ink-muted"}`}>
      <StoreLogo store={auction.store} size={20} tone={tone} />
      <span className="truncate">{auction.store.name}</span>
      {auction.store.verified ? <VerifiedBadge compact tone={tone} /> : null}
    </span>
  );
}

/**
 * Card vertical (RF-V05): capa 4:3, loja, nome, quando e itens. O link cobre o card todo (só o
 * selo "Destaque" fica por cima). Diamante: mais largo no carrossel. Prata: borda e fundo realçados.
 */
export function AuctionCard({
  auction,
  section,
  priority = false,
  sponsoredRail = false,
  tone = "light",
  inRail = true,
}: {
  auction: DiscoveryAuction;
  /** Prefixo do id do popover: o mesmo leilão pode aparecer em duas seções. */
  section: string;
  priority?: boolean;
  sponsoredRail?: boolean;
  tone?: "light" | "stage";
  inRail?: boolean;
}) {
  const highlighted = auction.sponsorship === "silver";
  const width = inRail
    ? sponsoredRail
      ? "w-[85%] shrink-0 snap-start sm:w-[360px] lg:w-[calc((100%-3rem)/3)]"
      : "w-[72%] shrink-0 snap-start sm:w-[280px] lg:w-[calc((100%-4rem)/5)]"
    : "";
  const surface =
    tone === "stage"
      ? "bg-dl-stage-raised ring-dl-stage-line hover:ring-dl-lime/60"
      : highlighted
        ? "bg-dl-copper/[0.06] ring-dl-copper/40 hover:ring-dl-copper"
        : "bg-dl-card ring-dl-line hover:ring-dl-copper/50";

  return (
    <article
      className={`group relative flex flex-col overflow-hidden rounded-card ring-1 transition-[box-shadow,translate] duration-200 ease-ui hover:-translate-y-0.5 hover:shadow-md focus-within:ring-2 focus-within:ring-dl-copper ${surface} ${width}`}
    >
      <span className="relative">
        <Cover auction={auction} priority={priority} className="aspect-[4/3]" />
        <span className="absolute inset-x-2 top-2 flex items-start justify-between gap-2">
          {sponsoredRail ? <SponsoredLabel /> : <span />}
          {auction.status === "live" ? <LiveBadge /> : null}
        </span>
      </span>
      <span className="flex flex-1 flex-col gap-1.5 p-3">
        <StoreLine auction={auction} tone={tone} />
        <h3 className={`line-clamp-2 text-[15px] leading-snug font-semibold ${tone === "stage" ? "text-dl-on-stage" : "text-dl-ink"}`}>
          <Link
            href={auctionHref(auction.store.slug, auction.slug)}
            {...trackAttrs(auction, sponsoredRail ? "sponsored" : undefined)}
            className="outline-none after:absolute after:inset-0 after:content-['']"
          >
            {auction.name}
          </Link>
        </h3>
        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
          <When auction={auction} tone={tone} />
          <span aria-hidden className={tone === "stage" ? "text-dl-on-stage-muted" : "text-dl-ink-muted"}>
            ·
          </span>
          <span className={`text-xs ${tone === "stage" ? "text-dl-on-stage-muted" : "text-dl-ink-muted"}`}>{plural(auction.items_count, "item", "itens")}</span>
        </span>
        {auction.sponsorship ? (
          <span className="mt-auto pt-1">
            <SponsorTag id={`${section}-${auction.id}`} />
          </span>
        ) : null}
      </span>
    </article>
  );
}

/**
 * Linha (RF-V05): capa quadrada de 96 px à esquerda, na lista de próximos no celular. No computador
 * vira card (capa 4:3 em cima), na grade de 4 colunas.
 */
export function AuctionRow({ auction, section }: { auction: DiscoveryAuction; section: string }) {
  const highlighted = auction.sponsorship === "silver";
  return (
    <article
      className={`group relative flex gap-3 overflow-hidden rounded-card p-2 ring-1 transition-[box-shadow,translate] duration-200 ease-ui hover:shadow-md focus-within:ring-2 focus-within:ring-dl-copper lg:flex-col lg:gap-0 lg:p-0 lg:hover:-translate-y-0.5 ${
        highlighted ? "bg-dl-copper/[0.06] ring-dl-copper/40 hover:ring-dl-copper" : "bg-dl-card ring-dl-line hover:ring-dl-copper/50"
      }`}
    >
      <Cover auction={auction} responsive className="size-24 shrink-0 rounded-field lg:aspect-[4/3] lg:size-auto lg:w-full lg:rounded-none" />
      <span className="flex min-w-0 flex-1 flex-col gap-1 py-0.5 lg:gap-1.5 lg:p-3">
        <span className="hidden lg:block">
          <StoreLine auction={auction} />
        </span>
        <h3 className="line-clamp-2 text-[15px] leading-snug font-semibold text-dl-ink">
          <Link href={auctionHref(auction.store.slug, auction.slug)} {...trackAttrs(auction)} className="outline-none after:absolute after:inset-0 after:content-['']">
            {auction.name}
          </Link>
        </h3>
        <span className="lg:hidden">
          <StoreLine auction={auction} />
        </span>
        <span className="mt-auto flex flex-wrap items-center gap-x-1.5 gap-y-1">
          {auction.status === "live" ? (
            <span className="inline-flex items-center gap-1.5 font-code text-xs font-medium text-state-live">
              <LiveDot />
              Ao vivo
            </span>
          ) : (
            <time dateTime={auction.starts_at} className="font-code text-xs text-dl-ink-muted">
              <StartsIn iso={auction.starts_at} fallback={cardWhen(auction.starts_at).split(" · ").pop() ?? ""} />
            </time>
          )}
          <span aria-hidden className="text-dl-ink-muted">
            ·
          </span>
          <span className="text-xs text-dl-ink-muted">{plural(auction.items_count, "item", "itens")}</span>
          {auction.sponsorship ? <SponsorTag id={`${section}-${auction.id}`} /> : null}
        </span>
      </span>
    </article>
  );
}

/** Perfil do leiloeiro (RF-V06): logo, selo, histórico e "ao vivo agora" ou o próximo leilão. */
export function AuctioneerCard({ auctioneer, inRail = true }: { auctioneer: DiscoveryAuctioneer; inRail?: boolean }) {
  return (
    <article
      className={`group relative flex flex-col gap-3 rounded-card bg-dl-card p-4 ring-1 ring-dl-line transition-[box-shadow,translate] duration-200 ease-ui hover:-translate-y-0.5 hover:shadow-md hover:ring-dl-copper/50 focus-within:ring-2 focus-within:ring-dl-copper ${
        inRail ? "w-[72%] shrink-0 snap-start sm:w-[260px] lg:w-[calc((100%-4rem)/5)]" : ""
      }`}
    >
      <span className="flex items-center gap-3">
        <StoreLogo store={auctioneer} size={56} />
        <span className="min-w-0">
          <h3 className="truncate text-[15px] font-semibold text-dl-ink">
            <Link href={`/${auctioneer.slug}`} className="outline-none after:absolute after:inset-0 after:content-['']">
              {auctioneer.name}
            </Link>
          </h3>
          {auctioneer.verified ? <VerifiedBadge /> : null}
        </span>
      </span>
      <span className="text-sm text-dl-ink">
        {plural(auctioneer.auctions_held, "leilão", "leilões")} · {plural(auctioneer.items_sold, "arrematado", "arrematados")}
      </span>
      <span className="text-xs text-dl-ink-muted">
        Desde {memberSince(auctioneer.member_since)}
        {auctioneer.city ? ` · ${auctioneer.city}` : ""}
      </span>
      <span className="mt-auto border-t border-dl-line pt-3 text-xs">
        {auctioneer.live ? (
          <span className="inline-flex items-center gap-1.5 font-medium text-state-live">
            <LiveDot />
            Ao vivo agora
          </span>
        ) : auctioneer.next_starts_at ? (
          <span className="font-code text-dl-ink-muted tabular">Próximo: {cardWhen(auctioneer.next_starts_at)}</span>
        ) : (
          <span className="text-dl-ink-muted">Sem leilão marcado</span>
        )}
      </span>
    </article>
  );
}

/** Esqueletos do mesmo tamanho dos cards (sem pulo quando o conteúdo chega). */
export function CardSkeleton({ inRail = true, tone = "light" }: { inRail?: boolean; tone?: "light" | "stage" }) {
  const block = tone === "stage" ? "bg-dl-stage-line/60" : "bg-dl-line/60";
  return (
    <div
      aria-hidden
      className={`flex flex-col overflow-hidden rounded-card ring-1 ${tone === "stage" ? "bg-dl-stage-raised ring-dl-stage-line" : "bg-dl-card ring-dl-line"} ${
        inRail ? "w-[72%] shrink-0 sm:w-[280px] lg:w-[calc((100%-4rem)/5)]" : ""
      }`}
    >
      <div className={`aspect-[4/3] animate-pulse ${block}`} />
      <div className="flex flex-col gap-2 p-3">
        <div className={`h-4 w-28 animate-pulse rounded ${block}`} />
        <div className={`h-4 w-full animate-pulse rounded ${block}`} />
        <div className={`h-3 w-32 animate-pulse rounded ${block}`} />
      </div>
    </div>
  );
}

export function RowSkeleton() {
  return (
    <div aria-hidden className="flex gap-3 overflow-hidden rounded-card bg-dl-card p-2 ring-1 ring-dl-line lg:flex-col lg:gap-0 lg:p-0">
      <div className="size-24 shrink-0 animate-pulse rounded-field bg-dl-line/60 lg:aspect-[4/3] lg:size-auto lg:w-full lg:rounded-none" />
      <div className="flex flex-1 flex-col gap-2 py-1 lg:p-3">
        <div className="h-4 w-4/5 animate-pulse rounded bg-dl-line/60" />
        <div className="h-3 w-28 animate-pulse rounded bg-dl-line/60" />
        <div className="mt-auto h-3 w-24 animate-pulse rounded bg-dl-line/60" />
      </div>
    </div>
  );
}
