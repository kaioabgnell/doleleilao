import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Search, Store } from "lucide-react";
import { AccountStatusBadge, ExemptBadge } from "@/components/admin/account-status-badge";
import { buttonClass } from "@/components/ui/button-styles";
import { inputClass } from "@/components/ui/field";
import { adminApi } from "@/lib/admin";
import type { PlatformAuctioneerList } from "@/lib/admin-types";
import { formatCents } from "@/lib/money";

export const metadata: Metadata = { title: "Leiloeiros" };

const tabs: { key: "" | "active" | "pending" | "banned" | "exempt"; label: string }[] = [
  { key: "", label: "Todos" },
  { key: "active", label: "Ativos" },
  { key: "pending", label: "E-mail pendente" },
  { key: "banned", label: "Banidos" },
  { key: "exempt", label: "Isentos" },
];

const shortDate = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" });

/** Todos os leiloeiros cadastrados (D-81), com busca e abas. */
export default function AuctioneersPage(props: PageProps<"/admin">) {
  return (
    <>
      <div>
        <h1 className="font-brand text-2xl font-bold text-dl-ink sm:text-3xl">Leiloeiros</h1>
        <p className="mt-1 text-dl-ink-muted">Todas as lojas cadastradas no Dole Leilão. Abra uma para ver o resumo, banir ou isentar das taxas.</p>
      </div>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-card bg-dl-card" aria-busy="true" />}>
        <AuctioneersContent searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

async function AuctioneersContent({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  const params = await searchParams;
  const status = typeof params.status === "string" && tabs.some((t) => t.key === params.status) ? params.status : "";
  const q = typeof params.q === "string" ? params.q.slice(0, 120) : "";
  const page = typeof params.pagina === "string" ? Number(params.pagina) || 1 : 1;
  const query = new URLSearchParams({ ...(status && { status }), ...(q && { q }), page: String(page) });
  const result = await adminApi<PlatformAuctioneerList>(`/auctioneers?${query}`);
  if (!result.ok) throw new Error(result.problem.detail ?? "Não foi possível carregar os leiloeiros.");
  const { data, meta, counts } = result.data;
  const link = (extra: Record<string, string>) => `/admin?${new URLSearchParams({ ...(status && { status }), ...(q && { q }), ...extra })}`;

  return (
    <div className="flex flex-col gap-4">
      <form role="search" action="/admin" className="flex flex-col gap-2 sm:flex-row">
        {status ? <input type="hidden" name="status" value={status} /> : null}
        <label htmlFor="q" className="sr-only">
          Buscar leiloeiro
        </label>
        <input id="q" name="q" type="search" defaultValue={q} placeholder="Nome da loja, endereço ou e-mail" className={`${inputClass} sm:max-w-md`} />
        <button type="submit" className={buttonClass("secondary")}>
          <Search aria-hidden className="size-4" />
          Buscar
        </button>
      </form>

      <nav aria-label="Filtrar por situação" className="flex gap-1 overflow-x-auto">
        {tabs.map((tab) => {
          const active = status === tab.key;
          const href = `/admin?${new URLSearchParams({ ...(tab.key && { status: tab.key }), ...(q && { q }) })}`;
          return (
            <Link
              key={tab.key}
              href={href}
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
          <Store aria-hidden className="size-8 text-dl-copper-icon" />
          <p className="font-semibold text-dl-ink">{q || status ? "Nenhum leiloeiro encontrado" : "Nenhum leiloeiro cadastrado ainda"}</p>
          {q ? <p className="text-sm text-dl-ink-muted">Confira o que foi digitado ou busque por outro trecho do nome.</p> : null}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-card border border-dl-line bg-dl-card">
          <table className="w-full min-w-[52rem] text-sm">
            <caption className="sr-only">Leiloeiros{status ? `: ${tabs.find((t) => t.key === status)?.label}` : ""}</caption>
            <thead>
              <tr className="border-b border-dl-line text-left text-dl-ink-muted">
                <th scope="col" className="px-4 py-3 font-medium">
                  Loja
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Situação
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Ao vivo
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  A realizar
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Pago à plataforma
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Cadastro
                </th>
              </tr>
            </thead>
            <tbody>
              {data.map((row) => (
                <tr key={row.id} className="border-b border-dl-line align-top last:border-0 hover:bg-dl-page/60">
                  <td className="px-4 py-3">
                    <Link href={`/admin/leiloeiros/${row.id}`} className="font-semibold text-dl-ink underline-offset-4 hover:text-dl-copper hover:underline">
                      {row.display_name}
                    </Link>
                    <span className="block text-dl-ink-muted">
                      /{row.slug}
                      {row.owner_email ? ` · ${row.owner_email}` : ""}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="flex flex-wrap gap-1">
                      <AccountStatusBadge status={row.status} />
                      {row.fee_exempt ? <ExemptBadge /> : null}
                    </span>
                  </td>
                  <td className={`px-4 py-3 text-right tabular ${row.live_count > 0 ? "font-semibold text-state-live" : "text-dl-ink-muted"}`}>{row.live_count}</td>
                  <td className="px-4 py-3 text-right text-dl-ink tabular">{row.scheduled_count}</td>
                  <td className="px-4 py-3 text-right font-semibold whitespace-nowrap text-dl-ink tabular">{formatCents(row.paid_cents)}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-dl-ink-muted tabular">{row.created_at ? shortDate.format(new Date(row.created_at)) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {meta.last_page > 1 ? (
        <nav aria-label="Páginas" className="flex justify-center gap-2">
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
    </div>
  );
}
