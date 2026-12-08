import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ReceiptText } from "lucide-react";
import { PaymentStatusBadge } from "@/components/billing/payment-status-badge";
import { Alert } from "@/components/ui/alert";
import { buttonClass } from "@/components/ui/button-styles";
import type { BillingPayment, PaymentList } from "@/lib/api-types";
import { panelApi } from "@/lib/auctioneer";
import { formatCents } from "@/lib/money";
import { PaymentActions } from "./payment-actions";

export const metadata: Metadata = { title: "Cobranças" };

const tabs: { key: "" | "open" | "paid" | "refunded"; label: string }[] = [
  { key: "", label: "Todas" },
  { key: "open", label: "Em aberto" },
  { key: "paid", label: "Pagas" },
  { key: "refunded", label: "Estornadas" },
];

const shortDate = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" });

/** Configurações → Cobranças (D-80): o que foi cobrado, de qual leilão, e o que está em aberto. */
export default function PaymentsPage(props: PageProps<"/painel/configuracoes/cobrancas">) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm font-medium text-dl-ink-muted">Configurações</p>
        <h1 className="font-brand text-2xl font-bold text-dl-ink sm:text-3xl">Cobranças</h1>
        <p className="mt-1 max-w-3xl text-dl-ink-muted">
          As taxas dos leilões encerrados e os patrocínios, com o leilão de cada uma. O cartão fica em{" "}
          <Link href="/painel/configuracoes/pagamento" className="font-medium text-dl-copper underline underline-offset-4">
            Configurações → Pagamento
          </Link>
          .
        </p>
      </div>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-card bg-dl-card" aria-busy="true" />}>
        <PaymentsContent searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function PaymentsContent({ searchParams }: Pick<PageProps<"/painel/configuracoes/cobrancas">, "searchParams">) {
  const params = await searchParams;
  const status = typeof params.status === "string" && tabs.some((t) => t.key === params.status) ? params.status : "";
  const page = typeof params.pagina === "string" ? Number(params.pagina) || 1 : 1;
  const query = new URLSearchParams({ ...(status && { status }), page: String(page) });
  const result = await panelApi<PaymentList>(`/auctioneer/billing/payments?${query}`);
  if (!result.ok) throw new Error(result.problem.detail ?? "Não foi possível carregar as cobranças.");
  const { data, meta, summary, counts } = result.data;
  const link = (extra: Record<string, string>) => `/painel/configuracoes/cobrancas?${new URLSearchParams({ ...(status && { status }), ...extra })}`;

  return (
    <div className="flex flex-col gap-4">
      {result.data.test_mode ? (
        <Alert tone="info" title="Modo de teste: estas cobranças não são de verdade">
          A Stripe está com as chaves de teste: só cartões de teste funcionam e nenhum dinheiro é movimentado. Quando o modo real for ligado, estas cobranças
          saem daqui.
        </Alert>
      ) : null}
      {summary.overdue_count > 0 ? (
        <Alert tone="error" title={summary.overdue_count === 1 ? "Uma taxa não foi paga" : `${summary.overdue_count} taxas não foram pagas`}>
          Enquanto houver taxa em aberto, não dá para agendar leilões nem patrocinar. Pague com o cartão ou com Pix aqui embaixo, ou troque o cartão em
          Configurações → Pagamento.
        </Alert>
      ) : null}

      <dl className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-card border border-dl-line bg-dl-card p-4">
          <dt className="text-sm text-dl-ink-muted">Pago este mês</dt>
          <dd className="mt-1 font-brand text-2xl font-bold text-dl-ink tabular">{formatCents(summary.paid_this_month_cents)}</dd>
        </div>
        <div className="rounded-card border border-dl-line bg-dl-card p-4">
          <dt className="text-sm text-dl-ink-muted">Em aberto</dt>
          <dd className={`mt-1 font-brand text-2xl font-bold tabular ${summary.open_cents > 0 ? "text-state-outbid" : "text-dl-ink"}`}>
            {formatCents(summary.open_cents)}
          </dd>
          {summary.open_count > 0 ? (
            <dd className="text-sm text-dl-ink-muted">{summary.open_count === 1 ? "1 cobrança" : `${summary.open_count} cobranças`}</dd>
          ) : null}
        </div>
      </dl>

      <nav aria-label="Filtrar por situação" className="flex gap-1 overflow-x-auto">
        {tabs.map((tab) => {
          const active = status === tab.key;
          return (
            <Link
              key={tab.key}
              href={tab.key ? `/painel/configuracoes/cobrancas?status=${tab.key}` : "/painel/configuracoes/cobrancas"}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium ${active ? "bg-dl-ink text-white" : "bg-dl-card text-dl-ink-muted hover:text-dl-ink"}`}
            >
              {tab.label} <span className="tabular opacity-70">{counts[tab.key || "all"]}</span>
            </Link>
          );
        })}
      </nav>

      {data.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-card border border-dashed border-dl-line bg-dl-card px-6 py-12 text-center">
          <ReceiptText aria-hidden className="size-8 text-dl-copper-icon" />
          <p className="font-semibold text-dl-ink">{status ? "Nenhuma cobrança aqui" : "Nenhuma cobrança ainda"}</p>
          <p className="max-w-sm text-sm text-dl-ink-muted">Quando um leilão termina com itens vendidos, a taxa aparece aqui. Os patrocínios também.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-card border border-dl-line bg-dl-card">
          <table className="w-full min-w-[44rem] text-sm">
            <caption className="sr-only">Cobranças{status ? `: ${tabs.find((t) => t.key === status)?.label}` : ""}</caption>
            <thead>
              <tr className="border-b border-dl-line text-left text-dl-ink-muted">
                <th scope="col" className="px-4 py-3 font-medium">
                  Data
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Referente a
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Valor
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Forma
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Situação
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.map((payment) => (
                <tr key={payment.id} className="border-b border-dl-line align-top last:border-0">
                  <td className="px-4 py-3 whitespace-nowrap text-dl-ink tabular">{shortDate.format(new Date(payment.created_at))}</td>
                  <td className="px-4 py-3">
                    {payment.auction.id ? (
                      <Link
                        href={`/painel/leiloes/${payment.auction.id}`}
                        className="font-medium text-dl-ink underline-offset-4 hover:text-dl-copper hover:underline"
                      >
                        {payment.auction.name}
                      </Link>
                    ) : (
                      <span className="font-medium text-dl-ink">{payment.auction.name}</span>
                    )}
                    <span className="block text-dl-ink-muted">{payment.description}</span>
                    {payment.status === "failed" && payment.failure_message ? (
                      <span className="mt-1 block text-state-outbid">{payment.failure_message}</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap tabular">
                    <span className="font-semibold text-dl-ink">{formatCents(payment.amount_cents)}</span>
                    {payment.refunded_cents > 0 ? <span className="block text-dl-ink-muted">estornado {formatCents(payment.refunded_cents)}</span> : null}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-dl-ink-muted">{methodLabel(payment)}</td>
                  <td className="px-4 py-3">
                    <PaymentStatusBadge status={payment.status} />
                    {payment.status === "failed" && payment.next_attempt_at ? (
                      <span className="mt-1 block text-xs text-dl-ink-muted">Nova tentativa em {shortDate.format(new Date(payment.next_attempt_at))}</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <PaymentActions payment={payment} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {meta.last_page > 1 ? (
        <nav aria-label="Páginas" className="flex justify-center gap-2">
          {page > 1 ? (
            <Link href={link({ pagina: String(page - 1) })} className={buttonClass("secondary")}>
              Anterior
            </Link>
          ) : null}
          <span className="flex min-h-11 items-center px-3 text-sm text-dl-ink-muted tabular">
            {meta.page} de {meta.last_page}
          </span>
          {page < meta.last_page ? (
            <Link href={link({ pagina: String(page + 1) })} className={buttonClass("secondary")}>
              Próxima
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}

/** "Visa •••• 4242", "Pix" ou "—" (ainda não paga). */
function methodLabel(payment: BillingPayment): string {
  if (payment.method === "pix") return "Pix";
  if (payment.card) return `${payment.card.brand_label} •••• ${payment.card.last4}`;
  return "—";
}
