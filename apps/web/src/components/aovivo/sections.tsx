import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import type { DiscoveryAuction, DiscoveryPage, MarketCategoryKey } from "@/lib/api-types";
import { getDiscoveryAuctioneers, getDiscoveryAuctions, getDiscoverySummary, getSponsored, type DiscoveryWhen } from "@/lib/discovery";
import { auctionHref, cardWhen, dayHeading, dayKey } from "@/lib/discovery-format";
import { SITE_URL } from "@/lib/site-url";
import { LiveDot } from "./badges";
import { AuctionCard, AuctioneerCard, AuctionRow, CardSkeleton, RowSkeleton } from "./cards";
import { ChipRail, Rail } from "./rail";

/** Filtro de quando (RF-V09), no endereço: `?quando=ao-vivo|hoje|semana`. */
export type Quando = "ao-vivo" | "hoje" | "semana";

export interface AovivoView {
  category: MarketCategoryKey | null;
  quando: Quando | null;
  /** Quantas páginas de 20 já abertas por "Ver mais" (`?mais=`). */
  pages: number;
}

export function parseView(sp: Record<string, string | string[] | undefined>, category: MarketCategoryKey | null): AovivoView {
  const q = typeof sp.quando === "string" ? sp.quando : "";
  const quando: Quando | null = q === "ao-vivo" || q === "hoje" || q === "semana" ? q : null;
  const pages = typeof sp.mais === "string" ? Math.min(10, Math.max(1, Number.parseInt(sp.mais, 10) || 1)) : 1;
  return { category, quando, pages };
}

/** Endereço da página com o filtro (a categoria fica no caminho). */
export function viewHref(view: Pick<AovivoView, "category">, params: { quando?: Quando | null; mais?: number } = {}): string {
  const base = view.category ? `/aovivo/${view.category}` : "/aovivo";
  const query = new URLSearchParams();
  if (params.quando) query.set("quando", params.quando);
  if (params.mais && params.mais > 1) query.set("mais", String(params.mais));
  const qs = query.toString();
  return qs ? `${base}?${qs}` : base;
}

const WRAP = "mx-auto w-full max-w-[1280px] px-4 sm:px-6";

/** "Ver mais" busca as páginas de 20 de novo (do cache de 30 s), uma depois da outra. */
async function collect(status: "live" | "upcoming", filters: { when?: DiscoveryWhen | null; category: MarketCategoryKey | null }, pages: number) {
  const data: DiscoveryAuction[] = [];
  let cursor: string | null = null;
  let page: DiscoveryPage<DiscoveryAuction> = { data: [], total: 0, next_cursor: null };
  for (let i = 0; i < pages; i++) {
    page = await getDiscoveryAuctions(status, { ...filters, cursor });
    data.push(...page.data);
    cursor = page.next_cursor;
    if (!cursor) break;
  }
  return { data, total: page.total, more: cursor !== null };
}

function SectionHeading({ id, children, action, tone = "light" }: { id: string; children: ReactNode; action?: ReactNode; tone?: "light" | "stage" }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-4">
      <h2 id={id} className={`flex items-center gap-2.5 text-xl font-semibold tracking-tight sm:text-2xl ${tone === "stage" ? "text-dl-on-stage" : "text-dl-ink"}`}>
        {children}
      </h2>
      {action}
    </div>
  );
}

function SeeAll({ href, children = "Ver todos", tone = "light" }: { href: string; children?: ReactNode; tone?: "light" | "stage" }) {
  return (
    <Link
      href={href}
      className={`group inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-dl-copper ${
        tone === "stage" ? "text-dl-lime" : "text-dl-copper"
      }`}
    >
      {children}
      <ArrowRight aria-hidden className="size-4 transition-transform duration-150 ease-ui group-hover:translate-x-0.5" />
    </Link>
  );
}

/* ---------------------------------------------------------------- Filtros */

const chip =
  "inline-flex min-h-10 shrink-0 snap-start items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dl-copper";
const chipOff = "border-dl-line bg-dl-card text-dl-ink hover:border-dl-copper/60";
const chipOn = "border-dl-ink bg-dl-ink text-dl-card";

