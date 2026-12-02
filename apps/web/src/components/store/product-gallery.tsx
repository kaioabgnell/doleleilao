"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand } from "lucide-react";
import type { ProductPhoto } from "@/lib/api-types";
import { PhotoLightbox } from "./photo-lightbox";

const CLOSE_LABEL = "Fechar e voltar ao produto";

function readyPhotos(photos: ProductPhoto[]) {
  return photos.filter((p) => p.status === "ready" && p.zoom.webp);
}

interface Props {
  photos: ProductPhoto[];
  title: string;
  /** Miniaturas embaixo (padrão) ou, a partir do tamanho de computador, na lateral (modelo Eletrônicos). */
  thumbs?: "below" | "side";
}

/**
 * Galeria do produto (RF-E02, T-42): carrossel com a foto grande (zoom 1600 px, AVIF/WebP), setas,
 * deslizar, teclado e miniaturas. Tocar na foto abre a tela cheia por cima, com X para voltar.
 */
export function ProductGallery({ photos, title, thumbs = "below" }: Props) {
  const ready = readyPhotos(photos);
  const [current, setCurrent] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const touchX = useRef<number | null>(null);
  const count = ready.length;
  const many = count > 1;
  const index = count > 0 ? Math.min(current, count - 1) : 0;
  const photo = ready[index];

  // A próxima e a anterior já ficam baixadas, para a troca pelas setas não piscar.
  const next = many ? ready[(index + 1) % count]?.zoom.webp : undefined;
  const previous = count > 2 ? ready[(index - 1 + count) % count]?.zoom.webp : undefined;
  useEffect(() => {
    for (const url of [next, previous]) if (url) new Image().src = url;
  }, [next, previous]);

  if (!photo) return <div className="aspect-square w-full rounded-card bg-store-border/40" />;
  const go = (step: number) => setCurrent((index + step + count) % count);
  const arrow =
    "absolute top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-store-surface/90 text-store-text shadow-md ring-1 ring-store-border transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-store-primary active:scale-95 motion-reduce:transition-none";

  return (
    <div className={`flex flex-col gap-3 ${thumbs === "side" ? "@5xl:flex-row-reverse" : ""}`}>
      {/* Só cresce na largura (miniaturas ao lado). Na coluna, crescer empurraria as miniaturas para longe da foto
          quando a galeria estica até a altura de um texto longo ao lado. */}
      <div
        className={`group relative min-w-0 ${thumbs === "side" ? "@5xl:flex-1" : ""}`}
        aria-roledescription={many ? "carrossel" : undefined}
        aria-label={many ? `Fotos de ${title}` : undefined}
        onKeyDown={(e) => {
          if (!many) return;
          if (e.key === "ArrowRight") go(1);
          if (e.key === "ArrowLeft") go(-1);
        }}
        onTouchStart={(e) => {
          touchX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          const start = touchX.current;
          const end = e.changedTouches[0]?.clientX;
          touchX.current = null;
          if (!many || start === null || end === undefined || Math.abs(end - start) < 40) return;
          go(end < start ? 1 : -1);
        }}
      >
        <button
          type="button"
          onClick={() => setExpanded(true)}
          aria-label={`Ampliar a foto ${index + 1} de ${count}`}
          className="block w-full cursor-zoom-in overflow-hidden rounded-card bg-store-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-store-primary"
        >
          <picture key={photo.id} className="block motion-safe:animate-[dl-fade-in_280ms_ease-out]">
            {photo.zoom.avif ? <source type="image/avif" srcSet={photo.zoom.avif} /> : null}
            <img
              src={photo.zoom.webp!}
              alt={`${title}, foto ${index + 1} de ${count}`}
              width={photo.width ?? 1600}
              height={photo.height ?? 1600}
              fetchPriority={index === 0 ? "high" : undefined}
              className="aspect-square w-full object-contain transition-transform duration-300 ease-ui group-hover:scale-[1.02] motion-reduce:transition-none"
            />
          </picture>
        </button>

        <span aria-hidden className="pointer-events-none absolute top-2 right-2 flex size-9 items-center justify-center rounded-full bg-store-surface/90 text-store-text shadow-sm ring-1 ring-store-border">
          <Expand className="size-4" />
        </span>

        {many ? (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="Foto anterior" className={`${arrow} left-2`}>
              <ChevronLeft aria-hidden className="size-6" />
            </button>
            <button type="button" onClick={() => go(1)} aria-label="Próxima foto" className={`${arrow} right-2`}>
              <ChevronRight aria-hidden className="size-6" />
            </button>
            <span aria-hidden className="pointer-events-none absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-store-surface/90 px-2.5 py-1.5 shadow-sm ring-1 ring-store-border">
              {ready.map((p, i) => (
                <span key={p.id} className={`h-1.5 rounded-full transition-all duration-200 motion-reduce:transition-none ${i === index ? "w-4 bg-store-primary" : "w-1.5 bg-store-border"}`} />
              ))}
            </span>
          </>
        ) : null}
      </div>

      {many ? (
        <ul className={`flex gap-2 overflow-x-auto ${thumbs === "side" ? "@5xl:max-h-[32rem] @5xl:flex-col @5xl:overflow-y-auto" : ""}`} aria-label="Fotos">
          {ready.map((p, i) => (
            <li key={p.id} className="shrink-0">
              <button
                type="button"
                onClick={() => setCurrent(i)}
                aria-label={`Ver foto ${i + 1}`}
                aria-current={i === index}
                className={`overflow-hidden rounded-field border-2 ${i === index ? "border-store-primary" : "border-transparent"} focus-visible:outline-2 focus-visible:outline-store-primary`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- miniatura */}
                <img src={p.thumb ?? ""} alt="" width={64} height={64} loading="lazy" className="size-16 object-cover" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {/* Fora da área do carrossel: o teclado e o deslizar da tela cheia não passam a foto duas vezes. */}
      {expanded ? <PhotoLightbox photos={ready} index={index} title={title} closeLabel={CLOSE_LABEL} onIndex={setCurrent} onClose={() => setExpanded(false)} /> : null}
    </div>
  );
}

/**
 * Fotos empilhadas do modelo Roupa: faixa de deslizar no celular, grade no computador. Tocar numa
 * foto abre a mesma tela cheia da galeria.
 */
export function StackedGallery({ photos, title }: { photos: ProductPhoto[]; title: string }) {
  const ready = readyPhotos(photos);
  const [open, setOpen] = useState<number | null>(null);

  return (
    <>
      <ul aria-label="Fotos" className="-mx-4 flex snap-x snap-mandatory gap-1 overflow-x-auto [scrollbar-width:none] @3xl:mx-0 @5xl:grid @5xl:grid-cols-2 @5xl:overflow-visible">
        {ready.length === 0 ? <li className="aspect-[4/5] w-full bg-store-surface" /> : null}
        {ready.map((p, i) => (
          <li key={p.id} className={`w-[85%] shrink-0 snap-start @3xl:w-[60%] @5xl:w-auto ${i === 0 && ready.length > 2 ? "@5xl:col-span-2" : ""}`}>
            <button
              type="button"
              onClick={() => setOpen(i)}
              aria-label={`Ampliar a foto ${i + 1} de ${ready.length}`}
              className="block w-full cursor-zoom-in focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-store-primary"
            >
              <picture>
                {p.zoom.avif ? <source type="image/avif" srcSet={p.zoom.avif} /> : null}
                <img
                  src={p.zoom.webp!}
                  alt={`${title}, foto ${i + 1} de ${ready.length}`}
                  loading={i === 0 ? "eager" : "lazy"}
                  fetchPriority={i === 0 ? "high" : undefined}
                  className="aspect-[4/5] w-full bg-store-surface object-cover"
                />
              </picture>
            </button>
          </li>
        ))}
      </ul>
      {open !== null ? <PhotoLightbox photos={ready} index={open} title={title} closeLabel={CLOSE_LABEL} onIndex={setOpen} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
