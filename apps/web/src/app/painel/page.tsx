import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, ChevronRight, ExternalLink, Gavel, ImageOff, Plus, Trophy } from "lucide-react";
import { Suspense } from "react";
import { Alert } from "@/components/ui/alert";
import { buttonClass } from "@/components/ui/button-styles";
import { CopyLink } from "@/components/panel/copy-link";
import { EmailNotice } from "@/components/panel/email-notice";
import { OnboardingSection } from "@/components/panel/onboarding-section";
import { OnlineNow } from "@/components/panel/online-now";
import { FeeLine } from "@/components/auction/fee-line";
import { StartsIn } from "@/components/panel/starts-in";
import type { Auction, AuctionList, Award, AwardList, Onboarding, Storefront } from "@/lib/api-types";
import { getMe, panelApi } from "@/lib/auctioneer";
import { formatAuctionDate } from "@/lib/auction-time";
import { awardStatusDot } from "@/lib/award-status";
import { formatCents } from "@/lib/money";

export const metadata: Metadata = { title: "Início" };

const emailNotices = {
  verificado: { tone: "success", title: "E-mail confirmado!", body: "Sua conta está ativa." },
  "link-expirado": { tone: "error", title: "Este link expirou.", body: "Peça um novo no aviso abaixo." },
  "link-invalido": { tone: "error", title: "Este link não é válido.", body: "Peça um novo no aviso abaixo." },
} as const;

export default function DashboardPage(props: PageProps<"/painel">) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Dashboard searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Dashboard({ searchParams }: Pick<PageProps<"/painel">, "searchParams">) {
  const [me, onboardingResult, storefrontResult, awardsResult, auctionsResult, params] = await Promise.all([
    getMe(),
    panelApi<Onboarding>("/auctioneer/onboarding"),
    panelApi<Storefront>("/auctioneer/storefront"),
    // Em aberto = aguardando contato, em negociação ou pago (entregue e desistência ficam de fora).
    panelApi<AwardList>("/auctioneer/awards?status=open&limit=5"),
    panelApi<AuctionList>("/auctioneer/auctions"),
    searchParams,
  ]);
  const upcoming = auctionsResult.ok ? auctionsResult.data.data.filter((a) => a.status === "live" || a.status === "scheduled").slice(0, 5) : [];
  const firstName = me.user.name.split(" ")[0];
  const emailParam = typeof params.email === "string" ? params.email : null;
  const notice = emailParam && emailParam in emailNotices ? emailNotices[emailParam as keyof typeof emailNotices] : null;
  const welcome = params["bem-vindo"] === "1";

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-brand text-2xl font-bold text-dl-ink sm:text-3xl">
          {welcome ? `Boas-vindas, ${firstName}!` : `Olá, ${firstName}`}
        </h1>
        <p className="mt-1 text-dl-ink-muted">{me.auctioneer.company_name}</p>
      </div>

      {notice ? (
        <Alert tone={notice.tone} title={notice.title}>
          {notice.body}
        </Alert>
      ) : null}

      {!me.user.email_verified ? <EmailNotice email={me.user.email} /> : null}

      {onboardingResult.ok && onboardingResult.data.visible ? <OnboardingSection onboarding={onboardingResult.data} /> : null}

      <OnlineNow />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        {awardsResult.ok ? <OpenAwards list={awardsResult.data} /> : null}
        {auctionsResult.ok ? <UpcomingAuctions auctions={upcoming} /> : null}
      </div>

      {storefrontResult.ok ? <StoreCard storefront={storefrontResult.data} emailVerified={me.user.email_verified} /> : null}
    </div>
  );
}

const awardDate = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const rowLink = "-mx-2 flex items-center gap-3 rounded-field px-2 py-3 transition-colors hover:bg-dl-page focus-visible:outline-2 focus-visible:outline-dl-copper";
const sectionLink = "inline-flex min-h-11 items-center text-sm font-semibold text-dl-copper underline-offset-4 hover:underline";

