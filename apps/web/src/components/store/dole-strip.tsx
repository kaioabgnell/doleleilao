import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Wrap } from "./templates/kit";

/**
 * Faixa da Dole Leilão no alto de toda loja (D-75): fina, nas cores da plataforma (não nas da loja),
 * acima do topo fixo, então some ao rolar. "Conheça a Dole Leilão" leva ao site, com UTM da loja.
 */
/** `wide` acompanha a largura do topo do modelo (moda e eletrônicos usam a larga). */
export function DoleStrip({ slug, wide }: { slug: string; wide: boolean }) {
  return (
    <div className="sf-dole border-b border-dl-line bg-dl-page font-sans text-dl-ink-muted">
      <Wrap wide={wide} className="flex h-10 items-center justify-between gap-3 text-[13px]">
        <p className="flex min-w-0 items-center gap-2">
          <Image src="/brand/dole-leilao-simbolo.svg" alt="" width={18} height={18} className="shrink-0" />
          <span className="truncate">
            Loja na <b className="font-semibold text-dl-ink">Dole Leilão</b>
            <span className="hidden @3xl:inline">, leilões com lance ao vivo pelo celular</span>
          </span>
        </p>
        <Link
          href={`/?utm_source=${encodeURIComponent(slug)}&utm_medium=faixa`}
          className="group -mr-2 flex h-10 shrink-0 items-center gap-1 rounded-field px-2 font-medium text-dl-copper focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-dl-copper"
        >
          <span className="underline-offset-4 group-hover:underline">Conheça a Dole Leilão</span>
          <ArrowRight aria-hidden className="size-3.5 transition-transform duration-150 ease-ui group-hover:translate-x-0.5" />
        </Link>
      </Wrap>
    </div>
  );
}
