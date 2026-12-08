"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { BadgeCheck, Clock, Gavel, Search, X } from "lucide-react";
import type { DiscoveryResults } from "@/lib/api-types";
import { auctionHref, productHref } from "@/lib/discovery-format";
import { readSearches, recordSearch, recordSeen } from "@/lib/seen";

type Option =
  | { kind: "recent"; id: string; label: string }
  | { kind: "item" | "auction"; id: string; label: string; sub: string; href: string; thumb: string | null; auction: string; store: string; seen: "auction" | "product"; ref: string; sponsored: boolean }
  | { kind: "auctioneer"; id: string; label: string; sub: string; href: string; verified: boolean }
  | { kind: "search"; id: string; label: string };

const GROUPS: { kind: Option["kind"]; title: string }[] = [
  { kind: "recent", title: "Buscas recentes" },
  { kind: "item", title: "Itens" },
  { kind: "auction", title: "Leilões" },
  { kind: "auctioneer", title: "Leiloeiros" },
];

/**
 * Busca do topo (RF-V07) como combobox: sugestões agrupadas a partir de 2 letras, buscas recentes
 * (no aparelho) com o campo vazio. Espera 250 ms depois da última tecla, cancela o pedido anterior
 * e o navegador guarda cada termo por 60 s. Sem JavaScript, o formulário leva a /aovivo/busca.
 */
export function SearchBox() {
  const router = useRouter();
  const params = useSearchParams();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState(params.get("q") ?? "");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // Guardado com o termo: resposta de um termo antigo não aparece para o novo.
  const [found, setFound] = useState<{ term: string; data: DiscoveryResults } | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const term = q.trim();

  useEffect(() => {
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch(`/api/aovivo/sugestoes?q=${encodeURIComponent(term)}`, { signal: controller.signal })
        .then((res) => (res.ok ? (res.json() as Promise<DiscoveryResults>) : null))
        .then((data) => data && setFound({ term, data }))
        .catch(() => {});
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [term]);

  const options = useMemo<Option[]>(() => {
    if (term.length < 2) return recent.map((r, i) => ({ kind: "recent", id: `r${i}`, label: r }));
    const results = found?.term === term ? found.data : null;
    if (!results) return [];
    return [
      ...results.items.map<Option>((it) => ({
        kind: "item",
        id: `i${it.id}`,
        label: it.title,
        sub: it.auction.store.name,
        href: it.product_slug ? productHref(it.auction.store.slug, it.product_slug) : auctionHref(it.auction.store.slug, it.auction.slug),
        thumb: it.thumb,
        auction: it.auction.id,
        store: it.auction.store.slug,
        seen: it.product_slug ? "product" : "auction",
        ref: it.product_slug ?? it.auction.slug,
        sponsored: it.auction.sponsorship !== null,
      })),
      ...results.auctions.map<Option>((a) => ({
        kind: "auction",
        id: `a${a.id}`,
        label: a.name,
        sub: a.store.name,
        href: auctionHref(a.store.slug, a.slug),
        thumb: a.cover?.thumb ?? null,
        auction: a.id,
        store: a.store.slug,
        seen: "auction",
        ref: a.slug,
        sponsored: a.sponsorship !== null,
      })),
      ...results.auctioneers.map<Option>((s) => ({
        kind: "auctioneer",
        id: `s${s.slug}`,
        label: s.name,
        sub: `${s.auctions_held} ${s.auctions_held === 1 ? "leilão realizado" : "leilões realizados"}`,
        href: `/${s.slug}`,
        verified: s.verified,
      })),
      { kind: "search", id: "busca", label: `Buscar por “${term}”` },
    ];
  }, [term, found, recent]);

  function submit(value: string) {
    const clean = value.trim();
    if (clean.length < 2) return;
    recordSearch(clean);
    setOpen(false);
    inputRef.current?.blur();
    router.push(`/aovivo/busca?q=${encodeURIComponent(clean)}`);
  }

  function choose(option: Option) {
    if (option.kind === "recent") {
      setQ(option.label);
      submit(option.label);
      return;
    }
    if (option.kind === "search") {
      submit(term);
      return;
    }
    if (term.length >= 2) recordSearch(term);
    if (option.kind === "item" || option.kind === "auction") {
      recordSeen({ kind: option.seen, store: option.store, id: option.ref });
      const body = new Blob([JSON.stringify({ auction: option.auction, source: option.sponsored ? "sponsored" : "organic" })], { type: "application/json" });
      navigator.sendBeacon?.("/api/aovivo/clique", body);
    }
    setOpen(false);
    router.push(option.href);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      if (options.length === 0) return;
      const delta = event.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (i + delta + options.length) % options.length);
    } else if (event.key === "Escape") {
      setOpen(false);
      setActive(-1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const option = open && active >= 0 ? options[active] : null;
      if (option) choose(option);
      else submit(term);
    }
  }

  const expanded = open && options.length > 0;
  const activeId = expanded && active >= 0 ? `${listId}-${options[active]?.id}` : undefined;

  return (
    <form
      role="search"
      action="/aovivo/busca"
      className="relative w-full"
      onSubmit={(event) => {
        event.preventDefault();
        submit(term);
      }}
    >
      <label htmlFor={`${listId}-q`} className="sr-only">
        Buscar produto, leilão ou leiloeiro
      </label>
      <div className="flex h-11 items-center rounded-full border border-dl-line bg-dl-card pr-1 pl-4 transition-colors focus-within:border-dl-copper focus-within:ring-2 focus-within:ring-dl-copper/20">
        <Search aria-hidden className="size-4 shrink-0 text-dl-ink-muted" />
        <input
          ref={inputRef}
          id={`${listId}-q`}
          name="q"
          type="search"
          role="combobox"
          aria-expanded={expanded}
          aria-controls={`${listId}-list`}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          autoComplete="off"
          enterKeyHint="search"
          maxLength={80}
          placeholder="Buscar produto, leilão ou leiloeiro"
          value={q}
          onChange={(event) => {
            setQ(event.target.value);
            setActive(-1);
            setOpen(true);
          }}
          onFocus={() => {
            setRecent(readSearches());
            setOpen(true);
          }}
          onBlur={() => window.setTimeout(() => setOpen(false), 120)}
          onKeyDown={onKeyDown}
          className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-[15px] text-dl-ink outline-none placeholder:text-dl-ink-muted [&::-webkit-search-cancel-button]:hidden"
        />
        {q ? (
          <button
            type="button"
            aria-label="Limpar busca"
            onClick={() => {
              setQ("");
              inputRef.current?.focus();
            }}
            className="grid size-9 shrink-0 place-items-center rounded-full text-dl-ink-muted hover:bg-dl-page hover:text-dl-ink"
          >
            <X aria-hidden className="size-4" />
          </button>
        ) : null}
      </div>

      {expanded ? (
        <ul
          id={`${listId}-list`}
          role="listbox"
          aria-label="Sugestões"
          className="absolute inset-x-0 top-[calc(100%+6px)] z-40 max-h-[70dvh] overflow-y-auto rounded-card border border-dl-line bg-dl-card py-2 shadow-lg animate-flyout-in"
        >
          {GROUPS.map((group) => {
            const groupOptions = options.filter((o) => o.kind === group.kind);
            if (groupOptions.length === 0) return null;
            return (
              <li key={group.kind} role="presentation">
                <p className="px-4 pt-2 pb-1 text-xs font-semibold tracking-wide text-dl-ink-muted uppercase">{group.title}</p>
                <ul role="group" aria-label={group.title}>
                  {groupOptions.map((option) => (
                    <OptionRow key={option.id} id={`${listId}-${option.id}`} option={option} active={options[active]?.id === option.id} onChoose={choose} />
                  ))}
                </ul>
              </li>
            );
          })}
          {options
            .filter((o) => o.kind === "search")
            .map((option) => (
              <OptionRow key={option.id} id={`${listId}-${option.id}`} option={option} active={options[active]?.id === option.id} onChoose={choose} />
            ))}
        </ul>
      ) : null}
    </form>
  );
}

