"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";

interface Edges {
  start: boolean;
  end: boolean;
  /** Telas de rolagem (largura visível) e em qual delas está: para as bolinhas. */
  pages: number;
  page: number;
}

/** Onde a rolagem está: no começo, no fim e em qual "tela". Atualiza ao rolar e ao mudar de tamanho. */
function useScrollEdges(ref: RefObject<HTMLElement | null>): Edges {
  const [edges, setEdges] = useState<Edges>({ start: true, end: true, pages: 1, page: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      const pages = max <= 4 ? 1 : Math.ceil(el.scrollWidth / el.clientWidth - 0.05);
      const page = max <= 4 ? 0 : Math.round((el.scrollLeft / max) * (pages - 1));
      setEdges((prev) => {
        const next = { start: el.scrollLeft <= 4, end: el.scrollLeft >= max - 4, pages, page };
        return prev.start === next.start && prev.end === next.end && prev.pages === next.pages && prev.page === next.page ? prev : next;
      });
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [ref]);

  return edges;
}

function scrollStep(el: HTMLElement | null, direction: 1 | -1, share: number) {
  if (!el) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollBy({ left: direction * el.clientWidth * share, behavior: reduce ? "auto" : "smooth" });
}

/**
 * Carrossel sem biblioteca (D-72): rolagem nativa com `scroll-snap`, o próximo card espiando na
 * borda. Setas a partir do tablet (no celular, o dedo rola), rotuladas; pelo teclado, a região rola
 * com as setas. A faixa de rolagem tem uma folga em volta: a borda dos cards (`ring`) e o "subir" do
 * hover ficam por fora do card e seriam cortados por ela. `dots`: bolinhas de página embaixo.
 */
export function Rail({ label, children, tone = "light", dots = false }: { label: string; children: ReactNode; tone?: "light" | "stage"; dots?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const edges = useScrollEdges(ref);

  const arrow =
    tone === "stage"
      ? "border-dl-stage-line bg-dl-stage-raised text-dl-on-stage hover:border-dl-lime"
      : "border-dl-line bg-dl-card text-dl-ink hover:border-dl-copper hover:text-dl-copper";

  function goTo(page: number) {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const max = el.scrollWidth - el.clientWidth;
    el.scrollTo({ left: edges.pages > 1 ? (max * page) / (edges.pages - 1) : 0, behavior: reduce ? "auto" : "smooth" });
  }

  return (
    <div className="relative">
      <div
        ref={ref}
        role="region"
        aria-label={label}
        tabIndex={0}
        className="-mx-4 -mt-1.5 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pt-1.5 pb-2 [scrollbar-width:none] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dl-copper sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:-mx-1 lg:scroll-px-1 lg:gap-4 lg:px-1 [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
      <div className="pointer-events-none absolute inset-y-0 -right-1 -left-1 hidden items-center justify-between sm:flex lg:-right-3 lg:-left-3">
        <button
          type="button"
          onClick={() => scrollStep(ref.current, -1, 0.9)}
          disabled={edges.start}
          aria-label={`Voltar em ${label}`}
          className={`pointer-events-auto grid size-10 place-items-center rounded-full border shadow-md transition-opacity duration-150 disabled:opacity-0 ${arrow}`}
        >
          <ChevronLeft aria-hidden className="size-5" />
        </button>
        <button
          type="button"
          onClick={() => scrollStep(ref.current, 1, 0.9)}
          disabled={edges.end}
          aria-label={`Avançar em ${label}`}
          className={`pointer-events-auto grid size-10 place-items-center rounded-full border shadow-md transition-opacity duration-150 disabled:opacity-0 ${arrow}`}
        >
          <ChevronRight aria-hidden className="size-5" />
        </button>
      </div>
      {dots && edges.pages > 1 ? (
        <div className="mt-2 flex justify-center gap-1" role="group" aria-label={`Páginas de ${label}`}>
          {Array.from({ length: edges.pages }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`Página ${i + 1} de ${edges.pages}`}
              aria-current={i === edges.page ? "true" : undefined}
              className="group grid size-6 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-dl-copper"
            >
              <span
                aria-hidden
                className={`h-1.5 rounded-full transition-[width,background-color] duration-200 ease-ui ${
                  i === edges.page ? "w-5 bg-dl-copper" : "w-1.5 bg-dl-line group-hover:bg-dl-ink-muted"
                }`}
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Faixa dos chips de filtro: rola de lado e, quando há chips fora da tela, mostra uma seta em cada
 * ponta (em todos os tamanhos), com o fundo esmaecendo por baixo. Os chips continuam links comuns.
 */
export function ChipRail({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const edges = useScrollEdges(ref);
  const arrow =
    "pointer-events-auto grid size-9 place-items-center rounded-full border border-dl-line bg-dl-card text-dl-ink shadow-sm transition-colors hover:border-dl-copper hover:text-dl-copper focus-visible:outline-2 focus-visible:outline-dl-copper";

  return (
    <div className="relative -mx-4 sm:-mx-6">
      <nav
        ref={ref}
        aria-label={label}
        className="flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:scroll-px-6 sm:px-6 [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </nav>
      {!edges.start ? (
        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center bg-linear-to-r from-dl-page from-55% to-transparent pr-8 pl-2 sm:pl-3">
          <button type="button" onClick={() => scrollStep(ref.current, -1, 0.7)} aria-label={`Voltar em ${label}`} className={arrow}>
            <ChevronLeft aria-hidden className="size-4" />
          </button>
        </div>
      ) : null}
      {!edges.end ? (
        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center bg-linear-to-l from-dl-page from-55% to-transparent pr-2 pl-8 sm:pr-3">
          <button type="button" onClick={() => scrollStep(ref.current, 1, 0.7)} aria-label={`Ver mais em ${label}`} className={arrow}>
            <ChevronRight aria-hidden className="size-4" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
