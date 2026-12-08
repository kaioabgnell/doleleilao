"use client";

import { useState, useTransition } from "react";
import { ChevronDown } from "lucide-react";
import { paymentLines } from "@/app/admin/actions";
import type { PaymentLine } from "@/lib/api-types";
import { formatCents } from "@/lib/money";

/** Abre a taxa de cada item de uma cobrança (as linhas vêm só quando pedidas). */
export function PaymentLines({ auctioneerId, paymentId }: { auctioneerId: string; paymentId: string }) {
  const [lines, setLines] = useState<PaymentLine[] | null>(null);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && lines === null) {
      start(async () => {
        const result = await paymentLines(auctioneerId, paymentId);
        if (result === null) setFailed(true);
        else setLines(result ?? []);
      });
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="inline-flex min-h-11 items-center gap-1 rounded-field text-sm font-medium text-dl-copper focus-visible:outline-2 focus-visible:outline-dl-copper"
      >
        Itens
        <ChevronDown aria-hidden className={`size-4 transition-transform duration-150 ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? (
        <div className="mt-1 min-w-56 text-left">
          {pending ? <p className="text-dl-ink-muted">Carregando…</p> : null}
          {failed ? <p className="text-state-outbid">Não foi possível carregar.</p> : null}
          {lines && lines.length === 0 ? <p className="text-dl-ink-muted">Sem itens (patrocínio).</p> : null}
          {lines && lines.length > 0 ? (
            <ul className="flex flex-col gap-1">
              {lines.map((line, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <span className={line.refunded ? "text-dl-ink-muted line-through" : "text-dl-ink"}>{line.item_title}</span>
                  <span className="whitespace-nowrap text-dl-ink-muted tabular">
                    {(line.rate_bps / 100).toLocaleString("pt-BR")}% de {formatCents(line.base_cents)} = {formatCents(line.fee_cents)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