function OptionRow({ id, option, active, onChoose }: { id: string; option: Option; active: boolean; onChoose: (o: Option) => void }) {
  return (
    <li
      id={id}
      role="option"
      aria-selected={active}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => onChoose(option)}
      className={`flex min-h-11 cursor-pointer items-center gap-3 px-4 py-1.5 text-sm ${active ? "bg-dl-page" : "hover:bg-dl-page"}`}
    >
      {option.kind === "recent" ? <Clock aria-hidden className="size-4 shrink-0 text-dl-ink-muted" /> : null}
      {option.kind === "search" ? <Search aria-hidden className="size-4 shrink-0 text-dl-copper" /> : null}
      {option.kind === "item" || option.kind === "auction" ? (
        <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-field bg-dl-page ring-1 ring-dl-line">
          {/* eslint-disable-next-line @next/next/no-img-element -- miniatura WebP já gerada pela API (imagens sem otimização do Next) */}
          {option.thumb ? <img src={option.thumb} alt="" className="size-full object-cover" /> : <Gavel aria-hidden className="size-4 text-dl-ink-muted" />}
        </span>
      ) : null}
      {option.kind === "auctioneer" ? (
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-dl-page text-xs font-semibold text-dl-ink ring-1 ring-dl-line">
          {option.label.slice(0, 2).toUpperCase()}
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className={`block truncate ${option.kind === "search" ? "font-medium text-dl-copper" : "text-dl-ink"}`}>{option.label}</span>
        {"sub" in option ? (
          <span className="flex items-center gap-1 truncate text-xs text-dl-ink-muted">
            {option.sub}
            {option.kind === "auctioneer" && option.verified ? <BadgeCheck aria-label="Verificado" className="size-3.5 text-dl-copper" /> : null}
          </span>
        ) : null}
      </span>
    </li>
  );
}
