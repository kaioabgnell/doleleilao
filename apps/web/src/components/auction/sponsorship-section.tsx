"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, CreditCard, Gem, Settings, Sparkles, Star, Trophy } from "lucide-react";
import { CardEntryForm } from "@/components/billing/card-entry-form";
import { useSponsorshipCheckout } from "@/components/billing/sponsorship-checkout";
import { Alert } from "@/components/ui/alert";
import { buttonClass } from "@/components/ui/button-styles";
import { Modal, useConfirm } from "@/components/ui/dialog";
import type { AuctionSponsorship, AuctionStatus, PaymentCard, SponsorshipCard, SponsorshipPlan, SponsorshipTier } from "@/lib/api-types";
import { formatCents } from "@/lib/money";
import { panelRequest } from "@/lib/panel-client";

const RANK: Record<SponsorshipTier, number> = { diamond: 3, gold: 2, silver: 1 };
const ICONS = { diamond: Gem, gold: Trophy, silver: Star } as const;

interface PlansResponse {
  data: SponsorshipPlan[];
  listed_in_discovery: boolean;
  /** Cartão cadastrado (Configurações → Pagamento), onde o destaque é cobrado (D-73, D-77). */
  card: SponsorshipCard | null;
}

const cardName = (card: SponsorshipCard) => `${card.brand_label} final ${card.last4}`;

/** Para onde volta um valor estornado: o cartão que pagou, ou a conta do Pix. */
const refundTo = (paid: NonNullable<AuctionSponsorship["paid"]>) => (paid.card ? `para o seu cartão ${cardName(paid.card)}` : "para a conta que pagou o Pix");

/** Ciclo do patrocínio (specs/11, SponsorshipPolicy): o que a tela deixa fazer em cada status do lote. */
function rules(status: AuctionStatus, saved: SponsorshipTier | null) {
  const open = status === "draft" || status === "scheduled";
  return {
    visible: open || status === "live",
    canRemove: open,
    /** Ao vivo: só escolher (se não tinha) ou subir de plano. */
    allows: (tier: SponsorshipTier) => open || (status === "live" && (saved === null || RANK[tier] > RANK[saved])),
  };
}


/**
 * "Patrocinar leilão" (RF-S02 a RF-S05), entre "Leilão ao vivo" e "Taxa do leilão". Controlado:
 * `value` é o plano escolhido na tela; quem usa decide quando gravar (com o "Salvar" do lote, ou na
 * hora, no lote ao vivo). Os planos e os textos vêm sempre da API (tabela `sponsorship_plans`).
 *
 * O plano é cobrado no cartão cadastrado quando é gravado (D-73, D-77); se o cartão for recusado, dá
 * para pagar com Pix (`useSponsorshipCheckout`). Sem cartão, escolher um plano abre o cadastro do
 * cartão; o cartão fica salvo em Configurações → Pagamento.
 */
