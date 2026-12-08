"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";
import { Gavel, X } from "lucide-react";
import { channels } from "@doleleilao/realtime-contract";
import { LiveBadge } from "@/components/auction/status-badges";
import type { Auction, AuctionState } from "@/lib/api-types";
import { useChannel, useRealtimeClient } from "@/lib/use-realtime";

export type LiveBarAuction = Pick<Auction, "id" | "slug" | "name" | "items_count" | "cover">;

/* Fechou a barra: ela some até o fim da sessão do navegador, só para aquele leilão. */
const dismissedKey = (id: string) => `dl:barra-ao-vivo:${id}`;
const listeners = new Set<() => void>();

function readDismissed(id: string): boolean {
  try {
    return sessionStorage.getItem(dismissedKey(id)) === "1";
  } catch {
    return false;
  }
}

function saveDismissed(id: string): void {
  try {
    sessionStorage.setItem(dismissedKey(id), "1");
  } catch {
    // sem armazenamento (aba anônima, bloqueio): a barra fecha só nesta página
  }
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Degradê com as cores do leiloeiro. As 10 cores da paleta passam 4,5:1 com texto branco
 * (packages/design-tokens), e misturar duas delas, ou escurecer, mantém o contraste.
 */
const gradient: CSSProperties = {
  backgroundImage: [
    "radial-gradient(90% 160% at 100% 0%, color-mix(in oklab, var(--store-accent) 70%, transparent) 0%, transparent 62%)",
    "radial-gradient(60% 120% at 0% 100%, color-mix(in oklab, var(--store-primary) 55%, black) 0%, transparent 70%)",
    "linear-gradient(105deg, color-mix(in oklab, var(--store-primary) 80%, black) 0%, var(--store-primary) 46%, color-mix(in oklab, var(--store-primary) 45%, var(--store-accent)) 100%)",
  ].join(", "),
};

/* A mesma altura na barra e no espaço reservado no fim da página (o rodapé não fica por baixo). */
const height = "h-[calc(9.5rem+env(safe-area-inset-bottom))] @3xl:h-[calc(170px+env(safe-area-inset-bottom))]";

/**
 * Barra fixa no rodapé da loja enquanto um leilão está ao vivo: capa, nome e o botão para entrar
 * no auditório. Some quando o leilão encerra (evento `auction.finished`, ou o estado buscado ao
 * assinar o canal) e não aparece no próprio auditório.
 */
export function LiveAuctionBar({ slug, auction }: { slug: string; auction: LiveBarAuction }) {
  const pathname = usePathname();
  const href = `/${slug}/leilao/${auction.slug}`;
  const dismissed = useSyncExternalStore(subscribe, () => readDismissed(auction.id), () => true);
  const [ended, setEnded] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const { client, state: connection } = useRealtimeClient(null);

  const check = useCallback(async () => {
    try {
      const response = await fetch(`/${slug}/api/leilao/estado/${auction.slug}`, { cache: "no-store" });
      if (response.status === 404) return setEnded(true);
      if (!response.ok) return;
      const state = (await response.json()) as AuctionState;
      if (state.status !== "live") setEnded(true);
    } catch {
      // sem rede: tenta de novo na próxima verificação
    }
  }, [slug, auction.slug]);

  useChannel(
    client,
    ended ? null : channels.auction(auction.id),
    (event) => {
      if (event === "auction.finished" || event === "auction.cancelled") setEnded(true);
    },
    () => void check(),
  );

  // Sem WebSocket, confere o estado a cada 30 s.
  useEffect(() => {
    if (ended || connection === "connected") return;
    const timer = setInterval(() => void check(), 30_000);
    return () => clearInterval(timer);
  }, [ended, connection, check]);

  function close() {
    setLeaving(true);
    setTimeout(() => saveDismissed(auction.id), prefersReducedMotion() ? 0 : 280);
  }

  if (dismissed || ended || pathname === href) return null;

  const cover = auction.cover?.card ?? null;
  const items = `${auction.items_count} ${auction.items_count === 1 ? "item" : "itens"} em pregão, um de cada vez`;

  return (
    <>
      <div aria-hidden className={height} />
      <aside
        aria-label="Leilão ao vivo"
        style={gradient}
        className={`sf-live-bar fixed inset-x-0 bottom-0 z-40 border-t border-white/15 pb-[env(safe-area-inset-bottom)] text-store-on-primary shadow-[0_-16px_40px_-20px_rgb(0_0_0/0.55)] transition-[translate] starting:translate-y-full motion-reduce:transition-none ${height} ${leaving ? "translate-y-full duration-300 ease-in" : "translate-y-0 duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"}`}
      >
        <div className="mx-auto grid h-full w-full max-w-[80rem] grid-cols-[auto_minmax(0,1fr)_auto] content-center items-center gap-x-3 gap-y-3 px-4 @3xl:grid-cols-[auto_minmax(0,1fr)_auto_auto] @3xl:gap-x-6 @3xl:px-6">
          <Link href={href} tabIndex={-1} aria-hidden className="group relative block size-16 shrink-0 overflow-hidden rounded-field bg-white/10 ring-1 ring-white/25 @3xl:aspect-[16/10] @3xl:h-[130px] @3xl:w-auto @3xl:rounded-card">
            {cover?.webp ? (
              <picture>
                {cover.avif ? <source type="image/avif" srcSet={cover.avif} /> : null}
                <img src={cover.webp} alt="" decoding="async" className="absolute inset-0 size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none" />
              </picture>
            ) : (
              <span className="absolute inset-0 flex items-center justify-center">
                <Gavel aria-hidden className="size-7 opacity-80" />
              </span>
            )}
          </Link>

          <div className="flex min-w-0 flex-col items-start gap-1.5 @3xl:gap-2">
            <LiveBadge label="Ao vivo agora" />
            <p className="font-store-heading line-clamp-2 text-lg leading-tight font-bold text-balance @3xl:text-3xl">{auction.name}</p>
            <p className="hidden text-sm text-store-on-primary/85 @3xl:block">{items}</p>
          </div>

          <Link
            href={href}
            className="col-span-3 row-start-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-field bg-store-on-primary px-6 font-semibold text-store-primary shadow-[0_8px_24px_-12px_rgb(0_0_0/0.6)] transition-[translate,scale,background-color] duration-200 hover:-translate-y-0.5 hover:bg-store-on-primary/90 active:translate-y-0 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-store-on-primary motion-reduce:transition-none @3xl:col-span-1 @3xl:row-start-auto @3xl:min-h-12 @3xl:px-7"
          >
            <Gavel aria-hidden className="size-5" />
            Participar do leilão
          </Link>

          <button
            type="button"
            onClick={close}
            aria-label="Fechar aviso do leilão ao vivo"
            className="col-start-3 row-start-1 -mr-2 flex size-11 items-center justify-center self-start rounded-full text-store-on-primary/80 transition-colors hover:bg-white/10 hover:text-store-on-primary focus-visible:outline-2 focus-visible:outline-store-on-primary @3xl:col-start-4 @3xl:mr-0 @3xl:self-center"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
      </aside>
    </>
  );
}
