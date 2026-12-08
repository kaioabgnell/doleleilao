"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { buttonClass } from "@/components/ui/button-styles";

/**
 * Faixa no topo do painel quando há taxa não paga (D-78): enquanto isso, não dá para agendar
 * leilões nem patrocinar. Some nas telas de Pagamento e Cobranças, que já mostram o aviso.
 */
export function OverdueNotice({ count }: { count: number }) {
  const pathname = usePathname();
  if (count === 0 || pathname.startsWith("/painel/configuracoes/cobrancas") || pathname.startsWith("/painel/configuracoes/pagamento")) return null;
  return (
    <div role="alert" className="mb-6 flex flex-col gap-3 rounded-card border border-state-outbid/30 bg-state-outbid/8 p-4 sm:flex-row sm:items-center">
      <span aria-hidden className="hidden size-2 shrink-0 rounded-full bg-state-outbid sm:block" />
      <p className="flex-1 text-sm text-dl-ink">
        <strong className="font-semibold">{count === 1 ? "Uma taxa não foi paga." : `${count} taxas não foram pagas.`}</strong>{" "}
        <span className="text-dl-ink-muted">Enquanto isso, não dá para agendar leilões nem patrocinar.</span>
      </p>
      <Link href="/painel/configuracoes/cobrancas?status=open" className={buttonClass("primary", "shrink-0")}>
        Pagar agora
      </Link>
    </div>
  );
}