export function SponsorshipSection({
  status,
  saved,
  value,
  onChange,
  deferred = true,
  disabled = false,
}: {
  status: AuctionStatus;
  saved: AuctionSponsorship | null;
  value: SponsorshipTier | null;
  onChange: (tier: SponsorshipTier | null) => void;
  /** true: grava junto com o lote ("Vale quando você salvar"). */
  deferred?: boolean;
  disabled?: boolean;
}) {
  const confirm = useConfirm();
  const [plans, setPlans] = useState<PlansResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  /** Plano escolhido esperando o cadastro do cartão. */
  const [needsCard, setNeedsCard] = useState<SponsorshipTier | null>(null);
  const router = useRouter();
  const switchId = useId();
  const savedTier = saved?.plan ?? null;
  const rule = rules(status, savedTier);

  useEffect(() => {
    void panelRequest<PlansResponse>("sponsorship-plans").then((r) => {
      if (r.ok && r.data) setPlans(r.data);
      else setLoadError(r.message ?? "Não foi possível carregar os planos.");
    });
  }, []);

  if (!rule.visible) return null;

  const listed = plans?.listed_in_discovery ?? true;
  // O plano mostrado: o escolhido agora, com os textos da tabela; se o plano saiu do ar, o salvo.
  const plan = value ? (plans?.data.find((p) => p.key === value) ?? null) : null;
  const shown = value
    ? plan
      ? { name: plan.name, text: formatCents(plan.price_cents) }
      : saved && saved.plan === value
        ? { name: saved.plan_name, text: formatCents(saved.price_cents) }
        : null
    : null;
  const pending = deferred && value !== savedTier;
  const locked = disabled || (!listed && value === null);
  const canUpgrade = (plans?.data ?? []).some((p) => p.key !== value && rule.allows(p.key) && !p.sold_out);
  const paid = saved?.paid ?? null;
  const card = plans?.card ?? null;
  /** Quanto o plano `tier` cobra: o preço inteiro, ou só a diferença ao subir com o lote ao vivo. */
  const charge = (tier: SponsorshipTier) => {
    const cents = plans?.data.find((p) => p.key === tier)?.price_cents ?? 0;
    return status === "live" ? Math.max(0, cents - (paid?.amount_cents ?? 0)) : cents;
  };

  async function remove() {
    const ok = await confirm({
      title: "Tirar o destaque deste leilão?",
      description: [
        deferred ? "Ele volta a aparecer na página Ao vivo sem destaque quando você salvar o lote." : null,
        paid ? `Os ${formatCents(paid.amount_cents)} pagos voltam ${refundTo(paid)}.` : null,
      ]
        .filter(Boolean)
        .join(" ") || undefined,
      confirmLabel: "Tirar destaque",
      cancelLabel: "Manter",
    });
    if (ok) onChange(null);
  }

  return (
    <section aria-labelledby={`${switchId}-h`} className="flex flex-col gap-4 rounded-card border border-dl-line bg-dl-card p-4 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id={`${switchId}-h`} className="font-brand text-lg font-bold text-dl-ink">
            Patrocinar leilão
          </h2>
          <p className="text-sm text-dl-ink-muted">
            Seu leilão aparece com destaque em{" "}
            <Link href="/aovivo" target="_blank" className="font-medium text-dl-copper underline-offset-4 hover:underline">
              Leilões ao vivo
            </Link>
            , a página que junta os leilões de todas as lojas.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          id={switchId}
          aria-checked={value !== null}
          aria-label="Patrocinar este leilão"
          disabled={locked || (value !== null && !rule.canRemove) || !plans}
          onClick={() => (value === null ? setChoosing(true) : void remove())}
          className="group relative inline-flex h-7 w-12 shrink-0 items-center rounded-full bg-dl-line transition-colors duration-150 ease-ui aria-checked:bg-dl-copper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dl-copper disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span aria-hidden className="absolute left-1 size-5 rounded-full bg-dl-card shadow-sm transition-transform duration-150 ease-ui group-aria-checked:translate-x-5" />
        </button>
      </div>

      {loadError ? <Alert tone="error" title={loadError} /> : null}

      {!listed && value === null ? (
        <Alert tone="info" title="Sua página está fora de Leilões ao vivo">
          <p>Para patrocinar, ligue “Mostrar minha página em Leilões ao vivo”.</p>
          <Link href="/painel/configuracoes/aovivo" className={buttonClass("secondary", "mt-3")}>
            <Settings aria-hidden className="size-4" />
            Abrir Configurações
          </Link>
        </Alert>
      ) : null}

      {value && shown ? (
        <div className="flex flex-col gap-3 rounded-field border border-dl-copper/30 bg-dl-copper/5 p-4 sm:flex-row sm:items-center">
          <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-dl-copper/10 text-dl-copper">
            {(() => {
              const Icon = ICONS[value];
              return <Icon className="size-5" />;
            })()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-dl-ink">Plano {shown.name}</p>
            <p className="text-sm text-dl-ink-muted tabular">{shown.text}</p>
            {pending ? (
              <p className="mt-1 text-sm font-medium text-dl-copper">
                Vale quando você salvar o lote: {formatCents(charge(value))} {card ? `no cartão ${cardName(card)}` : "no seu cartão"}
                {paid ? `, e os ${formatCents(paid.amount_cents)} do plano anterior voltam ${refundTo(paid)}` : ""}.
              </p>
            ) : paid ? (
              <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-dl-ink-muted tabular">
                <CreditCard aria-hidden className="size-4" />
                Pago: {formatCents(paid.amount_cents)} {paid.card ? `no cartão ${cardName(paid.card)}` : "com Pix"}
              </p>
            ) : null}
            {status === "live" && !rule.canRemove ? <p className="mt-1 text-sm text-dl-ink-muted">Com o leilão ao vivo, dá só para subir de plano.</p> : null}
          </div>
          <div className="flex flex-wrap gap-2">
            {canUpgrade && !disabled ? (
              <button type="button" className={buttonClass("secondary")} onClick={() => setChoosing(true)}>
                Trocar plano
              </button>
            ) : null}
            {rule.canRemove && !disabled ? (
              <button type="button" className={buttonClass("ghost", "text-state-outbid")} onClick={() => void remove()}>
                Remover
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {deferred && value === null && saved !== null ? (
        <p className="text-sm font-medium text-dl-copper">
          O destaque sai quando você salvar o lote{saved?.paid ? `, e os ${formatCents(saved.paid.amount_cents)} pagos voltam ${refundTo(saved.paid)}` : ""}.
        </p>
      ) : null}

      {choosing && plans ? (
        <PlansModal
          plans={plans.data}
          current={value}
          allows={rule.allows}
          card={card}
          charge={charge}
          deferred={deferred}
          refund={status === "live" ? null : paid}
          onClose={() => setChoosing(false)}
          onChoose={(tier) => {
            setChoosing(false);
            if (card) onChange(tier);
            else setNeedsCard(tier);
          }}
        />
      ) : null}

      {needsCard && plans ? (
        <CardModal
          plan={plans.data.find((p) => p.key === needsCard)?.name ?? ""}
          amount={charge(needsCard)}
          deferred={deferred}
          onClose={() => setNeedsCard(null)}
          onSaved={(saved) => {
            const tier = needsCard;
            setPlans({ ...plans, card: { brand_label: saved.brand_label, last4: saved.last4 } });
            setNeedsCard(null);
            onChange(tier);
            // O formulário do lote deixa de pedir o cartão para agendar.
            router.refresh();
          }}
        />
      ) : null}
    </section>
  );
}

/** Modal "Patrocinar leilão" (RF-S03): os 3 planos lado a lado; no celular, empilhados com o Diamante primeiro. */
function PlansModal({
  plans,
  current,
  allows,
  card,
  charge,
  deferred,
  refund,
  onClose,
  onChoose,
}: {
  plans: SponsorshipPlan[];
  current: SponsorshipTier | null;
  allows: (tier: SponsorshipTier) => boolean;
  /** Cartão da cobrança; sem cartão, "Escolher" abre o cadastro dele. */
  card: SponsorshipCard | null;
  charge: (tier: SponsorshipTier) => number;
  deferred: boolean;
  /** O que já foi pago e volta para o cartão se o plano mudar (antes do leilão começar). */
  refund: AuctionSponsorship["paid"];
  onClose: () => void;
  onChoose: (tier: SponsorshipTier) => void;
}) {
  const available = (p: SponsorshipPlan) => allows(p.key) && !p.sold_out && p.key !== current;
  const initial =
    plans.find((p) => p.recommended && available(p)) ?? plans.find((p) => available(p)) ?? null;
  const [selected, setSelected] = useState<SponsorshipTier | null>(initial?.key ?? null);
  const chosen = plans.find((p) => p.key === selected) ?? null;
  const name = useId();

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      icon={<Sparkles className="size-5" />}
      title="Patrocinar leilão"
      description="Escolha como o seu leilão aparece em Leilões ao vivo."
      footer={
        <>
          <button type="button" className={buttonClass("secondary")} onClick={onClose}>
            Agora não
          </button>
          <button type="button" data-autofocus className={buttonClass("primary")} disabled={!chosen} onClick={() => chosen && onChoose(chosen.key)}>
            {!chosen ? "Escolher plano" : !card ? `Escolher ${chosen.name} e cadastrar cartão` : deferred ? `Escolher ${chosen.name}` : `Pagar ${formatCents(charge(chosen.key))}`}
          </button>
        </>
      }
    >
      <div role="radiogroup" aria-label="Planos" className="grid gap-3 md:grid-cols-3">
        {plans.map((p) => {
          const Icon = ICONS[p.key];
          const enabled = available(p);
          const isCurrent = p.key === current;
          return (
            <div
              key={p.key}
              className={`relative flex flex-col gap-3 rounded-card border p-4 transition-colors has-checked:border-dl-copper has-checked:bg-dl-copper/5 has-checked:ring-1 has-checked:ring-dl-copper ${
                enabled ? "border-dl-line" : "border-dl-line opacity-60"
              }`}
            >
              <label className={`flex flex-col gap-3 ${enabled ? "cursor-pointer" : "cursor-not-allowed"}`}>
                <input
                  type="radio"
                  name={name}
                  value={p.key}
                  className="sr-only"
                  checked={selected === p.key}
                  disabled={!enabled}
                  onChange={() => setSelected(p.key)}
                />
                <span className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <span aria-hidden className="flex size-9 items-center justify-center rounded-full bg-dl-copper/10 text-dl-copper">
                      <Icon className="size-[18px]" />
                    </span>
                    <span className="font-brand text-lg font-bold text-dl-ink">{p.name}</span>
                  </span>
                  {p.sold_out ? (
                    <span className="rounded-full bg-dl-page px-2 py-0.5 text-xs font-semibold text-dl-ink-muted">Esgotado</span>
                  ) : isCurrent ? (
                    <span className="rounded-full bg-dl-page px-2 py-0.5 text-xs font-semibold text-dl-ink-muted">Plano atual</span>
                  ) : p.recommended ? (
                    <span className="rounded-full bg-dl-copper px-2 py-0.5 text-xs font-semibold text-white">Recomendado</span>
                  ) : null}
                </span>
                <span>
                  {/* Sem parcelamento por enquanto (P-10): cobrança sempre do valor cheio. */}
                  <span className="block text-2xl font-bold text-dl-ink tabular">{formatCents(p.price_cents)}</span>
                </span>
                <ul className="flex flex-col gap-1.5 text-sm text-dl-ink">
                  {p.summary.map((line) => (
                    <li key={line} className="flex gap-2">
                      <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-dl-copper-icon" />
                      {line}
                    </li>
                  ))}
                </ul>
              </label>
              {p.details.length > 0 ? (
                <details className="group mt-auto border-t border-dl-line pt-2 text-sm">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-medium text-dl-copper [&::-webkit-details-marker]:hidden">
                    Entenda os benefícios
                    <ChevronDown aria-hidden className="size-4 transition-transform duration-150 group-open:rotate-180" />
                  </summary>
                  <dl className="flex flex-col gap-2 pb-1">
                    {p.details.map((d) => (
                      <div key={d.title}>
                        <dt className="font-semibold text-dl-ink">{d.title}</dt>
                        <dd className="text-dl-ink-muted">{d.body}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
              ) : null}
            </div>
          );
        })}
      </div>
      <div className="flex flex-col gap-1 rounded-field bg-dl-page p-3 text-sm text-dl-ink-muted">
        <p className="flex items-start gap-2 text-dl-ink">
          <CreditCard aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>
            {chosen ? <strong className="tabular">{formatCents(charge(chosen.key))}</strong> : "O valor do plano"}{" "}
            {deferred ? "é cobrado" : "é cobrado agora"} {card ? `no cartão ${cardName(card)}` : "no seu cartão de crédito"}
            {deferred ? ", quando você salvar o lote." : "."} Se o cartão for recusado, dá para pagar com Pix.
            {!card ? " Você ainda não tem cartão cadastrado: pedimos os dados no próximo passo." : ""}
          </span>
        </p>
        {refund ? (
          <p>
            Os {formatCents(refund.amount_cents)} pagos pelo plano atual voltam {refundTo(refund)}.
          </p>
        ) : null}
        <p>
          {deferred
            ? "Vale do momento em que você salvar até o fim do leilão. Tirando o destaque ou cancelando o leilão antes de ele começar, o valor é devolvido."
            : "Com o leilão ao vivo, subir de plano cobra só a diferença para o que você já pagou."}
        </p>
      </div>
    </Modal>
  );
}

/** Cadastro do cartão quando o leiloeiro escolhe um plano sem ter cartão (D-73). */
function CardModal({
  plan,
  amount,
  deferred,
  onClose,
  onSaved,
}: {
  plan: string;
  amount: number;
  deferred: boolean;
  onClose: () => void;
  onSaved: (card: PaymentCard) => void;
}) {
  const [busy, setBusy] = useState(false);
  const formId = useId();
  // Fora do <form> do lote no DOM: formulário dentro de formulário não é HTML válido.
  return createPortal(
    <Modal
      open
      onClose={onClose}
      icon={<CreditCard className="size-5" />}
      title="Cadastre um cartão de crédito"
      description={`O plano ${plan} (${formatCents(amount)}) é cobrado nele${deferred ? " quando você salvar o lote" : ""}. O cartão fica salvo em Configurações → Pagamento.`}
      footer={
        <>
          <button type="button" className={buttonClass("secondary")} onClick={onClose} disabled={busy}>
            Voltar
          </button>
          <button type="submit" form={formId} className={buttonClass("primary")} disabled={busy}>
            {busy ? "Salvando…" : deferred ? "Salvar cartão" : `Salvar cartão e pagar ${formatCents(amount)}`}
          </button>
        </>
      }
    >
      <CardEntryForm id={formId} onBusy={setBusy} onSaved={onSaved} />
    </Modal>,
    document.body,
  );
}

/** Lote ao vivo (o formulário fica travado): escolher ou subir de plano grava (e debita) na hora. */
export function LiveSponsorship({ auctionId, saved }: { auctionId: string; saved: AuctionSponsorship | null }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [checkout, checkoutDialog] = useSponsorshipCheckout();
  return (
    <div className="flex flex-col gap-3">
      {error ? <Alert tone="error" title={error} /> : null}
      {checkoutDialog}
      <SponsorshipSection
        status="live"
        saved={saved}
        value={saved?.plan ?? null}
        deferred={false}
        disabled={busy}
        onChange={async (tier) => {
          if (!tier) return;
          setBusy(true);
          setError(null);
          const failure = await checkout(auctionId, tier);
          setBusy(false);
          if (failure) setError(`Não foi possível salvar o destaque: ${failure}`);
          else router.refresh();
        }}
      />
    </div>
  );
}

/**
 * Grava o patrocínio depois de salvar o lote (RF-S04), o que cobra o plano (`checkout`, de
 * `useSponsorshipCheckout`). Devolve a mensagem de erro, se houver.
 */
export async function syncSponsorship(
  auctionId: string,
  saved: SponsorshipTier | null,
  wanted: SponsorshipTier | null,
  checkout: (auctionId: string, plan: SponsorshipTier) => Promise<string | null>,
): Promise<string | null> {
  if (saved === wanted) return null;
  if (wanted) return checkout(auctionId, wanted);
  const result = await panelRequest(`auctions/${auctionId}/sponsorship`, { method: "DELETE" });
  return result.ok ? null : (result.message ?? "tente de novo.");
}