/** Chips com contagem (RF-V09): links de verdade, funcionam sem JavaScript. */
export async function Chips({ view }: { view: AovivoView }) {
  const summary = await getDiscoverySummary();
  if (!summary) return <ChipsSkeleton />;
  const { counts } = summary;
  const whens: { key: Quando; label: string; count: number; live?: boolean }[] = [
    { key: "ao-vivo", label: "Ao vivo", count: counts.live, live: true },
    { key: "hoje", label: "Hoje", count: counts.today },
    { key: "semana", label: "Esta semana", count: counts.week },
  ];
  const showCounts = view.category === null;
  return (
    <ChipRail label="Filtros">
      {view.category || view.quando ? (
        <Link href="/aovivo" className={`${chip} ${chipOff}`}>
          Todos
        </Link>
      ) : null}
      {whens.map((w) => {
        const on = view.quando === w.key;
        return (
          <Link key={w.key} href={viewHref(view, { quando: on ? null : w.key })} aria-current={on ? "page" : undefined} className={`${chip} ${on ? chipOn : chipOff}`}>
            {w.live ? <LiveDot /> : null}
            {w.label}
            {showCounts ? <span className={`font-code text-xs tabular ${on ? "text-dl-card/75" : "text-dl-ink-muted"}`}>{w.count}</span> : null}
          </Link>
        );
      })}
      <span aria-hidden className="my-2 w-px shrink-0 bg-dl-line" />
      {summary.categories.map((c) => {
        const on = view.category === c.key;
        return (
          <Link key={c.key} href={on ? "/aovivo" : `/aovivo/${c.key}`} aria-current={on ? "page" : undefined} className={`${chip} ${on ? chipOn : chipOff}`}>
            {c.name}
            <span className={`font-code text-xs tabular ${on ? "text-dl-card/75" : "text-dl-ink-muted"}`}>{c.count}</span>
          </Link>
        );
      })}
    </ChipRail>
  );
}

export function ChipsSkeleton() {
  return (
    <div aria-hidden className="flex gap-2 overflow-hidden py-1">
      {[84, 72, 118, 92, 136, 104].map((w, i) => (
        <div key={i} className="h-10 shrink-0 animate-pulse rounded-full bg-dl-line/60" style={{ width: w }} />
      ))}
    </div>
  );
}

/* ---------------------------------------------- Anúncios patrocinados + Ao vivo agora */

/** Quantos patrocinados o carrossel mostra; acima disso, "Ver todos" leva à lista completa. */
export const SPONSORED_IN_RAIL = 10;

/** Página com todos os patrocinados, na categoria aberta (se houver). */
export function sponsoredHref(category: MarketCategoryKey | null): string {
  return category ? `/aovivo/patrocinados?categoria=${category}` : "/aovivo/patrocinados";
}

/**
 * As duas primeiras seções num bloco só (uma espera): "Anúncios patrocinados" (só Diamante, em
 * rodízio, até 10 no carrossel com "Ver todos", some se não houver) e a faixa grafite "Ao vivo
 * agora" (a única com o lime, D-72).
 */
export async function TopSections({ view }: { view: AovivoView }) {
  const onlyLive = view.quando === "ao-vivo";
  const [sponsored, live, summary] = await Promise.all([
    view.quando ? Promise.resolve({ data: [], total: 0 }) : getSponsored(view.category, SPONSORED_IN_RAIL),
    collect("live", { category: view.category }, onlyLive ? view.pages : 1),
    getDiscoverySummary(),
  ]);

  return (
    <>
      {sponsored.data.length > 0 ? (
        <section aria-labelledby="patrocinados-h" className={`${WRAP} pt-6`}>
          <SectionHeading id="patrocinados-h" action={sponsored.total > SPONSORED_IN_RAIL ? <SeeAll href={sponsoredHref(view.category)} /> : null}>
            Anúncios patrocinados
          </SectionHeading>
          <Rail label="Anúncios patrocinados" dots>
            {sponsored.data.map((a, i) => (
              <AuctionCard key={a.id} auction={a} section="pat" priority={i === 0} sponsoredRail />
            ))}
          </Rail>
        </section>
      ) : null}

      <section aria-labelledby="aovivo-h" className="mt-8 bg-dl-stage py-8 text-dl-on-stage sm:py-10">
        <div className={WRAP}>
          <SectionHeading
            id="aovivo-h"
            tone="stage"
            action={!onlyLive && live.total > live.data.length ? <SeeAll tone="stage" href={viewHref(view, { quando: "ao-vivo" })} /> : null}
          >
            <LiveDot className="bg-dl-lime" />
            Ao vivo agora
            {live.total > 0 ? <span className="font-code text-base font-normal text-dl-on-stage-muted tabular">{live.total}</span> : null}
          </SectionHeading>
          {live.data.length === 0 ? (
            <NoLive next={summary?.next ?? null} />
          ) : onlyLive ? (
            <>
              <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4 lg:gap-4">
                {live.data.map((a, i) => (
                  <AuctionCard key={a.id} auction={a} section="vivo" tone="stage" priority={i === 0 && sponsored.data.length === 0} inRail={false} />
                ))}
              </div>
              {live.more ? <MoreButton href={viewHref(view, { quando: "ao-vivo", mais: view.pages + 1 })} tone="stage" /> : null}
            </>
          ) : (
            <Rail label="Ao vivo agora" tone="stage">
              {live.data.map((a, i) => (
                <AuctionCard key={a.id} auction={a} section="vivo" tone="stage" priority={i === 0 && sponsored.data.length === 0} />
              ))}
            </Rail>
          )}
        </div>
        <EventsJsonLd auctions={live.data} name="Leilões ao vivo agora" />
      </section>
    </>
  );
}

