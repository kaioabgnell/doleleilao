import Link from "next/link";
import { ArrowRight, CalendarClock, CircleCheck } from "lucide-react";
import { LiveBadge } from "@/components/auction/status-badges";
import { storeButton } from "@/components/store/store-classes";
import type { ProductAuction } from "@/lib/api-types";
import { formatRelativeStart } from "@/lib/auction-time";

interface Props {
  slug: string;
  auction: ProductAuction;
  loggedIn: boolean;
  /** Já marcou "Quero participar" neste leilão (D-44). */
  participating: boolean;
}

/**
 * Produto em leilão: quando é, e um único botão para participar. Logado, o botão abre o leilão e
 * marca a presença (`?participar=1`). Sem conta, leva ao cadastro (com "Entrar" logo abaixo) e
 * volta direto para o leilão com a presença marcada.
 */
export function ProductAuctionCta({ slug, auction, loggedIn, participating }: Props) {
  const live = auction.status === "live";
  const page = `/${slug}/leilao/${auction.slug}`;
  const join = live ? page : `${page}?participar=1`;
  const back = encodeURIComponent(join);

  const href = !loggedIn ? `/${slug}/cadastro?voltar=${back}` : participating && !live ? page : join;
  const label = live ? "Participar ao vivo" : participating ? "Ver o leilão" : "Participar do leilão";
  const steps = live
    ? ["Crie sua conta na loja (ou entre)", "Você volta direto para o leilão e já pode dar lances"]
    : ["Crie sua conta na loja (ou entre)", "Sua presença fica marcada e avisamos na véspera e no dia", "No horário, é só dar seus lances ao vivo"];

  return (
    <section aria-labelledby="leilao-do-produto" className="flex flex-col gap-5 rounded-card border-2 border-store-primary/30 bg-store-surface p-5 @3xl:p-6">
      <div className="flex flex-col items-start gap-2">
        {live ? (
          <LiveBadge label="Ao vivo agora" />
        ) : (
          <span className="text-xs font-semibold tracking-[0.14em] text-store-primary uppercase">Vai a leilão</span>
        )}
        <h2 id="leilao-do-produto" className="font-store-heading text-xl leading-snug font-bold text-balance">{auction.name}</h2>
        <p className="flex items-center gap-2 text-store-text-muted">
          <CalendarClock aria-hidden className="size-4 shrink-0" />
          {live ? "Acontecendo agora: os lances estão abertos." : `Começa ${formatRelativeStart(auction.starts_at)}`}
        </p>
      </div>

      {loggedIn && participating && !live ? (
        <p className="flex items-start gap-2 font-medium">
          <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-state-winning" />
          Você já está participando. Avisamos na véspera e no dia.
        </p>
      ) : null}

      <Link href={href} className={`${storeButton} min-h-12 w-full text-base`}>
        {label}
        <ArrowRight aria-hidden className="size-5" />
      </Link>

      {!loggedIn ? (
        <div className="flex flex-col gap-4 border-t border-store-border pt-4">
          <ol className="flex flex-col gap-2.5 text-sm" aria-label="Como participar">
            {steps.map((step, i) => (
              <li key={step} className="flex items-start gap-3">
                <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-full bg-store-primary text-xs font-bold text-store-on-primary tabular">
                  {i + 1}
                </span>
                <span className="pt-0.5">{step}</span>
              </li>
            ))}
          </ol>
          <p className="text-sm text-store-text-muted">
            Já tem conta?{" "}
            <Link href={`/${slug}/entrar?voltar=${back}`} className="inline-flex min-h-11 items-center font-semibold text-store-link underline-offset-4 hover:underline">
              Entrar e participar
            </Link>
          </p>
        </div>
      ) : !participating && !live ? (
        <p className="-mt-2 text-sm text-store-text-muted">Sua presença fica marcada e avisamos na véspera e no dia.</p>
      ) : null}
    </section>
  );
}