/**
 * Últimas arrematações ainda não finalizadas (aguardando contato, em negociação, pago): o status
 * com a cor, o valor, quem arrematou e o telefone, para saber na hora o que fazer.
 */
function OpenAwards({ list }: { list: AwardList }) {
  const open = (list.counts.awaiting_contact ?? 0) + (list.counts.negotiating ?? 0) + (list.counts.paid ?? 0);
  return (
    <section aria-labelledby="awards-title" className="flex flex-col gap-2 rounded-card border border-dl-line bg-dl-card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h2 id="awards-title" className="flex items-center gap-2 font-brand text-lg font-bold text-dl-ink">
          <Trophy aria-hidden className="size-5 text-dl-copper-icon" />
          Arrematações em aberto
          {open > 0 ? <span className="rounded-full bg-dl-page px-2 py-0.5 text-xs font-semibold text-dl-ink-muted tabular">{open}</span> : null}
        </h2>
        <Link href="/painel/arrematacoes" className={sectionLink}>
          Ver todas
        </Link>
      </div>
      {list.data.length === 0 ? (
        <p className="py-4 text-sm text-dl-ink-muted">Nada pendente. Quando um item for arrematado, ele aparece aqui até ser entregue.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-dl-line">
          {list.data.map((award) => (
            <li key={award.id}>
              <AwardRow award={award} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AwardRow({ award }: { award: Award }) {
  return (
    <Link href={`/painel/arrematacoes?${new URLSearchParams({ lote: award.auction.id, status: "all" })}`} className={rowLink} aria-label={`${award.item.title}, ${award.status_label}: abrir a arrematação`}>
      {award.item.thumb ? (
        // eslint-disable-next-line @next/next/no-img-element -- miniatura já processada
        <img src={award.item.thumb} alt="" className="size-12 shrink-0 rounded-field object-cover" />
      ) : (
        <span className="flex size-12 shrink-0 items-center justify-center rounded-field bg-dl-page text-dl-ink-muted">
          <ImageOff aria-hidden className="size-5" />
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="flex items-baseline justify-between gap-3">
          <span className="truncate font-medium text-dl-ink">{award.item.title}</span>
          <span className="shrink-0 font-semibold text-dl-ink tabular">{formatCents(award.amount_cents)}</span>
        </p>
        <p className="truncate text-sm text-dl-ink-muted">
          {award.bidder.name} <span className="tabular">· {award.bidder.phone}</span>
        </p>
        {award.fee ? <FeeLine fee={award.fee} tone="panel" label="" className="truncate" /> : null}
        <p className="flex flex-wrap items-center gap-x-1.5 text-sm font-medium text-dl-ink">
          <span aria-hidden className={`size-2 shrink-0 rounded-full ${awardStatusDot[award.status]}`} />
          {award.status_label}
          <span className="font-normal text-dl-ink-muted tabular">· {awardDate.format(new Date(award.awarded_at))}</span>
        </p>
      </div>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-dl-ink-muted" />
    </Link>
  );
}

/** Próximos leilões: os ao vivo primeiro, depois os agendados com quanto tempo falta. */
function UpcomingAuctions({ auctions }: { auctions: Auction[] }) {
  return (
    <section aria-labelledby="upcoming-title" className="flex flex-col gap-2 rounded-card border border-dl-line bg-dl-card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h2 id="upcoming-title" className="flex items-center gap-2 font-brand text-lg font-bold text-dl-ink">
          <CalendarClock aria-hidden className="size-5 text-dl-copper-icon" />
          Próximos leilões
        </h2>
        <Link href="/painel/leiloes" className={sectionLink}>
          Ver todos
        </Link>
      </div>
      {auctions.length === 0 ? (
        <div className="flex flex-col items-start gap-3 py-4">
          <p className="text-sm text-dl-ink-muted">Nenhum leilão agendado.</p>
          <Link href="/painel/leiloes/novo" className={buttonClass("secondary")}>
            <Plus aria-hidden className="size-4" />
            Criar leilão
          </Link>
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-dl-line">
          {auctions.map((auction) => (
            <li key={auction.id}>
              <AuctionRow auction={auction} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AuctionRow({ auction }: { auction: Auction }) {
  const live = auction.status === "live";
  const cover = auction.cover?.thumb ?? null;
  return (
    <Link href={live ? `/painel/leiloes/${auction.id}/pregao` : `/painel/leiloes/${auction.id}`} className={rowLink}>
      {cover ? (
        // eslint-disable-next-line @next/next/no-img-element -- capa já processada
        <img src={cover} alt="" className="size-12 shrink-0 rounded-field object-cover" />
      ) : (
        <span className="flex size-12 shrink-0 items-center justify-center rounded-field bg-dl-page text-dl-ink-muted">
          <Gavel aria-hidden className="size-5" />
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="truncate font-medium text-dl-ink">{auction.name}</p>
        <p className="truncate text-sm text-dl-ink-muted tabular">{formatAuctionDate(auction.starts_at)}</p>
        <p className="truncate text-sm text-dl-ink-muted">
          {auction.items_count} {auction.items_count === 1 ? "item" : "itens"}
          {auction.participants_count ? ` · ${auction.participants_count} vão participar` : ""}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-0.5 text-right">
        {live ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-state-live px-2.5 py-0.5 text-xs font-bold text-white">
            <span aria-hidden className="size-1.5 rounded-full bg-white" />
            Ao vivo
          </span>
        ) : (
          <>
            <span className="text-xs text-dl-ink-muted">Começa em</span>
            <StartsIn at={auction.starts_at} className="font-semibold text-dl-ink" />
          </>
        )}
      </div>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-dl-ink-muted" />
    </Link>
  );
}

function StoreCard({ storefront, emailVerified }: { storefront: Storefront; emailVerified: boolean }) {
  const reason = !emailVerified
    ? "Ela entra no ar quando você confirmar o e-mail."
    : !storefront.template
      ? "Ela entra no ar quando você escolher o modelo da página."
      : null;

  return (
    <section aria-labelledby="store-title" className="rounded-card border border-dl-line bg-dl-card p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="store-title" className="font-brand text-lg font-bold text-dl-ink">
          Sua página de leilões
        </h2>
        {storefront.is_public ? (
          <span className="flex items-center gap-2 rounded-full bg-state-winning/10 px-2.5 py-0.5 text-xs font-semibold text-state-winning">
            <span aria-hidden className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-state-winning opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-state-winning" />
            </span>
            No ar
          </span>
        ) : (
          <span className="rounded-full bg-dl-page px-2.5 py-0.5 text-xs font-semibold text-dl-ink-muted">
            Ainda não está no ar
          </span>
        )}
        <a
          href={storefront.store_url}
          target="_blank"
          rel="noreferrer"
          aria-label="Abrir sua página em uma nova aba"
          title="Abrir sua página em uma nova aba"
          className="ml-auto flex size-11 items-center justify-center rounded-field border border-dl-line text-dl-ink-muted hover:border-dl-copper hover:text-dl-copper focus-visible:outline-2 focus-visible:outline-dl-copper"
        >
          <ExternalLink aria-hidden className="size-5" />
        </a>
      </div>
      {reason ? <p className="mt-1 text-sm text-dl-ink-muted">{reason}</p> : null}
      <div className="mt-4">
        <CopyLink url={storefront.store_url} />
      </div>
    </section>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-5" aria-busy="true" aria-label="Carregando o painel">
      <div className="h-8 w-48 rounded-full bg-dl-line/60" />
      <div className="h-64 rounded-card bg-dl-card" />
      <div className="h-32 rounded-card bg-dl-card" />
    </div>
  );
}
