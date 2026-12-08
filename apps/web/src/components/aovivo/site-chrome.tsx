import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Search } from "lucide-react";
import { SearchBox } from "./search-box";

/** Casca do campo antes de o JavaScript chegar: mesmo tamanho, e o formulário já funciona. */
function SearchFallback() {
  return (
    <form role="search" action="/aovivo/busca" className="w-full">
      <label htmlFor="aovivo-q" className="sr-only">
        Buscar produto, leilão ou leiloeiro
      </label>
      <div className="flex h-11 items-center rounded-full border border-dl-line bg-dl-card pr-1 pl-4">
        <Search aria-hidden className="size-4 shrink-0 text-dl-ink-muted" />
        <input
          id="aovivo-q"
          name="q"
          type="search"
          maxLength={80}
          placeholder="Buscar produto, leilão ou leiloeiro"
          className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-[15px] text-dl-ink outline-none placeholder:text-dl-ink-muted"
        />
      </div>
    </form>
  );
}

/** Topo fixo (RF-V04): a marca leva ao começo da página Ao vivo; no computador a busca fica no centro. */
export function AovivoHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-dl-line bg-dl-page/90 backdrop-blur-md supports-[backdrop-filter]:bg-dl-page/80">
      <div className="mx-auto flex w-full max-w-[1280px] items-center gap-3 px-4 py-2.5 sm:gap-6 sm:px-6 lg:grid lg:grid-cols-[1fr_minmax(0,560px)_1fr]">
        <Link href="/aovivo" aria-label="Dole Leilão, início de Leilões ao vivo" className="-m-1 shrink-0 rounded-field p-1 focus-visible:outline-2 focus-visible:outline-dl-copper">
          <Image src="/brand/dole-leilao-simbolo.svg" alt="" width={32} height={32} className="sm:hidden" />
          <Image src="/brand/dole-leilao-horizontal.svg" alt="Dole Leilão" width={140} height={46} className="hidden sm:block" />
        </Link>
        <div className="min-w-0 flex-1">
          <Suspense fallback={<SearchFallback />}>
            <SearchBox />
          </Suspense>
        </div>
        <nav aria-label="Leilões" className="hidden justify-end lg:flex">
          <Link href="/aovivo/leiloeiros" className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-dl-ink-muted underline-offset-4 hover:text-dl-ink hover:underline">
            Leiloeiros
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function AovivoFooter() {
  return (
    <footer className="mt-16 border-t border-dl-line">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-4 px-4 py-8 text-sm text-dl-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <Link href="/" className="w-fit rounded-field focus-visible:outline-2 focus-visible:outline-dl-copper">
          <Image src="/brand/dole-leilao-horizontal.svg" alt="Dole Leilão" width={120} height={39} />
        </Link>
        <nav aria-label="Rodapé" className="flex flex-wrap gap-x-5">
          <Link href="/aovivo" className="inline-flex min-h-11 items-center underline-offset-4 hover:text-dl-ink hover:underline">
            Leilões ao vivo
          </Link>
          <Link href="/aovivo/leiloeiros" className="inline-flex min-h-11 items-center underline-offset-4 hover:text-dl-ink hover:underline">
            Leiloeiros
          </Link>
          <Link href="/cadastro" className="inline-flex min-h-11 items-center underline-offset-4 hover:text-dl-ink hover:underline">
            Criar minha página de leilões
          </Link>
          <Link href="/privacidade" className="inline-flex min-h-11 items-center underline-offset-4 hover:text-dl-ink hover:underline">
            Privacidade
          </Link>
        </nav>
        <span>© 2026 Dole Leilão</span>
      </div>
    </footer>
  );
}