function NoLive({ next }: { next: DiscoveryAuction | null }) {
  if (!next) {
    return <p className="max-w-prose text-dl-on-stage-muted">Ainda não tem leilão marcado. Veja os leiloeiros abaixo e volte logo.</p>;
  }
  const [day, time] = cardWhen(next.starts_at).split(" · ");
  return (
    <p className="max-w-prose text-dl-on-stage-muted">
      Nenhum leilão ao vivo agora. O próximo começa {day.toLowerCase()} às {time}:{" "}
      <Link href={auctionHref(next.store.slug, next.slug)} className="font-medium text-dl-lime underline underline-offset-4">
        {next.name}
      </Link>
      .
    </p>
  );
}

export function TopSectionsSkeleton() {
  return (
    <section aria-busy="true" aria-label="Carregando" className="mt-8 bg-dl-stage py-8 sm:py-10">
      <div className={WRAP}>
        <div className="mb-4 h-8 w-44 animate-pulse rounded bg-dl-stage-line/60" />
        <div className="flex gap-3 overflow-hidden lg:gap-4">
          {[0, 1, 2, 3, 4].map((i) => (
            <CardSkeleton key={i} tone="stage" />
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- Próximos leilões */

const WHEN_LABEL: Record<Quando, string> = { "ao-vivo": "", hoje: "hoje", semana: "esta semana" };

/** Agrupados pelo dia (Brasília), 20 por vez com "Ver mais leilões" (RF-V04, RF-V05). */
export async function UpcomingSection({ view }: { view: AovivoView }) {
  if (view.quando === "ao-vivo") return null;
  const when: DiscoveryWhen | null = view.quando === "hoje" ? "today" : view.quando === "semana" ? "week" : null;
  const upcoming = await collect("upcoming", { when, category: view.category }, view.pages);

  if (upcoming.data.length === 0) {
    if (!view.quando && !view.category) return null;
    return (
      <section aria-labelledby="proximos-h" className={`${WRAP} pt-10`}>
        <SectionHeading id="proximos-h">Próximos leilões</SectionHeading>
        <p className="text-dl-ink-muted">
          Nenhum leilão marcado {view.quando ? WHEN_LABEL[view.quando] : "nesta categoria"} por enquanto.{" "}
          <Link href="/aovivo" className="font-medium text-dl-copper underline underline-offset-4">
            Ver todos os leilões
          </Link>
        </p>
      </section>
    );
  }

  const groups: { key: string; heading: string; auctions: DiscoveryAuction[] }[] = [];
  for (const a of upcoming.data) {
    const key = dayKey(a.starts_at);
    const last = groups.at(-1);
    if (last?.key === key) last.auctions.push(a);
    else groups.push({ key, heading: dayHeading(a.starts_at), auctions: [a] });
  }

  return (
    <section aria-labelledby="proximos-h" className={`${WRAP} aovivo-below pt-10`}>
      <SectionHeading id="proximos-h">
        Próximos leilões
        <span className="font-code text-base font-normal text-dl-ink-muted tabular">{upcoming.total}</span>
      </SectionHeading>
      <div className="flex flex-col gap-7">
        {groups.map((g) => (
          <div key={g.key} role="group" aria-labelledby={`dia-${g.key}`}>
            <h3 id={`dia-${g.key}`} className="mb-3 text-sm font-semibold tracking-wide text-dl-ink-muted uppercase">
              {g.heading}
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
              {g.auctions.map((a) => (
                <AuctionRow key={a.id} auction={a} section="prox" />
              ))}
            </div>
          </div>
        ))}
      </div>
      {upcoming.more ? <MoreButton href={viewHref(view, { quando: view.quando, mais: view.pages + 1 })} /> : null}
      <EventsJsonLd auctions={upcoming.data} name="Próximos leilões" />
    </section>
  );
}

function MoreButton({ href, tone = "light" }: { href: string; tone?: "light" | "stage" }) {
  return (
    <div className="mt-6 flex justify-center">
      <Link
        href={href}
        scroll={false}
        className={`inline-flex min-h-11 items-center rounded-full border px-6 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dl-copper ${
          tone === "stage" ? "border-dl-stage-line text-dl-on-stage hover:border-dl-lime" : "border-dl-line bg-dl-card text-dl-ink hover:border-dl-copper hover:text-dl-copper"
        }`}
      >
        Ver mais leilões
      </Link>
    </div>
  );
}

export function UpcomingSkeleton() {
  return (
    <section aria-busy="true" aria-label="Carregando" className={`${WRAP} pt-10`}>
      <div className="mb-4 h-8 w-52 animate-pulse rounded bg-dl-line/60" />
      <div className="mb-3 h-4 w-16 animate-pulse rounded bg-dl-line/60" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
        {[0, 1, 2, 3].map((i) => (
          <RowSkeleton key={i} />
        ))}
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- Leiloeiros */

export async function AuctioneersSection() {
  await connection(); // "Próximo: sáb, 19/12" usa a data de hoje
  const page = await getDiscoveryAuctioneers(null, 12);
  if (page.data.length === 0) return null;
  return (
    <section aria-labelledby="leiloeiros-h" className={`${WRAP} aovivo-below pt-12`}>
      <SectionHeading id="leiloeiros-h" action={<SeeAll href="/aovivo/leiloeiros" />}>
        Leiloeiros
      </SectionHeading>
      <Rail label="Leiloeiros">
        {page.data.map((s) => (
          <AuctioneerCard key={s.slug} auctioneer={s} />
        ))}
      </Rail>
    </section>
  );
}

export function AuctioneersSkeleton() {
  return (
    <section aria-busy="true" aria-label="Carregando" className={`${WRAP} pt-12`}>
      <div className="mb-4 h-8 w-36 animate-pulse rounded bg-dl-line/60" />
      <div className="flex gap-3 overflow-hidden lg:gap-4">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-[196px] w-[72%] shrink-0 animate-pulse rounded-card bg-dl-line/60 sm:w-[260px] lg:w-[calc((100%-4rem)/5)]" />
        ))}
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- Chamada para quem vende */

export function SellerCta() {
  return (
    <section aria-labelledby="vender-h" className={`${WRAP} aovivo-below pt-12`}>
      <div className="flex flex-col gap-4 rounded-card bg-dl-card p-6 ring-1 ring-dl-line sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div>
          <h2 id="vender-h" className="text-xl font-semibold tracking-tight text-dl-ink sm:text-2xl">
            Tem algo parado?
          </h2>
          <p className="mt-1 text-dl-ink-muted">Faça o seu leilão ao vivo pelo celular. Criar a página é grátis.</p>
        </div>
        <Link
          href="/cadastro"
          className="group inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-dl-copper px-6 text-sm font-semibold text-white transition-colors duration-150 hover:bg-dl-copper-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dl-copper"
        >
          Crie sua página de leilões grátis
          <ArrowRight aria-hidden className="size-4 transition-transform duration-150 ease-ui group-hover:translate-x-0.5" />
        </Link>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- Dados estruturados */

/** `ItemList` de `Event` (SEO): o endereço oficial de cada leilão continua sendo o da loja. */
export function EventsJsonLd({ auctions, name }: { auctions: DiscoveryAuction[]; name: string }) {
  if (auctions.length === 0) return null;
  const data = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    itemListElement: auctions.map((a, i) => {
      const url = `${SITE_URL}${auctionHref(a.store.slug, a.slug)}`;
      return {
        "@type": "ListItem",
        position: i + 1,
        item: {
          "@type": "Event",
          name: a.name,
          url,
          startDate: a.starts_at,
          eventStatus: "https://schema.org/EventScheduled",
          eventAttendanceMode: "https://schema.org/OnlineEventAttendanceMode",
          location: { "@type": "VirtualLocation", url },
          organizer: { "@type": "Organization", name: a.store.name, url: `${SITE_URL}/${a.store.slug}` },
          ...(a.cover ? { image: a.cover.url } : {}),
        },
      };
    }),
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
