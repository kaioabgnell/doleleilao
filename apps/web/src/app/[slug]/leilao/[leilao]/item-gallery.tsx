"use client";

import { useEffect, useRef, useState } from "react";
import { Expand, ImageOff, Pause, Play } from "lucide-react";
import { PhotoLightbox, PhotoThumb } from "@/components/store/photo-lightbox";
import type { ProductPhoto } from "@/lib/api-types";

/**
 * Fotos do item no auditório: foto contida (não toma a tela) com as miniaturas na vertical ao lado.
 * Carrossel automático de 4 s (T-35: para no mouse, no foco, na tela cheia, com "reduzir movimento"
 * ou no botão de pausa). Tocar na foto abre a tela cheia, com setas, miniaturas e X para voltar.
 */
export function ItemGallery({ photos, title, autoplayMs = 4000 }: { photos: ProductPhoto[]; title: string; autoplayMs?: number }) {
  const ready = photos.filter((p) => p.status === "ready" && p.zoom.webp);
  const [current, setCurrent] = useState(0);
  const [hovering, setHovering] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const touchX = useRef<number | null>(null);
  const count = ready.length;
  const index = count > 0 ? Math.min(current, count - 1) : 0;
  const photo = ready[index];
  const playing = count > 1 && !hovering && !stopped && !expanded;

  useEffect(() => {
    if (!playing) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => {
      if (document.visibilityState === "visible") setCurrent((i) => (i + 1) % count);
    }, autoplayMs);
    return () => clearTimeout(timer);
  }, [playing, autoplayMs, count, index]);

  // As próximas fotos já ficam baixadas, para a troca não piscar.
  const urls = ready.map((p) => p.zoom.webp!).join("|");
  useEffect(() => {
    if (count < 2) return;
    for (const url of urls.split("|")) new Image().src = url;
  }, [urls, count]);

  if (!photo) {
    return (
      <div className="flex aspect-[4/3] w-full items-center justify-center rounded-card bg-store-bg text-store-text-muted">
        <ImageOff aria-hidden className="size-8" />
      </div>
    );
  }

  const go = (step: number) => setCurrent((index + step + count) % count);
  const swipe = {
    onTouchStart: (e: React.TouchEvent) => {
      touchX.current = e.touches[0]?.clientX ?? null;
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const start = touchX.current;
      const end = e.changedTouches[0]?.clientX;
      touchX.current = null;
      if (count < 2 || start === null || end === undefined || Math.abs(end - start) < 40) return;
      go(end < start ? 1 : -1);
    },
  };

  return (
    <div
      className={`grid gap-2 ${count > 1 ? "grid-cols-[3.5rem_minmax(0,1fr)] sm:grid-cols-[4rem_minmax(0,1fr)]" : ""}`}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onFocus={() => setHovering(true)}
      onBlur={() => setHovering(false)}
    >
      {count > 1 ? (
        // A coluna das miniaturas tem a altura da foto e rola por dentro.
        <div className="relative">
          <ul className="absolute inset-0 flex flex-col gap-2 overflow-y-auto overscroll-contain [scrollbar-width:none]" aria-label="Fotos">
            {ready.map((p, i) => (
              <li key={p.id} className="shrink-0">
                <PhotoThumb photo={p} active={i === index} label={`Ver foto ${i + 1}`} onClick={() => setCurrent(i)} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="group relative min-w-0" aria-roledescription={count > 1 ? "carrossel" : undefined} aria-label={count > 1 ? `Fotos de ${title}` : undefined} {...swipe}>
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="block w-full cursor-zoom-in overflow-hidden rounded-card bg-store-surface ring-1 ring-store-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-store-primary"
          aria-label={`Ampliar a foto ${index + 1} de ${count}`}
        >
          <picture key={photo.id} className="block motion-safe:animate-[dl-fade-in_280ms_ease-out]">
            {photo.zoom.avif ? <source type="image/avif" srcSet={photo.zoom.avif} /> : null}
            { }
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

        {count > 1 ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-2 flex items-center justify-center gap-2">
            <span className="flex items-center gap-1.5 rounded-full bg-store-surface/90 px-2.5 py-1.5 shadow-sm ring-1 ring-store-border">
              {ready.map((p, i) => (
                <span key={p.id} aria-hidden className={`h-1.5 rounded-full transition-all duration-200 motion-reduce:transition-none ${i === index ? "w-4 bg-store-primary" : "w-1.5 bg-store-border"}`} />
              ))}
            </span>
            <button
              type="button"
              onClick={() => setStopped((v) => !v)}
              aria-label={stopped ? "Retomar a troca automática das fotos" : "Pausar a troca automática das fotos"}
              aria-pressed={stopped}
              className="pointer-events-auto flex size-9 items-center justify-center rounded-full bg-store-surface/90 text-store-text shadow-sm ring-1 ring-store-border focus-visible:outline-2 focus-visible:outline-store-primary"
            >
              {stopped ? <Play aria-hidden className="size-3.5" /> : <Pause aria-hidden className="size-3.5" />}
            </button>
          </div>
        ) : null}
      </div>

      {expanded ? <PhotoLightbox photos={ready} index={index} title={title} closeLabel="Fechar e voltar ao leilão" onIndex={setCurrent} onClose={() => setExpanded(false)} /> : null}
    </div>
  );
}
