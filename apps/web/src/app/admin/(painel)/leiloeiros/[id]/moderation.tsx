"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Ban, BadgePercent, RotateCcw } from "lucide-react";
import { banAuctioneer, reactivateAuctioneer, setFeeExemption } from "@/app/admin/actions";
import { Alert } from "@/components/ui/alert";
import { buttonClass } from "@/components/ui/button-styles";
import { dangerButton, Modal, useConfirm } from "@/components/ui/dialog";
import { Field, inputClass } from "@/components/ui/field";
import type { PlatformAuctioneer } from "@/lib/admin-types";

/**
 * Ações da equipe Dole Leilão num leiloeiro (D-81): banir (com motivo, D-82), reativar e ligar ou
 * desligar a isenção da taxa por item arrematado (D-83).
 */
export function Moderation({ auctioneer }: { auctioneer: PlatformAuctioneer }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [banOpen, setBanOpen] = useState(false);
  const [exemptOpen, setExemptOpen] = useState(false);
  const [reason, setReason] = useState("");

  const banned = auctioneer.status === "banned";
  const exempt = auctioneer.fee_exemption !== null;
  const toCancel = auctioneer.auctions.live + auctioneer.auctions.scheduled + auctioneer.auctions.draft;

  function run(action: () => Promise<{ ok: boolean; message?: string }>, after?: () => void) {
    setError(null);
    start(async () => {
      const result = await action();
      if (!result.ok) {
        setError(result.message ?? "Não foi possível concluir.");
        return;
      }
      after?.();
      setReason("");
      router.refresh();
    });
  }

  async function reactivate() {
    const ok = await confirm({
      title: `Reativar ${auctioneer.display_name}?`,
      description: "A loja volta ao ar e o leiloeiro volta a entrar no painel. Os leilões cancelados no banimento não voltam.",
      confirmLabel: "Reativar",
      icon: <RotateCcw aria-hidden className="size-5" />,
    });
    if (ok) run(() => reactivateAuctioneer(auctioneer.id));
  }

  async function removeExemption() {
    const ok = await confirm({
      title: "Voltar a cobrar as taxas?",
      description: "Os leilões que terminarem a partir de agora pagam a taxa por item arrematado normalmente.",
      confirmLabel: "Desligar a isenção",
    });
    if (ok) run(() => setFeeExemption(auctioneer.id, false, ""));
  }

  return (
    <section aria-labelledby="acoes" className="flex flex-col gap-3 rounded-card border border-dl-line bg-dl-card p-4">
      <h2 id="acoes" className="font-semibold text-dl-ink">
        Ações
      </h2>
      {error ? <Alert tone="error" title={error} /> : null}
      <div className="flex flex-wrap gap-2">
        {banned ? (
          <button type="button" className={buttonClass("primary")} onClick={reactivate} disabled={pending}>
            <RotateCcw aria-hidden className="size-4" />
            Reativar
          </button>
        ) : (
          <button type="button" className={dangerButton} onClick={() => setBanOpen(true)} disabled={pending}>
            <Ban aria-hidden className="size-4" />
            Banir
          </button>
        )}
        {exempt ? (
          <button type="button" className={buttonClass("secondary")} onClick={removeExemption} disabled={pending}>
            <BadgePercent aria-hidden className="size-4" />
            Desligar a isenção de taxas
          </button>
        ) : (
          <button type="button" className={buttonClass("secondary")} onClick={() => setExemptOpen(true)} disabled={pending}>
            <BadgePercent aria-hidden className="size-4" />
            Isentar das taxas
          </button>
        )}
      </div>

      <Modal
        open={banOpen}
        onClose={() => setBanOpen(false)}
        tone="danger"
        icon={<Ban aria-hidden className="size-5" />}
        title={`Banir ${auctioneer.display_name}?`}
        description={
          <>
            A loja sai do ar na hora e mostra o aviso com o suporte@. O leiloeiro perde o acesso ao painel.{" "}
            {toCancel > 0 ? (
              <strong className="font-semibold text-dl-ink">
                {toCancel === 1 ? "1 leilão será cancelado" : `${toCancel} leilões serão cancelados`}
                {auctioneer.auctions.live > 0 ? ` (${auctioneer.auctions.live} ao vivo: os itens já arrematados são anulados)` : ""}.
              </strong>
            ) : (
              "Não há leilões para cancelar."
            )}{" "}
            Patrocínios pagos não são devolvidos.
          </>
        }
        footer={
          <>
            <button type="button" className={buttonClass("secondary")} onClick={() => setBanOpen(false)} data-autofocus="">
              Cancelar
            </button>
            <button
              type="button"
              className={dangerButton}
              disabled={pending || reason.trim().length < 3}
              onClick={() => run(() => banAuctioneer(auctioneer.id, reason), () => setBanOpen(false))}
            >
              {pending ? "Banindo…" : "Banir"}
            </button>
          </>
        }
      >
        <Field id="ban-reason" label="Motivo" hint="Fica no histórico. O leiloeiro não vê.">
          <textarea
            id="ban-reason"
            aria-describedby="ban-reason-hint"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            rows={3}
            className={`${inputClass} min-h-24 py-2`}
          />
        </Field>
      </Modal>

      <Modal
        open={exemptOpen}
        onClose={() => setExemptOpen(false)}
        icon={<BadgePercent aria-hidden className="size-5" />}
        title={`Isentar ${auctioneer.display_name} das taxas?`}
        description="Enquanto a isenção estiver ligada, os leilões que terminarem não pagam a taxa por item arrematado e o leiloeiro agenda sem cartão. Os patrocínios continuam cobrados."
        footer={
          <>
            <button type="button" className={buttonClass("secondary")} onClick={() => setExemptOpen(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className={buttonClass("primary")}
              disabled={pending}
              data-autofocus=""
              onClick={() => run(() => setFeeExemption(auctioneer.id, true, reason), () => setExemptOpen(false))}
            >
              {pending ? "Salvando…" : "Isentar"}
            </button>
          </>
        }
      >
        <Field id="exempt-reason" label="Motivo (opcional)" hint="Fica no histórico.">
          <input id="exempt-reason" aria-describedby="exempt-reason-hint" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} className={inputClass} />
        </Field>
      </Modal>
    </section>
  );
}
