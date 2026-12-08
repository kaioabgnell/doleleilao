import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ExternalLink, ReceiptText } from "lucide-react";
import { AccountStatusBadge, ExemptBadge } from "@/components/admin/account-status-badge";
import { PaymentStatusBadge } from "@/components/billing/payment-status-badge";
import { Alert } from "@/components/ui/alert";
import { buttonClass } from "@/components/ui/button-styles";
import { adminApi } from "@/lib/admin";
import type { PlatformAuctioneer, PlatformPaymentList } from "@/lib/admin-types";
import type { BillingPayment } from "@/lib/api-types";
import { formatCents } from "@/lib/money";
import { Moderation } from "./moderation";
import { PaymentLines } from "./payment-lines";

export const metadata: Metadata = { title: "Leiloeiro" };

const shortDate = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" });
const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

const tabs: { key: "" | "open" | "paid" | "refunded"; label: string }[] = [
  { key: "", label: "Todas" },
  { key: "open", label: "Em aberto" },
  { key: "paid", label: "Pagas" },
  { key: "refunded", label: "Estornadas" },
];

/** Resumo de um leiloeiro (D-81): quanto pagou, leilões ao vivo e a realizar, pagamentos e ações. */
export default function AuctioneerPage(props: PageProps<"/admin/leiloeiros/[id]">) {
  return (
    <>
      <Link href="/admin" className="inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-medium text-dl-ink-muted hover:text-dl-ink">
        <ArrowLeft aria-hidden className="size-4" />
        Leiloeiros
      </Link>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-card bg-dl-card" aria-busy="true" />}>
        <AuctioneerContent params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

async function AuctioneerContent({ params, searchParams }: Pick<PageProps<"/admin/leiloeiros/[id]">, "params" | "searchParams">) {
  const { id } = await params;
  const query = await searchParams;
  const result = await adminApi<{ auctioneer: PlatformAuctioneer }>(`/auctioneers/${encodeURIComponent(id)}`);
  if (!result.ok && result.status === 404) notFound();
  if (!result.ok) throw new Error(result.problem.detail ?? "Não foi possível carregar o leiloeiro.");
  const a = result.data.auctioneer;
  const status = typeof query.status === "string" && tabs.some((t) => t.key === query.status) ? query.status : "";
  const page = typeof query.pagina === "string" ? Number(query.pagina) || 1 : 1;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-brand text-2xl font-bold text-dl-ink sm:text-3xl">{a.display_name}</h1>
          <AccountStatusBadge status={a.status} />
          {a.fee_exemption ? <ExemptBadge /> : null}
        </div>
        <p className="text-dl-ink-muted">
          {a.company_name} ·{" "}
          {a.status === "active" ? (
            <a href={`/${a.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-dl-copper underline-offset-4 hover:underline">
              doleleilao.com.br/{a.slug}
              <ExternalLink aria-hidden className="size-3.5" />
            </a>
          ) : (
            <>doleleilao.com.br/{a.slug}</>
          )}
        </p>
        {a.owner ? (
          <p className="text-sm text-dl-ink-muted">
            {a.owner.name} · {a.owner.email}
            {a.owner.phone ? ` · ${a.owner.phone}` : ""}
            {a.owner.email_verified ? "" : " · e-mail não confirmado"}
            {a.created_at ? ` · cadastro em ${shortDate.format(new Date(a.created_at))}` : ""}
          </p>
        ) : null}
      </div>

      {a.status === "banned" ? (
        <Alert tone="error" title="Leiloeiro banido">
          A loja está fora do ar e mostra o aviso com o suporte@. O painel dele está bloqueado.
        </Alert>
      ) : null}
      {a.fee_exemption ? (
        <Alert tone="info" title="Isento da taxa por item arrematado">
          {a.fee_exemption.since ? `Desde ${dateTime.format(new Date(a.fee_exemption.since))}. ` : ""}
          {a.fee_exemption.reason ? `Motivo: ${a.fee_exemption.reason}. ` : ""}
          Os patrocínios continuam cobrados.
        </Alert>
      ) : null}

      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Pago à plataforma" value={formatCents(a.summary.paid_cents)} detail={`Taxas ${formatCents(a.summary.paid_fees_cents)} · patrocínios ${formatCents(a.summary.paid_sponsorships_cents)}`} />
        <Stat
          label="Em aberto"
          value={formatCents(a.summary.open_cents)}
          tone={a.summary.open_cents > 0 ? "alert" : undefined}
          detail={a.summary.overdue_count > 0 ? (a.summary.overdue_count === 1 ? "1 taxa atrasada" : `${a.summary.overdue_count} taxas atrasadas`) : undefined}
        />
        <Stat label="Leilões ao vivo" value={String(a.auctions.live)} tone={a.auctions.live > 0 ? "live" : undefined} />
        <Stat label="A realizar" value={String(a.auctions.scheduled)} detail={`${a.auctions.draft} em rascunho · ${a.auctions.finished} encerrados`} />
      </dl>

      <Moderation auctioneer={a} />

      <section aria-labelledby="leiloes" className="flex flex-col gap-3">
        <h2 id="leiloes" className="font-brand text-lg font-bold text-dl-ink">
          Leilões ao vivo e a realizar
        </h2>
        {a.upcoming.length === 0 ? (
          <p className="text-dl-ink-muted">Nenhum leilão ao vivo ou agendado.</p>
        ) : (
          <ul className="divide-y divide-dl-line rounded-card border border-dl-line bg-dl-card">
            {a.upcoming.map((auction) => (
              <li key={auction.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <span>
                  {a.status === "active" ? (
                    <a href={auction.url} target="_blank" rel="noreferrer" className="font-medium text-dl-ink underline-offset-4 hover:text-dl-copper hover:underline">
                      {auction.name}
                    </a>
                  ) : (
                    <span className="font-medium text-dl-ink">{auction.name}</span>
                  )}
                  <span className="block text-dl-ink-muted">
                    {auction.items_count === 1 ? "1 item" : `${auction.items_count} itens`}
                    {auction.starts_at ? ` · ${dateTime.format(new Date(auction.starts_at))}` : ""}
                  </span>
                </span>
                {auction.status === "live" ? (
                  <span className="rounded-full bg-state-live/10 px-2 py-0.5 text-xs font-semibold text-state-live">Ao vivo</span>
                ) : (
                  <span className="rounded-full bg-dl-page px-2 py-0.5 text-xs font-semibold text-dl-ink-muted">Agendado</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <Suspense fallback={<div className="h-64 animate-pulse rounded-card bg-dl-card" aria-busy="true" />}>
        <Payments auctioneerId={a.id} status={status} page={page} />
      </Suspense>

      <section aria-labelledby="historico" className="flex flex-col gap-3">
        <h2 id="historico" className="font-brand text-lg font-bold text-dl-ink">
          Histórico de ações
        </h2>
        {a.actions.length === 0 ? (
          <p className="text-dl-ink-muted">Nenhuma ação da equipe neste leiloeiro.</p>
        ) : (
          <ol className="divide-y divide-dl-line rounded-card border border-dl-line bg-dl-card">
            {a.actions.map((action, i) => (
              <li key={i} className="px-4 py-3 text-sm">
                <span className="font-semibold text-dl-ink">{action.label}</span>
                <span className="text-dl-ink-muted">
                  {action.at ? ` · ${dateTime.format(new Date(action.at))}` : ""}
                  {action.admin ? ` · por ${action.admin}` : ""}
                </span>
                {action.reason ? <span className="mt-0.5 block text-dl-ink">{action.reason}</span> : null}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value, detail, tone }: { label: string; value: string; detail?: string; tone?: "alert" | "live" }) {
  const color = tone === "alert" ? "text-state-outbid" : tone === "live" ? "text-state-live" : "text-dl-ink";
  return (
    <div className="rounded-card border border-dl-line bg-dl-card p-4">
      <dt className="text-sm text-dl-ink-muted">{label}</dt>
      <dd className={`mt-1 font-brand text-2xl font-bold tabular ${color}`}>{value}</dd>
      {detail ? <dd className="text-sm text-dl-ink-muted">{detail}</dd> : null}
    </div>
  );
}

/** Histórico de pagamentos do leiloeiro à plataforma: taxas e patrocínios, inclusive os recusados. */
async function Payments({ auctioneerId, status, page }: { auctioneerId: string; status: string; page: number }) {
  const query = new URLSearchParams({ ...(status && { status }), page: String(page) });
  const result = await adminApi<PlatformPaymentList>(`/auctioneers/${encodeURIComponent(auctioneerId)}/payments?${query}`);
  if (!result.ok) throw new Error(result.problem.detail ?? "Não foi possível carregar os pagamentos.");
  const { data, meta, counts } = result.data;
  const base = `/admin/leiloeiros/${auctioneerId}`;
  const link = (extra: Record<string, string>) => `${base}?${new URLSearchParams({ ...(status && { status }), ...extra })}#pagamentos`;

  return (
    <section aria-labelledby="pagamentos" className="flex flex-col gap-3">
      <h2 id="pagamentos" className="font-brand text-lg font-bold text-dl-ink">
        Pagamentos à plataforma
      </h2>
      <nav aria-label="Filtrar pagamentos" className="flex gap-1 overflow-x-auto">
        {tabs.map((tab) => (
          <Link
            key={tab.key}
            href={`${base}${tab.key ? `?status=${tab.key}` : ""}#pagamentos`}
            scroll={false}
            aria-current={status === tab.key ? "page" : undefined}
            className={`flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium ${status === tab.key ? "bg-dl-ink text-white" : "bg-dl-card text-dl-ink-muted hover:text-dl-ink"}`}
          >
            {tab.label} <span className="tabular opacity-70">{counts[tab.key || "all"]}</span>
          </Link>
        ))}
      </nav>
      {data.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-card border border-dashed border-dl-line bg-dl-card px-6 py-10 text-center">
          <ReceiptText aria-hidden className="size-8 text-dl-copper-icon" />
          <p className="font-semibold text-dl-ink">{status ? "Nenhum pagamento aqui" : "Nenhum pagamento ainda"}</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-card border border-dl-line bg-dl-card">
          <table className="w-full min-w-[48rem] text-sm">
            <caption className="sr-only">Pagamentos à plataforma</caption>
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
                <th scope="col" className="px-4 py-3 font-medium">
                  <span className="sr-only">Detalhe</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.map((payment) => (
                <tr key={payment.id} className="border-b border-dl-line align-top last:border-0">
                  <td className="px-4 py-3 whitespace-nowrap text-dl-ink tabular">{shortDate.format(new Date(payment.created_at))}</td>
                  <td className="px-4 py-3">
                    <span className="font-medium text-dl-ink">{payment.auction.name}</span>
                    <span className="block text-dl-ink-muted">{payment.description}</span>
                    {payment.status === "failed" && payment.failure_message ? <span className="mt-1 block text-state-outbid">{payment.failure_message}</span> : null}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap tabular">
                    <span className="font-semibold text-dl-ink">{formatCents(payment.amount_cents)}</span>
                    {payment.refunded_cents > 0 ? <span className="block text-dl-ink-muted">estornado {formatCents(payment.refunded_cents)}</span> : null}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-dl-ink-muted">{methodLabel(payment)}</td>
                  <td className="px-4 py-3">
                    <PaymentStatusBadge status={payment.status} />
                    {payment.paid_at ? <span className="mt-1 block text-xs text-dl-ink-muted">em {shortDate.format(new Date(payment.paid_at))}</span> : null}
                  </td>
                  <td className="px-4 py-3">{payment.kind === "auction_fee" ? <PaymentLines auctioneerId={auctioneerId} paymentId={payment.id} /> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {meta.last_page > 1 ? (
        <nav aria-label="Páginas de pagamentos" className="flex justify-center gap-2">
          {meta.page > 1 ? (
            <Link href={link({ pagina: String(meta.page - 1) })} className={buttonClass("secondary")}>
              Anterior
            </Link>
          ) : null}
          <span className="flex min-h-11 items-center px-3 text-sm text-dl-ink-muted tabular">
            {meta.page} de {meta.last_page}
          </span>
          {meta.page < meta.last_page ? (
            <Link href={link({ pagina: String(meta.page + 1) })} className={buttonClass("secondary")}>
              Próxima
            </Link>
          ) : null}
        </nav>
      ) : null}
    </section>
  );
}

function methodLabel(payment: BillingPayment): string {
  if (payment.method === "pix") return "Pix";
  if (payment.card) return `${payment.card.brand_label} •••• ${payment.card.last4}`;
  return "—";
}
